import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

export function buildMandarinReviewPacket(dataset, annotatorId) {
  if (!dataset || dataset.schemaVersion !== 1 || !Array.isArray(dataset.cases)) {
    throw new Error('Expected a schemaVersion 1 Mandarin gold-set dataset');
  }
  if (typeof annotatorId !== 'string' || !annotatorId.trim()) {
    throw new Error('A non-empty blinded annotator ID is required');
  }
  return {
    packetSchemaVersion: 1,
    datasetId: dataset.datasetId,
    language: dataset.language,
    dialect: dataset.dialect,
    annotatorId,
    cases: dataset.cases.map((item) => {
      if (!item || typeof item.id !== 'string' || !Array.isArray(item.candidates) || item.candidates.length < 2) {
        throw new Error('Every review case requires an ID and at least two candidates');
      }
      const candidates = item.candidates.map((candidate) => {
        if (!candidate || typeof candidate.id !== 'string' || typeof candidate.text !== 'string') {
          throw new Error('Every candidate requires an opaque ID and text');
        }
        return { id: candidate.id, text: candidate.text };
      });
      const seen = new Set();
      candidates.sort((a, b) => {
        const ah = digest(`${dataset.datasetId}| ${item.id}|${annotatorId}|${a.id}`);
        const bh = digest(`${dataset.datasetId}| ${item.id}|${annotatorId}|${b.id}`);
        return ah.localeCompare(bh);
      });
      for (const candidate of candidates) {
        if (seen.has(candidate.id)) throw new Error('Candidate IDs must be unique within a case');
        seen.add(candidate.id);
      }
      return {
        id: item.id,
        input: item.input,
        context: item.context || '',
        candidates,
        annotation: { contextSufficient: null, ratings: {}, rationale: '', ambiguityNotes: '' }
      };
    })
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , inputPath, annotatorId, outputPath] = process.argv;
  if (!inputPath || !annotatorId || !outputPath) {
    console.error('Usage: node tools/build-mandarin-review-packet.mjs <input.json> <annotator-id> <output.json>');
    process.exit(2);
  }
  const dataset = JSON.parse(readFileSync(inputPath, 'utf8'));
  const packet = buildMandarinReviewPacket(dataset, annotatorId);
  writeFileSync(outputPath, JSON.stringify(packet, null, 2) + '\n');
  console.log(`Wrote blinded review packet for ${packet.cases.length} case(s).`);
}
