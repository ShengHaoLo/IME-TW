import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Mandarin calibration packet is separate, project-authored and has no gold labels or ranking', () => {
  const packet = JSON.parse(readFileSync(new URL('../fixtures/calibration/mandarin-calibration-v1.json', import.meta.url), 'utf8'));
  assert.equal(packet.purpose, 'calibration-only-not-evaluation');
  assert.equal(packet.provenance.kind, 'project-authored');
  assert.equal(packet.cases.length, 10);
  const ids = new Set();
  for (const item of packet.cases) {
    assert.ok(item.id.startsWith('cal-'));
    assert.ok(!ids.has(item.id));
    ids.add(item.id);
    assert.ok(item.input && item.context);
    assert.equal(item.candidates.length, 3);
    assert.deepEqual(item.ratings, {});
    assert.equal(item.contextSufficient, null);
    assert.ok(!('goldOrder' in item) && !('relevance' in item));
    assert.ok(!('baselineOrder' in item) && !('candidateOrder' in item));
  }
});
