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
  if (/^(0|[1-9][0-9]*)\.[1-9][0-9]*$/.test(value)) {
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
    if (id.type !== 'empty' && (!fields[1] || fields[1] === '_')) {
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

  const multiwordRanges = [];
  const emptyNodeSequences = new Map();
  for (const record of records) {
    if (record.id.type === 'multiword') {
      const { start, end } = record.id;
      if (!wordIds.has(start) || !wordIds.has(end)) {
        issue(errors, sentenceNumber, record.line, 'multiword token range must cover existing integer token IDs');
      }
      if (end <= start) {
        issue(errors, sentenceNumber, record.line, 'multiword token range must contain at least two words');
      }
      for (const range of multiwordRanges) {
        if (start <= range.end && end >= range.start) {
          issue(errors, sentenceNumber, record.line, 'multiword token ranges must not overlap');
        }
      }
      multiwordRanges.push({ start, end });
      const invalidColumns = [2, 3, 4, 8].filter((index) => record.fields[index] !== '_');
      if (record.fields[5] !== '_' && record.fields[5] !== 'Typo=Yes') invalidColumns.push(5);
      if (invalidColumns.length) {
        issue(errors, sentenceNumber, record.line, 'multiword token annotation columns must be underscore (except FEATS=Typo=Yes)');
      }
      const firstWord = records.find((item) => item.id.type === 'word' && item.id.value === start);
      if (firstWord && records.indexOf(record) > records.indexOf(firstWord)) {
        issue(errors, sentenceNumber, record.line, 'multiword token range line must precede its first word');
      }
    } else if (record.id.type === 'empty') {
      if (record.id.base !== 0 && !wordIds.has(record.id.base)) {
        issue(errors, sentenceNumber, record.line, 'empty node base ID does not exist');
      }
      if (record.fields[6] !== '_' || record.fields[7] !== '_') {
        issue(errors, sentenceNumber, record.line, 'empty node HEAD and DEPREL must be underscore');
      }
      if (!record.fields[8] || record.fields[8] === '_') {
        issue(errors, sentenceNumber, record.line, 'empty node DEPS must not be empty or underscore');
      }
      const baseWord = record.id.base === 0
        ? null
        : records.find((item) => item.id.type === 'word' && item.id.value === record.id.base);
      const nextWord = records.find((item) => item.id.type === 'word' && item.id.value === record.id.base + 1);
      if (record.id.base !== 0 && (!baseWord || records.indexOf(record) < records.indexOf(baseWord))) {
        issue(errors, sentenceNumber, record.line, 'empty node must appear after its base word');
      }
      if (nextWord && records.indexOf(record) > records.indexOf(nextWord)) {
        issue(errors, sentenceNumber, record.line, 'empty node must appear before the next integer word');
      }
      const sequence = emptyNodeSequences.get(record.id.base) ?? [];
      sequence.push({ sub: record.id.sub, line: record.line });
      emptyNodeSequences.set(record.id.base, sequence);
    }
  }
  for (const [base, sequence] of emptyNodeSequences) {
    sequence.forEach((node, index) => {
      if (node.sub !== index + 1) {
        issue(errors, sentenceNumber, node.line,
          'empty node IDs after base ' + base + ' must form a sequence starting at 1 in file order');
      }
    });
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
