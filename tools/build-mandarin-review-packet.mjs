import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function buildMandarinReviewPacket(dataset, annotatorId) {
  if (!dataset || dataset.schemaVersion !== 1 || !Array.isArray(dataset.cases)
    || typeof dataset.datasetId !== 'string' || !dataset.datasetId.trim()) {
    throw new Error('Expected a schemaVersion 1 Mandarin gold-set dataset with datasetId');
  }
  if (typeof annotatorId !== 'string' || !annotatorId.trim()) {
    throw new Error('A non-empty blinded annotator ID is required');
  }
  const mapping = { datasetId: dataset.datasetId, annotatorId, cases: {} };
  const packet = {
    packetSchemaVersion: 1,
    datasetId: dataset.datasetId,
    language: dataset.language,
    dialect: dataset.dialect,
    annotatorId,
    attribution: dataset.provenance?.attribution || '',
    cases: dataset.cases.map((item) => {
      if (!item || typeof item.id !== 'string' || !item.id.trim()
        || typeof item.input !== 'string' || !item.input.trim()
        || !Array.isArray(item.candidates) || item.candidates.length < 2) {
        throw new Error('Every review case requires an ID, input and at least two candidates');
      }
      const candidates = item.candidates.map((candidate) => {
        if (!candidate || typeof candidate.id !== 'string' || !candidate.id.trim()
          || typeof candidate.text !== 'string' || !candidate.text.trim()) {
          throw new Error('Every candidate requires an ID and non-empty text');
        }
        const opaqueId = 'cand_' + digest(`${dataset.datasetId}|${item.id}|${candidate.id}`).slice(0, 16);
        mapping.cases[item.id] ??= {};
        if (mapping.cases[item.id][opaqueId]) throw new Error('Candidate IDs must be unique within a case');
        mapping.cases[item.id][opaqueId] = candidate.id;
        return { id: opaqueId, text: candidate.text };
      });
      candidates.sort((a, b) => {
        const ah = digest(`${dataset.datasetId}|${item.id}|${annotatorId}|${a.id}`);
        const bh = digest(`${dataset.datasetId}|${item.id}|${annotatorId}|${b.id}`);
        return ah.localeCompare(bh);
      });
      return {
        id: item.id,
        input: item.input,
        context: item.context || '',
        candidates,
        annotation: { contextSufficient: null, ratings: {}, rationale: '', ambiguityNotes: '' }
      };
    })
  };
  return { packet, mapping };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , inputPath, annotatorId, outputPath, mappingPath] = process.argv;
  if (!inputPath || !annotatorId || !outputPath || !mappingPath) {
    console.error('Usage: node tools/build-mandarin-review-packet.mjs <input.json> <annotator-id> <packet.json> <coordinator-map.json>');
    process.exit(2);
  }
  const dataset = JSON.parse(readFileSync(inputPath, 'utf8'));
  const { packet, mapping } = buildMandarinReviewPacket(dataset, annotatorId);
  writeFileSync(outputPath, JSON.stringify(packet, null, 2) + '\n');
  writeFileSync(mappingPath, JSON.stringify(mapping, null, 2) + '\n');
  console.log(`Wrote blinded review packet for ${packet.cases.length} case(s) and a separate coordinator-only mapping file.`);
}
