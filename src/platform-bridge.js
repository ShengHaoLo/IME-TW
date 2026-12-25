// Versioned host contract shared by native IME front ends.
// This module validates messages; it deliberately does not own OS text APIs.
export const PLATFORM_PROTOCOL = 'ime-tw.host';
export const PLATFORM_PROTOCOL_VERSION = 1;

const TYPES = new Set([
  'initialize', 'key', 'text', 'spacebar', 'candidate-select',
  'candidate-move', 'composition-update', 'candidates-update', 'set-marked-text', 'clear-marked-text',
  'candidate-window', 'surrounding-text', 'request-surrounding-text',
  'commit', 'delete-backward', 'move-caret', 'set-language', 'focus', 'blur',
  'secure-field', 'capabilities', 'cancel', 'error',
]);

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string';

export function createPlatformMessage(type, payload = {}, requestId = null) {
  const message = {
    protocol: PLATFORM_PROTOCOL,
    version: PLATFORM_PROTOCOL_VERSION,
    type,
    payload,
  };
  if (requestId !== null) message.requestId = requestId;
  return message;
}

export function validatePlatformMessage(message) {
  const errors = [];
  if (!isRecord(message)) return { valid: false, errors: ['message must be an object'] };
  if (message.protocol !== PLATFORM_PROTOCOL) errors.push('unsupported protocol');
  if (message.version !== PLATFORM_PROTOCOL_VERSION) errors.push('unsupported protocol version');
  if (!TYPES.has(message.type)) errors.push('unsupported message type');
  if (!isRecord(message.payload)) errors.push('payload must be an object');
  if (message.requestId !== undefined && message.requestId !== null && !isText(message.requestId)) {
    errors.push('requestId must be a string');
  }
  if (isRecord(message.payload)) {
    const p = message.payload;
    if (['key', 'text', 'commit'].includes(message.type) && !isText(p.value)) {
      errors.push(`${message.type}.value must be a string`);
    }
    if (message.type === 'initialize' && (!isText(p.platform) || !isRecord(p.settings))) {
      errors.push('initialize requires platform and settings object');
    }
    if (message.type === 'spacebar' && !['tap', 'swipe', 'repeat', 'long-press'].includes(p.gesture)) {
      errors.push('spacebar.gesture is unsupported');
    }
    if (message.type === 'set-language' && !isText(p.language)) {
      errors.push('set-language.language must be a string');
    }
    if (message.type === 'move-caret' && !Number.isInteger(p.delta)) {
      errors.push('move-caret.delta must be an integer');
    }
    if (message.type === 'candidate-select' &&
        (!Number.isInteger(p.index) || p.index < 0)) {
      errors.push('candidate-select.index must be a non-negative integer');
    }
    if (message.type === 'candidate-move' && ![-1, 1].includes(p.delta)) {
      errors.push('candidate-move.delta must be -1 or 1');
    }
    if (message.type === 'secure-field' && typeof p.secure !== 'boolean') {
      errors.push('secure-field.secure must be boolean');
    }
    if (['composition-update', 'set-marked-text'].includes(message.type) && !isText(p.text)) {
      errors.push(`${message.type}.text must be a string`);
    }
    if (message.type === 'candidates-update' && (!Array.isArray(p.candidates) ||
        p.candidates.some((candidate) => !isRecord(candidate) || !isText(candidate.text)))) {
      errors.push('candidates-update.candidates must be an array of candidate objects with text');
    }
    if (message.type === 'candidate-window' && typeof p.visible !== 'boolean') {
      errors.push('candidate-window.visible must be boolean');
    }
    if (message.type === 'surrounding-text' && !isText(p.text)) {
      errors.push('surrounding-text.text must be a string');
    }
    if (message.type === 'capabilities' && !Array.isArray(p.features)) {
      errors.push('capabilities.features must be an array');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function assertPlatformMessage(message) {
  const result = validatePlatformMessage(message);
  if (!result.valid) throw new TypeError(result.errors.join('; '));
  return message;
}

export function createPlatformAdapter({ send, platform, capabilities = [] } = {}) {
  if (typeof send !== 'function') throw new TypeError('send callback is required');
  if (!isText(platform) || !platform) throw new TypeError('platform name is required');
  const dispatch = (type, payload = {}) => {
    const message = assertPlatformMessage(createPlatformMessage(type, payload));
    return send(message);
  };
  return Object.freeze({
    platform,
    capabilities: Object.freeze([...capabilities]),
    initialize: (settings = {}) => dispatch('initialize', { platform, settings }),
    key: (value, modifiers = {}) => dispatch('key', { value, modifiers }),
    text: (value) => dispatch('text', { value }),
    spacebar: (gesture = 'tap') => dispatch('spacebar', { gesture }),
    selectCandidate: (index) => dispatch('candidate-select', { index }),
    moveCandidate: (delta) => dispatch('candidate-move', { delta }),
    composition: (text, selection = null) => dispatch('composition-update', { text, selection }),
    commit: (value) => dispatch('commit', { value }),
    deleteBackward: () => dispatch('delete-backward'),
    moveCaret: (delta) => dispatch('move-caret', { delta }),
    setLanguage: (language, dialect = null) => dispatch('set-language', { language, dialect }),
    focus: () => dispatch('focus'),
    blur: () => dispatch('blur'),
    secureField: (secure) => dispatch('secure-field', { secure }),
    cancel: () => dispatch('cancel'),
  });
}
