import test from 'node:test';
import assert from 'node:assert/strict';
import { Dictionary } from '../src/engine.js';
import { createEngineService } from '../src/engine-service.js';

const fixtureDictionaries = () => ({
  nan: new Dictionary([
    { text: '臺灣', reading: 'tâi-uân', keys: ['taiwan'], src: 'fixture' },
  ]),
  cmn: new Dictionary([
    { text: '台灣', reading: 'tai-wan', keys: ['taiwan'], src: 'fixture' },
  ]),
});

test('service injects dictionaries and returns shared-engine candidates', () => {
  const dictionaries = fixtureDictionaries();
  const service = createEngineService({
    getDictionaries: () => dictionaries,
    getLanguageOrder: () => ['nan', 'cmn'],
  });

  const result = service.getCandidates({ buffer: 'taiwan', limit: 10 });
  assert.deepEqual(result.slice(0, 2).map((candidate) => candidate.text), ['臺灣', '台灣']);
  assert.deepEqual(result[0].langs, ['nan']);
  assert.deepEqual(result[1].langs, ['cmn']);
});

test('per-request language order and ranking options are passed through', () => {
  const service = createEngineService({
    getDictionaries: fixtureDictionaries,
    getLanguageOrder: () => ['nan', 'cmn'],
  });

  const result = service.getCandidates({
    buffer: 'taiwan',
    order: ['cmn', 'nan'],
    options: { typo: false, context: '' },
  });
  assert.deepEqual(result.slice(0, 2).map((candidate) => candidate.text), ['台灣', '臺灣']);
});

test('service provides next-word predictions without UI or host dependencies', () => {
  const service = createEngineService({
    getDictionaries: () => ({
      nan: new Dictionary([
        { text: '台灣', reading: 'tâi-uân', keys: ['taiwan'], src: 'fixture' },
      ]),
    }),
    getLanguageOrder: () => ['nan'],
  });

  assert.deepEqual(service.getPredictions({ before: '台' }), [
    { text: '灣', label: '台灣', langs: ['nan'] },
  ]);
});

test('service validates injected dependencies and request shapes', () => {
  assert.throws(() => createEngineService(), /getDictionaries callback/);
  assert.throws(() => createEngineService({ getDictionaries: () => [], getLanguageOrder: () => [] })
    .getCandidates(), /language dictionary map/);
  const service = createEngineService({ getDictionaries: fixtureDictionaries });
  assert.throws(() => service.getCandidates({ buffer: 42 }), /buffer/);
  assert.throws(() => service.getCandidates({ limit: -1 }), /limit/);
  assert.throws(() => service.getPredictions({ before: 42 }), /before/);
});
