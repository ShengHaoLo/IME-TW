// Host text-editor I/O port shared by browser and Android WebView shells.
// This adapter owns only editor operations; it does not own composition, UI, or persistence.
const isFunction = (value) => typeof value === 'function';

function requireTextarea(textarea) {
  if (!textarea || !isFunction(textarea.setRangeText) ||
      typeof textarea.value !== 'string' ||
      !Number.isInteger(textarea.selectionStart) ||
      !Number.isInteger(textarea.selectionEnd)) {
    throw new TypeError('browser host requires a textarea-like editor');
  }
}

export function createHostTextInputAdapter({
  androidBridge = null,
  textarea = null,
  dispatchInput = () => {},
} = {}) {
  const android = androidBridge !== null;
  if (android) {
    for (const method of ['commit', 'deleteBefore', 'moveCaret']) {
      if (!isFunction(androidBridge[method])) {
        throw new TypeError(`Android host bridge must implement ${method}()`);
      }
    }
  } else {
    requireTextarea(textarea);
    if (!isFunction(dispatchInput)) throw new TypeError('dispatchInput must be a function');
  }

  const segmentLast = (value) => {
    if (typeof Intl.Segmenter === 'function') {
      return Array.from(new Intl.Segmenter().segment(value), (part) => part.segment).pop() ?? '';
    }
    return [...value].pop() ?? '';
  };

  return Object.freeze({
    kind: android ? 'android' : 'browser',
    commit(text) {
      if (typeof text !== 'string') throw new TypeError('committed text must be a string');
      if (android) return androidBridge.commit(text);
      textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, 'end');
      dispatchInput();
    },
    deleteBeforeCaret() {
      if (android) return androidBridge.deleteBefore();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      if (start !== end) textarea.setRangeText('', start, end, 'end');
      else if (start > 0) {
        const last = segmentLast(textarea.value.slice(0, start));
        textarea.setRangeText('', start - last.length, start, 'end');
      }
      dispatchInput();
    },
    deleteBackwardUnits(length) {
      if (!Number.isInteger(length) || length < 0) {
        throw new TypeError('delete length must be a non-negative integer');
      }
      if (android) {
        for (let i = 0; i < length; i++) androidBridge.deleteBefore();
        return;
      }
      const start = textarea.selectionStart;
      textarea.setRangeText('', Math.max(0, start - length), start, 'end');
      dispatchInput();
    },
    moveCaret(delta) {
      if (!Number.isInteger(delta)) throw new TypeError('caret movement must be an integer');
      if (android) return androidBridge.moveCaret(delta);
      const position = Math.max(0, Math.min(textarea.value.length, textarea.selectionStart + delta));
      textarea.setSelectionRange(position, position);
    },
    previousCharacter() {
      return android ? '' : (textarea.value[textarea.selectionStart - 1] ?? '');
    },
    textBeforeCaret() {
      return android ? null : textarea.value.slice(0, textarea.selectionStart);
    },
    setComposingText(text) {
      if (typeof text !== 'string') throw new TypeError('composing text must be a string');
      if (android) return androidBridge.setComposingText?.(text);
    },
    finishComposingText() {
      if (android) return androidBridge.finishComposingText?.();
    },
    showInputMethodPicker() {
      if (android && isFunction(androidBridge.showInputMethodPicker)) {
        androidBridge.showInputMethodPicker();
        return true;
      }
      return false;
    },
    get copyTextAvailable() {
      return android && isFunction(androidBridge.copyText);
    },
    copyText(text) {
      if (typeof text !== 'string') throw new TypeError('clipboard text must be a string');
      return android && isFunction(androidBridge.copyText)
        ? androidBridge.copyText(text)
        : false;
    },
  });
}
