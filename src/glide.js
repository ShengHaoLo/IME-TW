// Glide (swipe) typing + one-hand keyboard settings (#40, #44).
// Pure helpers, no DOM, so path decoding is testable in Node.
//
// Glide decoding: the finger path is resampled, the letters it passes
// over are collected in order, and dictionary keys (English words and
// toneless romanisation keys for 臺/客/華/族） whose letters appear in
// that order are scored by how closely the ideal key-centre polyline
// matches the actual path, plus word frequency and language priority.
// Everything runs on-device against the already-loaded dictionaries;
// the path itself is never stored.

// ---- One-hand mode (#44) ----

export const ONE_HAND_MODES = ['off', 'left', 'right'];
export const ONE_HAND_WIDTH_MIN = 60;
export const ONE_HAND_WIDTH_MAX = 95;
export const ONE_HAND_WIDTH_DEFAULT = 80;

export function normalizeOneHand(v) {
  return ONE_HAND_MODES.includes(v) ? v : 'off';
}

export function normalizeOneHandWidth(v) {
  if (v === null || v === undefined || v === '') return ONE_HAND_WIDTH_DEFAULT;
  const n = Number(v);
  if (!Number.isFinite(n)) return ONE_HAND_WIDTH_DEFAULT;
  return Math.max(ONE_HAND_WIDTH_MIN, Math.min(ONE_HAND_WIDTH_MAX, Math.round(n)));
}

// Glide is on unless explicitly switched off (Gboard-style default).
export function normalizeGlide(v) {
  return v !== false;
}

// A press becomes a glide only once the finger has clearly left the
// starting key: far enough that a tap (or the small drift before a
// long-press variant popup opens) never turns into a glide. The caller
// additionally requires that the long-press popup has not opened yet,
// so long-press + slide-to-variant keeps working exactly as before.
export const GLIDE_MIN_DISTANCE_PX = 28;
export function isGlideStart(start, current, keyWidth = 0) {
  if (!start || !current) return false;
  const threshold = Math.max(GLIDE_MIN_DISTANCE_PX, keyWidth * 0.8);
  return Math.hypot(current.x - start.x, current.y - start.y) > threshold;
}

// ---- Path geometry ----

// Resample a polyline to `n` points spaced by arc length.
export function resample(points, n = 24) {
  if (!points?.length) return [];
  if (points.length === 1 || n < 2) return Array.from({ length: n }, () => points[0]);
  const seg = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    seg.push(d);
    total += d;
  }
  if (!total) return Array.from({ length: n }, () => points[0]);
  const out = [];
  let walked = 0;
  let i = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (i < seg.length - 1 && walked + seg[i] < target) { walked += seg[i]; i++; }
    const d = seg[i] || 1;
    const f = Math.max(0, Math.min(1, (target - walked) / d));
    out.push({
      x: points[i].x + (points[i + 1].x - points[i].x) * f,
      y: points[i].y + (points[i + 1].y - points[i].y) * f,
    });
  }
  return out;
}

// Letters the path passes over, in order, consecutive duplicates
// collapsed. `centers` maps letter -> {x, y}; `keyWidth` is the
// centre-to-centre spacing used as the capture radius scale.
export function pathLetters(points, centers, keyWidth) {
  if (!points?.length || !centers) return [];
  const letters = Object.keys(centers);
  const dense = resample(points, Math.max(24, Math.min(160, points.length * 4)));
  const radius = keyWidth * 0.72;
  const out = [];
  for (const p of dense) {
    let best = null;
    let bestD = Infinity;
    for (const l of letters) {
      const c = centers[l];
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) { bestD = d; best = l; }
    }
    if (best && bestD <= radius && out[out.length - 1] !== best) out.push(best);
  }
  return out;
}

// How many of `word`'s letters are missing from the visited sequence
// (in order). 0 = word is a subsequence of the path. Double letters
// (hello) count once, because the path visits that key once.
function missingLetters(word, visited) {
  let vi = 0;
  let missing = 0;
  let prev = '';
  for (const ch of word) {
    if (ch === prev) continue;
    prev = ch;
    let found = false;
    while (vi < visited.length) {
      if (visited[vi++] === ch) { found = true; break; }
    }
    if (!found) missing++;
  }
  return missing;
}

// Mean distance between the actual path and the ideal polyline through
// the word's key centres, in units of key width. Lower is better.
function shapeDistance(word, sampledPath, centers, keyWidth) {
  const ideal = [];
  for (const ch of word) {
    const c = centers[ch];
    if (!c) return Infinity;
    ideal.push(c);
  }
  const idealSampled = resample(ideal, sampledPath.length);
  let sum = 0;
  for (let i = 0; i < sampledPath.length; i++) {
    sum += Math.hypot(sampledPath[i].x - idealSampled[i].x, sampledPath[i].y - idealSampled[i].y);
  }
  return sum / sampledPath.length / keyWidth;
}

// Decode a glide path against the dictionaries.
//   points: [{x, y}, ...] finger path (client coordinates)
//   centers: { a: {x, y}, ... } letter key centres, same coordinates
//   keyWidth: centre-to-centre key spacing in px
//   dicts: { lang: Dictionary } (uses sortedKeys + index + freq)
//   order: language priority, best first
// Returns [{ key, lang, score }] best first (score lower = better),
// at most `limit` entries, one per key (best language kept).
export function decodeGlide(points, centers, keyWidth, dicts, order, limit = 6) {
  if (!points || points.length < 2 || !keyWidth) return [];
  const visited = pathLetters(points, centers, keyWidth);
  if (visited.length < 2) return [];
  const first = visited[0];
  const last = visited[visited.length - 1];
  const sampled = resample(points, 24);
  const byKey = new Map();

  order.forEach((lang, rank) => {
    const dict = dicts?.[lang];
    if (!dict?.sortedKeys?.length) return;
    // Only keys starting with the first visited letter can match;
    // binary-search that slice of the sorted key list instead of
    // scanning the whole dictionary (cmn has ~150k keys).
    const keys = dict.sortedKeys;
    let lo = 0;
    let hi = keys.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (keys[mid] < first) lo = mid + 1; else hi = mid;
    }
    for (let i = lo; i < keys.length && keys[i].startsWith(first); i++) {
      const key = keys[i];
      if (key.length < 2 || key.length > 14 || !/^[a-z]+$/.test(key)) continue;
      // The finger ends on (or next to) the last letter; allow the
      // final letter to be one the path only approached.
      const endOk = key[key.length - 1] === last
        || visited.slice(-2).includes(key[key.length - 1]);
      if (!endOk) continue;
      const missing = missingLetters(key, visited);
      if (missing > 1) continue;
      const shape = shapeDistance(key, sampled, centers, keyWidth);
      if (!Number.isFinite(shape) || shape > 1.9) continue;
      const entries = dict.index.get(key) || [];
      const freq = entries.reduce((m, e) => Math.max(m, e.f || 0), 0);
      // Frequency breaks ties between same-shaped keys (the vs teh);
      // language priority is a gentle nudge, not a veto, so an English
      // glide still wins when 臺語 is first but has no such shape.
      const score = shape + missing * 0.45 + rank * 0.04
        - Math.min(0.35, Math.log1p(freq) * 0.02);
      const prev = byKey.get(key);
      if (!prev || score < prev.score) byKey.set(key, { key, lang, score });
    }
  });

  return [...byKey.values()].sort((a, b) => a.score - b.score).slice(0, limit);
}
