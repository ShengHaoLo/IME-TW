#!/usr/bin/env node
// Source-backed orthography preflight. This does not certify lexical or grammatical correctness.
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const profileUrl = new URL('../specs/orthographies/amis-2024.json', import.meta.url);
export const amisProfile = JSON.parse(readFileSync(profileUrl, 'utf8'));

const isLetter = (token) => /^[a-z]+$/i.test(token);

export function validateAmisWord(word, dialect = 'general') {
  if (typeof word !== 'string' || !word.length) {
    return [{ severity: 'error', code: 'empty-word', message: 'Expected a non-empty word form.' }];
  }
  const findings = [];
  if (word !== word.normalize('NFC')) {
    findings.push({ severity: 'error', code: 'non-nfc', message: 'Word form is not Unicode NFC.' });
  }
  const variant = amisProfile.orthographies[dialect];
  if (!variant) {
    return [{ severity: 'error', code: 'unknown-profile', message: 'Unknown Amis orthography profile: ' + dialect }];
  }

  const allowed = new Set([...variant.consonants, ...variant.vowels]);
  let previousWasLetter = false;
  let previousWasLongMarker = false;
  const tokens = [];
  for (let i = 0; i < word.length;) {
    const rest = word.slice(i);
    const lower = rest.toLowerCase();
    const digraph = variant.consonants.includes('ng') && lower.startsWith('ng') ? 'ng' : null;
    if (digraph) {
      tokens.push(digraph);
      i += 2;
      previousWasLetter = true;
      previousWasLongMarker = false;
      continue;
    }
    const char = [...rest][0];
    const width = char.length;
    if (char === ':') {
      if (!previousWasLetter) {
        findings.push({ severity: 'error', code: 'long-marker-without-preceding-letter', message: 'The long-vowel marker must follow a letter.' });
      } else if (previousWasLongMarker) {
        findings.push({ severity: 'error', code: 'repeated-long-marker', message: 'The long-vowel marker cannot be repeated.' });
      }
      tokens.push(char);
      i += width;
      previousWasLetter = false;
      previousWasLongMarker = true;
      continue;
    }
    if (char === '’' || char === '^') {
      if (!allowed.has(char)) {
        findings.push({ severity: 'warning', code: 'unsupported-character', character: char, message: 'Character is not listed in this dialect profile.' });
      }
      tokens.push(char);
      i += width;
      previousWasLetter = true;
      previousWasLongMarker = false;
      continue;
    }
    if (/[a-z]/i.test(char)) {
      const token = char.toLowerCase();
      if (!allowed.has(token)) {
        const legacy = amisProfile.validationPolicy.legacyCharacters[token];
        findings.push({
          severity: 'warning',
          code: legacy ? 'legacy-character' : 'unsupported-character',
          character: char,
          message: legacy ? 'Character is not in the 2024 profile; check transition-period or legacy usage.' : 'Character is not listed in this dialect profile.'
        });
      }
      tokens.push(token);
      i += width;
      previousWasLetter = true;
      previousWasLongMarker = false;
      continue;
    }
    if (char === "'") {
      findings.push({ severity: 'warning', code: 'ascii-apostrophe', character: char, message: 'The official profile lists ’; confirm the intended character and source convention.' });
      tokens.push(char);
      i += width;
      previousWasLetter = true;
      previousWasLongMarker = false;
      continue;
    }
    findings.push({ severity: 'warning', code: 'unknown-character', character: char, message: 'Character was not evaluated by the Amis profile.' });
    tokens.push(char);
    i += width;
    previousWasLetter = false;
    previousWasLongMarker = false;
  }

  if (dialect === 'nanshi') {
    const hasV = tokens.includes('v');
    const hasB = tokens.includes('b');
    if (hasV && hasB) {
      findings.push({ severity: 'error', code: 'mixed-nanshi-v-and-b', message: 'The 2024 notice says v and b must not be mixed in the same Nanshi spelling.' });
    }
  }
  return findings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dialect = process.argv[2] || 'general';
  const words = process.argv.slice(3);
  if (!words.length) {
    console.error('Usage: node tools/validate-orthography.mjs <general|nanshi> <word> [word...]');
    process.exit(2);
  }
  let errors = 0;
  let warnings = 0;
  for (const word of words) {
    const findings = validateAmisWord(word, dialect);
    errors += findings.filter((x) => x.severity === 'error').length;
    warnings += findings.filter((x) => x.severity === 'warning').length;
    console.log(JSON.stringify({ word, dialect, findings }));
  }
  console.log(JSON.stringify({ dialect, words: words.length, errors, warnings }));
  process.exit(errors ? 1 : 0);
}
