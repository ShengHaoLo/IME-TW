// Pure gesture helpers (no DOM), so tap-vs-scroll decisions are testable
// in Node. The candidate strip scrolls horizontally; a finger that moves
// is scrolling to later candidates, not choosing the one it first touched.
// A brush that is too brief is also not a choice: committing a candidate
// requires a deliberate press, so accidental grazes while reaching for
// the keyboard do not insert the wrong word. 50ms (lowered from 90ms in
// v9 after phone testing felt sluggish) still filters ~30ms grazes while
// a normal quick tap commits immediately on release.

export const TAP_MAX_DISTANCE_PX = 8;
export const TAP_MIN_DURATION_MS = 50;
// The space/enter keys commit too, but they are large, deliberate targets
// and fast typists tap them briefly; a shorter floor still filters grazes
// without making normal space taps feel unresponsive.
export const COMMIT_KEY_MIN_DURATION_MS = 40;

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

// The candidate strip implements its own drag-scroll (touch-action: none
// + manual scrollLeft) instead of relying on native pan scrolling: native
// momentum meant a touch meant to stop the strip, or to tap a candidate
// while it was still moving, committed whatever was under the finger.
// With our own drag, movement past the tap threshold is scrolling and
// can never commit on release, and a touch that stops momentum is
// consumed without committing.
export function isScrollDrag(start, current, { maxDistance = TAP_MAX_DISTANCE_PX } = {}) {
  if (!start || !current) return false;
  return Math.hypot(current.x - start.x, current.y - start.y) > maxDistance;
}

// Scroll velocity (px/ms, positive = scrollLeft increasing) from recent
// pointer samples [{x, t}, ...] oldest first. Uses only the last
// `windowMs` so a drag that slowed to a stop before release does not
// fling. Returns 0 when there is not enough recent movement.
export function scrollVelocity(samples, { windowMs = 100 } = {}) {
  if (!samples || samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let first = last;
  for (let i = samples.length - 2; i >= 0; i--) {
    if (last.t - samples[i].t > windowMs) break;
    first = samples[i];
  }
  const dt = last.t - first.t;
  if (dt <= 0) return 0;
  return -(last.x - first.x) / dt;
}

export const FLING_MIN_VELOCITY = 0.35; // px/ms; slower releases just stop
