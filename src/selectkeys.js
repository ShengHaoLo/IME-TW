// Candidate selection keys 1-9 (issue #20), desktop-IME convention.
//
// Rule: while composing, digit 1-9 picks the candidate with that number
// (the first nine candidates show their number). While not composing the
// digit key keeps its ordinary input meaning, which resolves the 大千
// conflict: in QWERTY mode it types the digit itself, in 大千 mode it
// types the Bopomofo symbol on that key (1=ㄅ, 2=ㄉ, ... 8=ㄚ) so a
// syllable can still start from the number row. The whole feature can be
// switched off in settings (數字選字 1–9); off restores the old behaviour
// everywhere, including romanisation tone digits (hag6, tai5) and the
// 大千 number row mid-syllable.
//
// A digit beyond the candidate count is not a selection: it falls through
// to ordinary input instead of being a dead key.

export const SELECT_DIGITS = '123456789';

// Index of the candidate a digit key picks, or null when the digit should
// be treated as ordinary input.
export function candidateIndexForDigit(digit, { enabled = true, composing = false, count = 0 } = {}) {
  if (!enabled || !composing) return null;
  const i = SELECT_DIGITS.indexOf(digit);
  if (i < 0 || i >= count) return null;
  return i;
}

// Number shown on a candidate, or null when it has no selection key.
// Only the first nine composing candidates are numbered, and only while
// the feature is on, so a shown number always matches what the key picks.
export function candidateNumber(index, { enabled = true, composing = false } = {}) {
  if (!enabled || !composing || index < 0 || index >= SELECT_DIGITS.length) return null;
  return SELECT_DIGITS[index];
}
