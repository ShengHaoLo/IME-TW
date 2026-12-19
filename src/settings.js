// Pure helpers for language priority settings, shared by tests and app.js.
export function normalizeOrder(saved, langs) {
  const known = Array.isArray(saved) ? saved.filter((l) => langs.includes(l)) : [];
  return [...new Set([...known, ...langs])];
}
export function normalizeOff(saved, langs) {
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved.filter((l) => langs.includes(l)))].slice(0, langs.length - 1);
}
export function moveItem(list, index, delta) {
  const next = [...list];
  const j = index + delta;
  if (index < 0 || index >= next.length || j < 0 || j >= next.length) return next;
  [next[index], next[j]] = [next[j], next[index]];
  return next;
}
