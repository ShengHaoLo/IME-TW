// Structural CoNLL-U validator for pilot fixtures and reviewed local datasets.
// This checks file structure and basic dependency-tree integrity only; it does not
// certify linguistic correctness or validate every language-specific UD convention.

const UPOS = new Set([
  'ADJ', 'ADP', 'ADV', 'AUX', 'CCONJ', 'DET', 'INTJ', 'NOUN', 'NUM',
  'PART', 'PRON', 'PROPN', 'PUNCT', 'SCONJ', 'SYM', 'VERB', 'X', '_'
]);

function parseId(value) {
  if (/^[1-9][0-9]*$/.test(value)) return { type: 'word', value: Number(value) };
  if (/^[1-9][0-9]*-[1-9][0-9]*$/.test(value)) {
    const [start, end] = value.split('-').map(Number);
    if (end > start) return { type: 'multiword', start, end };
    return null;
  }
  if (/^[1-9][0-9]*\.[1-9][0-9]*$/.test(value)) {
    const [base, sub] = value.split('.').map(Number);
    return { type: 'empty', base, sub };
  }
  return null;
}

function issue(errors, sentence, line, message) {
  errors.push({ sentence, line, message });
}

function validateSentence(rows, sentenceNumber, errors) {
  const records = [];
  for (const row of rows) {
    if (row.content.startsWith('#')) continue;
    const fields = row.content.split('\t');
    if (fields.length !== 10) {
      issue(errors, sentenceNumber, row.line, 'expected 10 tab-separated columns, found ' + fields.length);
      continue;
    }
    const id = parseId(fields[0]);
    if (!id) {
      issue(errors, sentenceNumber, row.line, 'invalid token ID: ' + fields[0]);
      continue;
    }
    if (!fields[1] || fields[1] === '_') {
      issue(errors, sentenceNumber, row.line, 'FORM must not be empty or underscore');
    }
    if (id.type === 'word' && !UPOS.has(fields[3])) {
      issue(errors, sentenceNumber, row.line, 'unknown UPOS tag: ' + fields[3]);
    }
    records.push({ id, fields, line: row.line });
  }

  if (!records.length) {
    issue(errors, sentenceNumber, rows[0]?.line ?? 1, 'sentence contains no token rows');
    return 0;
  }

  const seen = new Set();
  for (const record of records) {
    const key = record.fields[0];
    if (seen.has(key)) issue(errors, sentenceNumber, record.line, 'duplicate token ID: ' + key);
    seen.add(key);
  }

  const words = records.filter((r) => r.id.type === 'word');
  const wordIds = new Set(words.map((r) => r.id.value));
  const sortedIds = [...wordIds].sort((a, b) => a - b);
  sortedIds.forEach((id, index) => {
    if (id !== index + 1) {
      const record = words.find((r) => r.id.value === id);
      issue(errors, sentenceNumber, record?.line ?? rows[0].line,
        'integer token IDs must be consecutive from 1; expected ' + (index + 1) + ', found ' + id);
    }
  });

  for (const record of records) {
    if (record.id.type === 'multiword') {
      const { start, end } = record.id;
      if (!wordIds.has(start) || !wordIds.has(end)) {
        issue(errors, sentenceNumber, record.line, 'multiword token range must cover existing integer token IDs');
      }
      if (record.fields[6] !== '_' || record.fields[7] !== '_') {
        issue(errors, sentenceNumber, record.line, 'multiword token HEAD and DEPREL must be underscore');
      }
    } else if (record.id.type === 'empty') {
      if (!wordIds.has(record.id.base)) {
        issue(errors, sentenceNumber, record.line, 'empty node base ID does not exist');
      }
      if (record.fields[6] !== '_' || record.fields[7] !== '_') {
        issue(errors, sentenceNumber, record.line, 'empty node HEAD and DEPREL must be underscore');
      }
    }
  }

  const roots = [];
  const parents = new Map();
  for (const record of words) {
    const [id, form, lemma, upos, xpos, feats, headText, deprel] = record.fields;
    if (!/^(0|[1-9][0-9]*)$/.test(headText)) {
      issue(errors, sentenceNumber, record.line, 'word HEAD must be a non-negative integer');
      continue;
    }
    const head = Number(headText);
    const tokenId = record.id.value;
    if (head !== 0 && !wordIds.has(head)) {
      issue(errors, sentenceNumber, record.line, 'HEAD references missing integer token: ' + head);
    }
    if (head === tokenId) {
      issue(errors, sentenceNumber, record.line, 'token cannot be its own HEAD');
    }
    if (!deprel || deprel === '_') {
      issue(errors, sentenceNumber, record.line, 'word DEPREL must not be empty or underscore');
    }
    if (head === 0) {
      roots.push(record);
      if (deprel !== 'root') issue(errors, sentenceNumber, record.line, 'HEAD=0 must use DEPREL=root');
    } else if (deprel === 'root') {
      issue(errors, sentenceNumber, record.line, 'DEPREL=root must use HEAD=0');
    }
    parents.set(tokenId, head);
  }

  if (roots.length !== 1) {
    issue(errors, sentenceNumber, rows[0].line, 'sentence must have exactly one root; found ' + roots.length);
  }

  for (const tokenId of parents.keys()) {
    const visited = new Set();
    let current = tokenId;
    while (current !== 0 && parents.has(current)) {
      if (visited.has(current)) {
        const record = words.find((r) => r.id.value === tokenId);
        issue(errors, sentenceNumber, record?.line ?? rows[0].line, 'dependency cycle detected from token ' + tokenId);
        break;
      }
      visited.add(current);
      current = parents.get(current);
    }
  }

  return words.length;
}

export function validateConllu(content) {
  const errors = [];
  const lines = content.split(/\r?\n/);
  let sentenceRows = [];
  let sentenceNumber = 0;
  let tokenCount = 0;

  const finish = () => {
    if (!sentenceRows.length) return;
    sentenceNumber += 1;
    tokenCount += validateSentence(sentenceRows, sentenceNumber, errors);
    sentenceRows = [];
  };

  for (let index = 0; index < lines.length; index += 1) {
    const value = lines[index];
    if (!value.trim()) {
      finish();
    } else {
      sentenceRows.push({ content: value, line: index + 1 });
    }
  }
  finish();

  if (!sentenceNumber) {
    errors.push({ sentence: 0, line: 1, message: 'file contains no sentences' });
  }

  return { errors, sentences: sentenceNumber, tokens: tokenCount };
}

if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const { readFileSync } = await import('node:fs');
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node tools/validate-conllu.mjs <file.conllu>');
    process.exit(2);
  }
  const result = validateConllu(readFileSync(file, 'utf8'));
  for (const error of result.errors) {
    console.error('ERROR sentence ' + error.sentence + ', line ' + error.line + ': ' + error.message);
  }
  console.log(result.errors.length
    ? 'FAILED: ' + result.errors.length + ' error(s), ' + result.sentences + ' sentence(s), ' + result.tokens + ' token(s)'
    : 'OK: ' + result.sentences + ' sentence(s), ' + result.tokens + ' token(s)');
  process.exit(result.errors.length ? 1 : 0);
}
