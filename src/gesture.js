// Pure gesture helpers (no DOM), so tap-vs-scroll decisions are testable
// in Node. The candidate strip scrolls horizontally; a finger that moves
// is scrolling to later candidates, not choosing the one it first touched.

export const TAP_MAX_DISTANCE_PX = 10;

// start/end: { x, y } in CSS pixels (e.g. pointer event clientX/clientY).
// Movement within the threshold (inclusive) counts as a tap; anything
// larger is a scroll/drag and must not commit a candidate.
export function isTap(start, end, maxDistance = TAP_MAX_DISTANCE_PX) {
  if (!start || !end) return false;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  return Math.hypot(dx, dy) <= maxDistance;
}
