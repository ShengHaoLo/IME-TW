// Coordinates the versioned native-host protocol with the shared engine service.
// OS APIs, UI, dictionary loading, persistence, and input/phonology semantics stay in
// the injected session adapter or native host.
import {
  assertPlatformMessage,
  createPlatformMessage,
  validatePlatformMessage,
} from './platform-bridge.js';

const INPUT_TYPES = new Set([
  'initialize', 'key', 'text', 'spacebar', 'candidate-move',
  'surrounding-text', 'delete-backward', 'move-caret',
  'set-language', 'focus', 'blur', 'secure-field', 'cancel',
]);

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function validateSnapshot(snapshot) {
  if (!isRecord(snapshot)) throw new TypeError('session.getSnapshot() must return an object');
  if (typeof snapshot.buffer !== 'string') throw new TypeError('session snapshot buffer must be a string');
  if (snapshot.order !== undefined &&
      (!Array.isArray(snapshot.order) || snapshot.order.some((language) => typeof language !== 'string'))) {
    throw new TypeError('session snapshot order must be an array of language codes');
  }
  if (snapshot.selectedIndex !== undefined &&
      (!Number.isInteger(snapshot.selectedIndex) || snapshot.selectedIndex < 0)) {
    throw new TypeError('session snapshot selectedIndex must be a non-negative integer');
  }
  return snapshot;
}

/**
 * Create a host/session coordinator.
 *
 * Injected session contract:
 * - getSnapshot() -> { buffer, order?, selectedIndex? }
 * - dispatch(message, context) -> void | Promise<void>
 * - commit(text, context) -> void | Promise<void>
 * - cancel(context) -> void | Promise<void>
 *
 * The session adapter owns actual key interpretation, composition, tone/Dachen
 * behavior, and platform lifecycle details. This controller only validates,
 * coordinates candidate lookup, and emits protocol messages.
 */
export function createPlatformSessionController({
  engineService,
  session,
  send,
  platform,
  capabilities = [],
} = {}) {
  if (!engineService || typeof engineService.getCandidates !== 'function') {
    throw new TypeError('engineService.getCandidates is required');
  }
  if (!session || typeof session.getSnapshot !== 'function' ||
      typeof session.dispatch !== 'function' ||
      typeof session.commit !== 'function' ||
      typeof session.cancel !== 'function') {
    throw new TypeError('session must implement getSnapshot, dispatch, commit, and cancel');
  }
  if (typeof send !== 'function') throw new TypeError('send callback is required');
  if (typeof platform !== 'string' || !platform.trim()) throw new TypeError('platform name is required');
  if (!Array.isArray(capabilities) || capabilities.some((item) => typeof item !== 'string')) {
    throw new TypeError('capabilities must be an array of strings');
  }

  let focused = false;
  let secure = false;
  let initialized = false;
  let lastCandidateBuffer = null;
  let lastCandidates = [];
  let messageQueue = Promise.resolve();

  const context = () => Object.freeze({ platform, focused, secure });
  const emit = async (type, payload, requestId) => {
    const message = assertPlatformMessage(createPlatformMessage(type, payload, requestId));
    await send(message);
    return message;
  };
  const snapshot = () => validateSnapshot(session.getSnapshot());
  const getCandidates = (state) => {
    if (!state.buffer) return [];
    return engineService.getCandidates({
      buffer: state.buffer,
      ...(state.order ? { order: state.order } : {}),
    });
  };
  const publishState = async (requestId) => {
    const state = snapshot();
    const candidates = getCandidates(state);
    lastCandidateBuffer = state.buffer;
    lastCandidates = candidates;
    await emit('composition-update', { text: state.buffer }, requestId);
    await emit('candidates-update', {
      candidates,
      selectedIndex: Math.min(state.selectedIndex ?? 0, Math.max(0, candidates.length - 1)),
    }, requestId);
    await emit('candidate-window', { visible: candidates.length > 0 }, requestId);
    return { state, candidates };
  };
  const reportError = async (code, message, requestId) => {
    await emit('error', { code, message }, requestId);
    return { handled: false, error: { code, message } };
  };

  const handleMessage = async (message) => {
      const validation = validatePlatformMessage(message);
      if (!validation.valid) {
        return reportError('invalid-message', validation.errors.join('; '), message?.requestId ?? null);
      }
      const { type, payload, requestId = null } = message;
      if (!INPUT_TYPES.has(type) && type !== 'candidate-select') {
        return reportError('unsupported-direction', `${type} is not a host-to-controller message`, requestId);
      }
      if (type === 'initialize' && payload.platform !== platform) {
        return reportError('platform-mismatch', 'initialize platform does not match this controller', requestId);
      }

      if (type === 'secure-field' && payload.secure) secure = true;
      if (type === 'focus') focused = true;
      if (type === 'blur') focused = false;

      const currentContext = context();
      try {
        if (type === 'candidate-select') {
          const state = snapshot();
          const candidates = state.buffer === lastCandidateBuffer ? lastCandidates : getCandidates(state);
          const candidate = candidates[payload.index];
          if (!candidate || typeof candidate.text !== 'string') {
            return reportError('candidate-out-of-range', 'candidate index is not present in the current result set', requestId);
          }
          await session.commit(candidate.text, currentContext);
          await emit('commit', { value: candidate.text }, requestId);
          await emit('clear-marked-text', {}, requestId);
          await emit('composition-update', { text: '' }, requestId);
          await emit('candidates-update', { candidates: [], selectedIndex: 0 }, requestId);
          await emit('candidate-window', { visible: false }, requestId);
          lastCandidateBuffer = '';
          lastCandidates = [];
          return { handled: true, committed: candidate.text };
        }

        if (type === 'cancel') {
          await session.cancel(currentContext);
        } else {
          await session.dispatch(message, currentContext);
        }

        if (type === 'initialize') initialized = true;
        if (type === 'secure-field') secure = payload.secure;

        const result = await publishState(requestId);
        if (type === 'initialize') {
          await emit('capabilities', { features: [...capabilities] }, requestId);
        }
        return { handled: true, ...result };
      } catch (error) {
        return reportError('session-error', error instanceof Error ? error.message : String(error), requestId);
      }
  };

  return Object.freeze({
    getState() {
      return Object.freeze({ focused, secure, initialized });
    },
    handle(message) {
      const pending = messageQueue.then(() => handleMessage(message), () => handleMessage(message));
      messageQueue = pending.catch(() => undefined);
      return pending;
    },
  });
}
