// Platform-neutral façade over the shared IME engine.
// This module owns no UI, host lifecycle, persistence, or operating-system APIs.
import { LANGS, candidates, predictNext } from './engine.js';

export function createEngineService({
  getDictionaries,
  getLanguageOrder = () => LANGS,
} = {}) {
  if (typeof getDictionaries !== 'function') {
    throw new TypeError('getDictionaries callback is required');
  }
  if (typeof getLanguageOrder !== 'function') {
    throw new TypeError('getLanguageOrder must be a function');
  }

  const dictionaries = () => {
    const value = getDictionaries();
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError('getDictionaries must return a language dictionary map');
    }
    return value;
  };
  const languageOrder = (override) => {
    const value = override ?? getLanguageOrder();
    if (!Array.isArray(value) || value.some((lang) => typeof lang !== 'string')) {
      throw new TypeError('language order must be an array of language codes');
    }
    return value;
  };

  return Object.freeze({
    getCandidates({
      buffer = '',
      order,
      limit = 40,
      prefer = () => 0,
      options = {},
    } = {}) {
      if (typeof buffer !== 'string') throw new TypeError('buffer must be a string');
      if (!Number.isInteger(limit) || limit < 0) throw new TypeError('limit must be a non-negative integer');
      if (typeof prefer !== 'function') throw new TypeError('prefer must be a function');
      if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError('options must be an object');
      }
      return candidates(buffer, dictionaries(), languageOrder(order), limit, prefer, options);
    },

    getPredictions({
      before = '',
      order,
      limit = 8,
    } = {}) {
      if (typeof before !== 'string') throw new TypeError('before must be a string');
      if (!Number.isInteger(limit) || limit < 0) throw new TypeError('limit must be a non-negative integer');
      return predictNext(before, dictionaries(), languageOrder(order), limit);
    },
  });
}
