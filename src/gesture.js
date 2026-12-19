// Pure gesture helpers (no DOM), so tap-vs-scroll decisions are testable
// in Node. The candidate strip scrolls horizontally; a finger that moves
// is scrolling to later candidates, not choosing the one it first touched.
// A brush that is too brief is also not a choice: committing a candidate
// requires a deliberate press, so accidental grazes while reaching for
// the keyboard do not insert the wrong word.

export const TAP_MAX_DISTANCE_PX = 8;
export const TAP_MIN_DURATION_MS = 90;
// The space/enter keys commit too, but they are large, deliberate targets
// and fast typists tap them briefly; a shorter floor still filters grazes
// without making normal space taps feel unresponsive.
export const COMMIT_KEY_MIN_DURATION_MS = 60;

// start/end: { x, y, t } — CSS pixels plus a millisecond timestamp
// (pointer event clientX/clientY/timeStamp). A tap must stay within the
// distance threshold (inclusive) AND last at least the minimum duration
// (inclusive). Missing coordinates or timestamps never commit.
export function isTap(start, end, {
  maxDistance = TAP_MAX_DISTANCE_PX,
  minDuration = TAP_MIN_DURATION_MS,
} = {}) {
  if (!start || !end) return false;
  if (!Number.isFinite(start.t) || !Number.isFinite(end.t)) return false;
  if (end.t - start.t < minDuration) return false;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return Math.hypot(dx, dy) <= maxDistance;
}

// For commit keys (space/enter) the finger may slide off the key while
// held; pointer capture delivers the release to the key and it still
// counts, so there is no distance limit — only the duration floor and
// the once-per-press guarantee enforced by the caller.
export function isCommitPress(start, end, {
  minDuration = COMMIT_KEY_MIN_DURATION_MS,
} = {}) {
  if (!start || !end) return false;
  if (!Number.isFinite(start.t) || !Number.isFinite(end.t)) return false;
  return end.t - start.t >= minDuration;
}
