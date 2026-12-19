// Overlay dictionary: OUR OWN entries/corrections, ranked before the
// imported MOE data (data/moe/*.js).
//
// The MOE datasets are CC BY-ND 3.0 TW — imported entries must not be
// edited (see docs/DATA.md). If a reading needs correcting, add the
// corrected entry here instead (it will outrank the imported one) and
// report the error to the MOE. The old hand-entered seed retired when the
// full MOE datasets were imported (2026-12-19); note its Hakka spelling
// hak-ga did not match MOE hag-ga, which the imported data now provides.
//
// Rows: [text, reading, source, meta?]. Every overlay entry needs a review
// status in meta (see src/dict-validate.js); `reviewed` requires
// reviewedBy + reviewedAt.

export const OVERLAY_META = { status: 'seed-unreviewed' };
// Back-compat alias (older tooling/tests referenced SEED_META).
export const SEED_META = OVERLAY_META;

// Common words the MOE 詞目 sheet does not list as headwords (checked
// 2026-12-19); readings follow MOE conventions but are seed-unreviewed.
const OVERLAY_SRC = 'IME-TW overlay（MOE 詞目未收，未校對）';
export const NAN_RAW = [
  ['臺灣', 'tai5-uan5', OVERLAY_SRC],
  ['臺語', 'tai5-gi2', OVERLAY_SRC],
  ['食飯', 'tsiah8-png7', OVERLAY_SRC],
  ['你好', 'li2-ho2', OVERLAY_SRC],
];
export const HAK_RAW = [];
export const CMN_RAW = [];
