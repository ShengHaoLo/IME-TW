import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const CATEGORIES = [0, 1, 2, 3];
function safeRatio(a, b) { return b === 0 ? null : a / b; }
export function analyzeMandarinAgreement(dataset) {
  const pairs = [], cases = [], candidateGroups = new Map();
  for (const item of dataset?.cases || []) {
    if (!['double-annotated', 'adjudicated'].includes(item.annotationStatus) || !Array.isArray(item.annotations) || item.annotations.length !== 2) continue;
    const [left, right] = item.annotations;
    if (!left || !right || !left.ratings || !right.ratings) continue;
    for (const candidate of item.candidates || []) {
      const a = left.ratings?.[candidate.id], b = right.ratings?.[candidate.id];
      if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a <= 3 && b >= 0 && b <= 3) {
        pairs.push({ caseId: item.id, candidateId: candidate.id, a, b });
        if (!candidateGroups.has(candidate.id)) candidateGroups.set(candidate.id, []);
        candidateGroups.get(candidate.id).push({ a, b });
      }
    }
    const valid = (item.candidates || []).filter(c => Number.isInteger(left.ratings?.[c.id]) && Number.isInteger(right.ratings?.[c.id]));
    const disagreements = valid.filter(c => left.ratings[c.id] !== right.ratings[c.id]);
    cases.push({ caseId: item.id, candidateCount: valid.length, exactAgreement: valid.length ? (valid.length - disagreements.length) / valid.length : null,
      disagreementCount: disagreements.length, severeDisagreementCount: disagreements.filter(c => Math.abs(left.ratings[c.id] - right.ratings[c.id]) >= 2).length });
  }
  const n = pairs.length, exact = pairs.filter(p => p.a === p.b).length;
  const withinOne = pairs.filter(p => Math.abs(p.a - p.b) <= 1).length, severe = pairs.filter(p => Math.abs(p.a - p.b) >= 2).length;
  const leftCounts = CATEGORIES.map(c => pairs.filter(p => p.a === c).length);
  const rightCounts = CATEGORIES.map(c => pairs.filter(p => p.b === c).length);
  const totalCounts = CATEGORIES.map((_, i) => leftCounts[i] + rightCounts[i]);
  let observedAgreement = 0, expectedAgreement = 0;
  for (const i of CATEGORIES) for (const j of CATEGORIES) {
    const weight = 1 - ((i - j) / 3) ** 2;
    observedAgreement += pairs.filter(p => p.a === i && p.b === j).length / (n || 1) * weight;
    expectedAgreement += (safeRatio(leftCounts[i], n) || 0) * (safeRatio(rightCounts[j], n) || 0) * weight;
  }
  const weightedKappa = n < 2 || 1 - expectedAgreement === 0 ? null : (observedAgreement - expectedAgreement) / (1 - expectedAgreement);
  const totalRatings = 2 * n;
  const distanceSquared = (a, b) => {
    if (a === b || totalRatings <= 1) return 0;
    let mass = 0;
    for (let c = Math.min(a, b); c < Math.max(a, b); c++) mass += totalCounts[c];
    return (mass / (totalRatings - 1)) ** 2;
  };
  let observedDisagreement = 0;
  for (const p of pairs) observedDisagreement += 2 * distanceSquared(p.a, p.b);
  observedDisagreement = safeRatio(observedDisagreement, totalRatings);
  let expectedDisagreement = 0;
  if (totalRatings > 1) {
    for (const i of CATEGORIES) for (const j of CATEGORIES) expectedDisagreement += totalCounts[i] * totalCounts[j] * distanceSquared(i, j);
    expectedDisagreement = safeRatio(expectedDisagreement, totalRatings * (totalRatings - 1));
  } else expectedDisagreement = null;
  const ordinalAlpha = expectedDisagreement === null || expectedDisagreement === 0 || observedDisagreement === null ? null : 1 - observedDisagreement / expectedDisagreement;
  const candidateSummaries = [...candidateGroups.entries()].map(([candidateId, rows]) => ({
    candidateId, pairedRatingCount: rows.length,
    exactAgreement: safeRatio(rows.filter(p => p.a === p.b).length, rows.length),
    meanAbsoluteDifference: safeRatio(rows.reduce((sum, p) => sum + Math.abs(p.a - p.b), 0), rows.length),
    severeDisagreementCount: rows.filter(p => Math.abs(p.a - p.b) >= 2).length
  }));
  return {
    schemaVersion: 1, datasetId: dataset?.datasetId || null, status: n < 2 ? 'insufficient-paired-ratings' : 'computed',
    unit: 'case-candidate rating pair', pairedRatingCount: n, caseCount: cases.length,
    exactAgreement: safeRatio(exact, n), withinOnePointAgreement: safeRatio(withinOne, n),
    severeDisagreementRate: safeRatio(severe, n), quadraticWeightedCohenKappa: weightedKappa,
    krippendorffOrdinalAlpha: ordinalAlpha,
    note: 'Agreement measures consistency, not correctness. It does not replace expert adjudication or establish linguistic quality.', cases, candidateSummaries
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const input = process.argv[2] || 'fixtures/evaluation/mandarin-goldset.json';
  const report = analyzeMandarinAgreement(JSON.parse(readFileSync(input, 'utf8')));
  writeFileSync('reports/mandarin-annotation-agreement.json', JSON.stringify(report, null, 2) + '\n');
  const fmt = v => v === null ? 'undefined (insufficient/degenerate sample)' : v.toFixed(3);
  const lines = ['# Mandarin Annotation Agreement', '', '> Agreement measures consistency, not correctness. Expert adjudication remains mandatory.', '',
    `Status: ${report.status}`, `Paired ratings: ${report.pairedRatingCount} | Cases: ${report.caseCount}`,
    `Exact agreement: ${fmt(report.exactAgreement)}`, `Within-one-point agreement: ${fmt(report.withinOnePointAgreement)}`,
    `Severe disagreement (difference >= 2): ${fmt(report.severeDisagreementRate)}`,
    `Quadratic weighted Cohen's kappa: ${fmt(report.quadraticWeightedCohenKappa)}`,
    `Krippendorff's ordinal alpha: ${fmt(report.krippendorffOrdinalAlpha)}`, '',
    'No agreement statistic automatically accepts a dataset or replaces adjudication.'];
  writeFileSync('reports/mandarin-annotation-agreement.md', lines.join('\n') + '\n');
  console.log(`Mandarin annotation agreement: ${report.status}; ${report.pairedRatingCount} paired ratings.`);
}
