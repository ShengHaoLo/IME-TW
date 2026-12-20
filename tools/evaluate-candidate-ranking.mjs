function validateRanking(ranking, relevance) {
  if (!Array.isArray(ranking) || ranking.some(item => typeof item !== 'string' || !item)) {
    throw new TypeError('ranking must be an array of non-empty candidate strings');
  }
  if (new Set(ranking).size !== ranking.length) throw new TypeError('ranking candidates must be unique');
  if (!relevance || typeof relevance !== 'object' || Array.isArray(relevance)) {
    throw new TypeError('relevance must be an object');
  }
  for (const [candidate, grade] of Object.entries(relevance)) {
    if (!candidate || !Number.isFinite(grade) || grade < 0) {
      throw new TypeError('relevance grades must be finite non-negative numbers');
    }
  }
}

function dcg(grades, k) {
  return grades.slice(0, k).reduce((sum, grade, index) => (
    sum + (Math.pow(2, grade) - 1) / Math.log2(index + 2)
  ), 0);
}

export function rankingMetrics(ranking, relevance, k = 5) {
  validateRanking(ranking, relevance);
  if (!Number.isInteger(k) || k < 1) throw new TypeError('k must be a positive integer');
  const grades = ranking.map(candidate => relevance[candidate] ?? 0);
  const firstRelevant = grades.findIndex(grade => grade > 0);
  const ideal = Object.values(relevance).sort((a, b) => b - a);
  const idealDcg = dcg(ideal, k);
  return {
    top1: grades[0] > 0 ? 1 : 0,
    reciprocalRank: firstRelevant < 0 ? 0 : 1 / (firstRelevant + 1),
    ndcgAtK: idealDcg === 0 ? 0 : dcg(grades, k) / idealDcg
  };
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

export function evaluateRankingCases(cases, k = 5) {
  if (!Array.isArray(cases)) throw new TypeError('cases must be an array');
  const seen = new Set();
  const groups = new Map();
  const caseResults = cases.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id
      || typeof item.language !== 'string' || !item.language
      || typeof item.profileId !== 'string' || !item.profileId
      || typeof item.annotationStatus !== 'string'
      || typeof item.dialect !== 'string' || !Array.isArray(item.baselineOrder)
      || !Array.isArray(item.candidateOrder) || !item.relevance || typeof item.relevance !== 'object') {
      throw new TypeError('each case requires id, language, dialect, profileId, annotationStatus, rankings and relevance');
    }
    if (seen.has(item.id)) throw new TypeError(`duplicate evaluation case id: ${item.id}`);
    seen.add(item.id);
    const baseline = rankingMetrics(item.baselineOrder, item.relevance, k);
    const candidate = rankingMetrics(item.candidateOrder, item.relevance, k);
    if (['unknown', 'unreviewed'].includes(item.annotationStatus)
      && item.baselineOrder.join('\u0000') !== item.candidateOrder.join('\u0000')) {
      throw new Error(`unknown/unreviewed case must preserve baseline order: ${item.id}`);
    }
    const groupKey = [item.language, item.dialect, item.profileId].join('|');
    if (!groups.has(groupKey)) groups.set(groupKey, { language: item.language, dialect: item.dialect, profileId: item.profileId, baseline: [], candidate: [] });
    const group = groups.get(groupKey);
    group.baseline.push(baseline);
    group.candidate.push(candidate);
    return { id: item.id, language: item.language, dialect: item.dialect, profileId: item.profileId, annotationStatus: item.annotationStatus, baseline, candidate,
      delta: { top1: candidate.top1 - baseline.top1, reciprocalRank: candidate.reciprocalRank - baseline.reciprocalRank, ndcgAtK: candidate.ndcgAtK - baseline.ndcgAtK } };
  });
  const summaries = [...groups.values()].sort((a, b) => (
    a.language.localeCompare(b.language) || a.dialect.localeCompare(b.dialect) || a.profileId.localeCompare(b.profileId)
  )).map(group => {
    const mean = key => ({
      top1: average(group[key].map(result => result.top1)),
      reciprocalRank: average(group[key].map(result => result.reciprocalRank)),
      ndcgAtK: average(group[key].map(result => result.ndcgAtK))
    });
    const baseline = mean('baseline');
    const candidate = mean('candidate');
    return { language: group.language, dialect: group.dialect, profileId: group.profileId, caseCount: group.baseline.length, baseline, candidate,
      delta: { top1: candidate.top1 - baseline.top1, reciprocalRank: candidate.reciprocalRank - baseline.reciprocalRank, ndcgAtK: candidate.ndcgAtK - baseline.ndcgAtK } };
  });
  return { schemaVersion: 1, k, caseCount: caseResults.length, cases: caseResults, summaries };
}

export function renderEvaluationMarkdown(report) {
  const lines = [
    '# Candidate Ranking Evaluation (Synthetic Software Fixture)',
    '',
    '> This report evaluates deterministic fixture behavior only. It is not a measure of real-world linguistic quality.',
    '',
    `Cases: ${report.caseCount} | NDCG cutoff: ${report.k}`,
    '',
    '| Language | Dialect | Profile | Cases | Baseline Top-1 | Candidate Top-1 | Δ Top-1 | Baseline MRR | Candidate MRR | Baseline NDCG | Candidate NDCG |`,
    '|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|'
  ];
  for (const row of report.summaries) {
    lines.push(`|${row.language}|${row.dialect}|${row.profileId}|${row.caseCount}|${row.baseline.top1.toFixed(3)}|${row.candidate.top1.toFixed(3)}|${row.delta.top1.toFixed(3)}|${row.baseline.reciprocalRank.toFixed(3)}|${row.candidate.reciprocalRank.toFixed(3)}|${row.baseline.ndcgAtK.toFixed(3)}|${row.candidate.ndcgAtK.toFixed(3)}|`);
  }
  lines.push('', '## Case-level results', '', '| Case | Status | Baseline (Top-1 / MRR / NDCG) | Candidate (Top-1 / MRR / NDCG) |', '|---|---|---:|---:|');
  for (const item of report.cases) {
    const fmt = x => `${x.top1.toFixed(3)} / ${x.reciprocalRank.toFixed(3)} / ${x.ndcgAtK.toFixed(3)}`;
    lines.push(`|${item.id}|${item.annotationStatus}|${fmt(item.baseline)}|${fmt(item.candidate)}|`);
  }
  lines.push('');
  return lines.join('\n');
}
