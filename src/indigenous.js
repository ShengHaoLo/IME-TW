// Indigenous-language input framework: Latin-based orthographies, no lexicon.
//
// All officially recognised Indigenous languages of Taiwan use Latin-based
// writing systems (羅馬字), with language-specific letters and conventions
// (e.g. ' for the glottal stop in several languages, ng, and special vowels
// available from the 符號 panel). Until a licensed, speaker-reviewed lexicon
// exists for a language, this mode only normalises what the user typed; it
// never invents candidates. See data/indigenous.js.

const ALLOWED = /^[a-z'-]+$/;

// Normalise typed input: lowercase, collapse repeated hyphens, trim stray
// leading/trailing hyphens. Apostrophes (glottal stop) are preserved.
// Returns '' for empty or unsupported input.
export function normalizeIndigenous(buffer) {
  const s = String(buffer || '').toLowerCase();
  if (!s || !ALLOWED.test(s)) return '';
  return s.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '');
}
