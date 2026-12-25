import {
  isTap, isScrollDrag, scrollVelocity, FLING_MIN_VELOCITY,
} from './gesture.js';

// Owns only candidate-strip pointer lifecycle. Application state and
// candidate actions are injected so this controller stays outside the IME engine.
export function setupCandidateStripController({
  list,
  getState,
  showCandidateDetail,
  renderCandidateDetail,
  commit,
  acceptSuggestion,
  capture = (element, event) => {
    try { element.setPointerCapture(event.pointerId); } catch { /* stale pointer */ }
  },
  setTimer = (callback, delay) => setTimeout(callback, delay),
  clearTimer = (timer) => clearTimeout(timer),
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (frame) => cancelAnimationFrame(frame),
  now = () => performance.now(),
  longPressMs = 420,
} = {}) {
  if (!list || typeof list.addEventListener !== 'function' ||
      typeof getState !== 'function' || typeof commit !== 'function' ||
      typeof acceptSuggestion !== 'function') {
    throw new TypeError('candidate strip controller requires list, state, and candidate actions');
  }

  let drag = null;
  let momentum = null;
  let detailTimer = null;
  let detailShownForPress = false;
  let disposed = false;

  const stopMomentum = () => {
    if (momentum) {
      cancelFrame(momentum.raf);
      momentum = null;
    }
  };
  const startMomentum = (velocity) => {
    stopMomentum();
    let v = velocity;
    let last = now();
    const step = (timestamp) => {
      const dt = Math.min(timestamp - last, 50);
      last = timestamp;
      const max = list.scrollWidth - list.clientWidth;
      list.scrollLeft = Math.max(0, Math.min(max, list.scrollLeft + v * dt));
      v *= Math.exp(-dt / 280);
      if (Math.abs(v) < 0.02 || list.scrollLeft <= 0 || list.scrollLeft >= max) {
        momentum = null;
        return;
      }
      momentum = { raf: requestFrame(step), velocity: v };
    };
    momentum = { raf: requestFrame(step), velocity: v };
  };
  const clearPressed = () => list.querySelector('.pressed')?.classList.remove('pressed');
  const clearDetailTimer = () => {
    if (detailTimer !== null) {
      clearTimer(detailTimer);
      detailTimer = null;
    }
  };
  const hideTransientCandidateDetail = () => {
    const state = getState();
    if (!state.candidateDetailVisible || state.candidateDetailPinned) return;
    state.candidateDetailVisible = false;
    state.candidateDetailIndex = null;
    renderCandidateDetail?.();
  };

  const onPointerOver = (event) => {
    if (event.pointerType !== 'mouse') return;
    const li = event.target.closest?.('li[data-index]');
    if (li) showCandidateDetail?.(Number(li.dataset.index));
  };
  const onPointerOut = (event) => {
    if (event.relatedTarget && list.contains(event.relatedTarget)) return;
    hideTransientCandidateDetail();
  };
  const onPointerLeave = hideTransientCandidateDetail;
  const onPointerDown = (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearDetailTimer();
    detailShownForPress = false;
    if (drag) return;
    const stoppedMomentum = Boolean(momentum);
    stopMomentum();
    const li = event.target.closest?.('li');
    const state = getState();
    const shown = state.buffer ? state.cands : state.sugg;
    const index = li ? Number(li.dataset.index) : -1;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp,
      mouse: event.pointerType === 'mouse',
      startScroll: list.scrollLeft, scrolling: false, stoppedMomentum,
      index, kind: li?.dataset.kind,
      text: index >= 0 ? shown[index]?.text : undefined,
      samples: [{ x: event.clientX, t: event.timeStamp }],
    };
    capture(list, event);
    if (li && !stoppedMomentum) {
      li.classList.add('pressed');
      detailTimer = setTimer(() => {
        detailTimer = null;
        if (drag?.id === event.pointerId && !drag.scrolling) {
          detailShownForPress = true;
          showCandidateDetail?.(index, true);
        }
      }, longPressMs);
    }
  };
  const onPointerMove = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag.samples.push({ x: event.clientX, t: event.timeStamp });
    if (drag.samples.length > 20) drag.samples.shift();
    if (isScrollDrag(drag, { x: event.clientX, y: event.clientY })) clearDetailTimer();
    if (!drag.scrolling && isScrollDrag(drag, { x: event.clientX, y: event.clientY })) {
      drag.scrolling = true;
      clearPressed();
    }
    if (drag.scrolling) list.scrollLeft = drag.startScroll - (event.clientX - drag.x);
  };
  const onPointerFinish = (event, cancelled) => {
    if (!drag || event.pointerId !== drag.id) return;
    const current = drag;
    drag = null;
    clearDetailTimer();
    clearPressed();
    if (cancelled) return;
    if (current.scrolling) {
      const velocity = scrollVelocity(current.samples);
      if (Math.abs(velocity) > FLING_MIN_VELOCITY) startMomentum(velocity);
      return;
    }
    if (current.stoppedMomentum || detailShownForPress) {
      detailShownForPress = false;
      return;
    }
    if (current.index < 0 || !isTap(current, {
      x: event.clientX, y: event.clientY, t: event.timeStamp,
    }, current.mouse ? { minDuration: 0 } : {})) return;

    // Preserve the selected word if a dictionary refresh rebuilt the list mid-press.
    const state = getState();
    if (current.kind === 'cand' && state.buffer) {
      const index = state.cands[current.index]?.text === current.text
        ? current.index
        : state.cands.findIndex((candidate) => candidate.text === current.text);
      if (index >= 0) commit(index);
    } else if (current.kind === 'sugg' && !state.buffer) {
      const candidate = state.sugg[current.index]?.text === current.text
        ? state.sugg[current.index]
        : state.sugg.find((item) => item.text === current.text);
      if (candidate) acceptSuggestion(candidate);
    }
  };

  const listeners = [
    ['pointerover', onPointerOver],
    ['pointerout', onPointerOut],
    ['pointerleave', onPointerLeave],
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', (event) => onPointerFinish(event, false)],
    ['pointercancel', (event) => onPointerFinish(event, true)],
    ['contextmenu', (event) => { event.preventDefault(); event.stopPropagation(); }],
    ['selectstart', (event) => event.preventDefault()],
    ['dragstart', (event) => event.preventDefault()],
  ];
  for (const [type, handler] of listeners) list.addEventListener(type, handler);

  return () => {
    if (disposed) return;
    disposed = true;
    clearDetailTimer();
    stopMomentum();
    clearPressed();
    drag = null;
    for (const [type, handler] of listeners) list.removeEventListener(type, handler);
  };
}
