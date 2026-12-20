import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validateMandarinGoldset(dataset) {
  const errors = [];
  if (!dataset || dataset.schemaVersion !== 1 || !isNonEmptyString(dataset.datasetId)
    || dataset.language !== 'cmn' || !isNonEmptyString(dataset.dialect)
    || !isNonEmptyString(dataset.profileId) || !Array.isArray(dataset.cases)) {
    return { errors: ['dataset requires schemaVersion 1, datasetId, cmn language, dialect, profileId and cases'], eligibleCases: [], coverage: null };
  }
  const p = dataset.provenance;
  const kinds = ['project-authored', 'licensed-external', 'external-local-only'];
  if (!p || !kinds.includes(p.kind) || !isNonEmptyString(p.attribution)
    || !['verified', 'pending', 'not-applicable'].includes(p.licenseStatus)
    || !['verified', 'pending', 'not-applicable'].includes(p.textRightsStatus)) {
    errors.push('provenance requires kind, attribution, licenseStatus and textRightsStatus');
  } else if (p.kind === 'project-authored') {
    if (p.licenseStatus !== 'not-applicable' || p.textRightsStatus !== 'not-applicable') {
      errors.push('project-authored provenance must mark license and text rights not-applicable');
    }
  } else {
    if (p.licenseStatus !== 'verified' || p.textRightsStatus !== 'verified') {
      errors.push('external data requires separately verified annotation license and underlying text rights');
    }
    if (!isNonEmptyString(p.sourceUrl) || !isNonEmptyString(p.release)
      || !isNonEmptyString(p.retrievedAt) || !/^[a-f0-9]{64}$/.test(p.checksumSha256 || '')) {
      errors.push('external data requires sourceUrl, exact release, retrievedAt and SHA-256 checksum');
    }
  }

  const ids = new Set();
  const leakageSplits = new Map();
  const eligibleCases = [];
  const counts = { total: dataset.cases.length, draft: 0, doubleAnnotated: 0, adjudicated: 0, excluded: 0 };
  const bySplit = Object.fromEntries(['train', 'dev', 'test'].map(split => [split, {
    total: 0, draft: 0, doubleAnnotated: 0, adjudicated: 0, excluded: 0
  }]));
  for (const item of dataset.cases) {
    if (!item || !isNonEmptyString(item.id) || ids.has(item.id)) {
      errors.push('every case requires a unique non-empty id');
      continue;
    }
    ids.add(item.id);
    const caseErrorStart = errors.length;
    if (!isNonEmptyString(item.input) || !Array.isArray(item.candidates) || item.candidates.length < 2
      || !Array.isArray(item.baselineOrder) || !Array.isArray(item.candidateOrder)
      || (item.annotationStatus === 'adjudicated' && !Array.isArray(item.goldOrder))
      || !Array.isArray(item.annotations)
      || !item.review || typeof item.review !== 'object' || Array.isArray(item.review)
      || !['train', 'dev', 'test'].includes(item.split) || !isNonEmptyString(item.leakageGroup)
      || !['draft', 'double-annotated', 'adjudicated'].includes(item.annotationStatus)) {
      errors.push('case ' + item.id + ' has missing input, candidates, rankings, split, leakageGroup or annotationStatus');
      continue;
    }
    const candidateIds = item.candidates.map(c => c?.id);
    const candidateTexts = item.candidates.map(c => c?.text);
    if (candidateIds.some(id => !isNonEmptyString(id)) || new Set(candidateIds).size !== candidateIds.length
      || candidateTexts.some(text => !isNonEmptyString(text)) || new Set(candidateTexts).size !== candidateTexts.length) {
      errors.push('case ' + item.id + ' has invalid or duplicate candidate IDs/text');
      continue;
    }
    bySplit[item.split].total++;
    const splitCounts = bySplit[item.split];
    const candidateIdSet = new Set(candidateIds);
    const ordersToCheck = [item.baselineOrder, item.candidateOrder];
    if (item.annotationStatus === 'adjudicated') ordersToCheck.push(item.goldOrder);
    else if (Array.isArray(item.goldOrder) && item.goldOrder.length) ordersToCheck.push(item.goldOrder);
    for (const order of ordersToCheck) {
      if (new Set(order).size !== order.length || order.some(id => !candidateIdSet.has(id)) || order.length !== candidateIds.length) {
        errors.push('case ' + item.id + ' ranking contains duplicate or unknown candidate IDs');
      }
    }
    if (item.annotationStatus === 'adjudicated'
      && (!item.relevance || typeof item.relevance !== 'object' || Array.isArray(item.relevance)
        || Object.keys(item.relevance).length !== candidateIds.length
        || Object.entries(item.relevance).some(([id, grade]) => !candidateIdSet.has(id) || !Number.isInteger(grade) || grade < 0 || grade > 3))) {
      errors.push('case ' + item.id + ' relevance must map candidate IDs to integer grades 0..3');
    }
    if (item.annotationStatus !== 'adjudicated' && item.relevance && Object.keys(item.relevance).length) {
      errors.push('non-adjudicated case must not contain adjudicated relevance labels: ' + item.id);
    }
    const previousSplit = leakageSplits.get(item.leakageGroup);
    if (previousSplit && previousSplit !== item.split) errors.push('leakage group crosses dataset splits: ' + item.leakageGroup);
    leakageSplits.set(item.leakageGroup, item.split);

    const review = item.review || {};
    const annotationIds = item.annotations.map(a => a?.annotatorId);
    if (annotationIds.some(id => !isNonEmptyString(id)) || new Set(annotationIds).size !== annotationIds.length) {
      errors.push('case ' + item.id + ' annotations require unique non-empty annotator IDs');
    }
    for (const annotation of item.annotations) {
      if (!annotation || !isNonEmptyString(annotation.completedAt) || typeof annotation.contextSufficient !== 'boolean'
        || !isNonEmptyString(annotation.rationale) || !annotation.ratings || typeof annotation.ratings !== 'object'
        || Array.isArray(annotation.ratings) || Object.keys(annotation.ratings).length !== candidateIds.length
        || Object.entries(annotation.ratings).some(([id, grade]) => !candidateIdSet.has(id) || !Number.isInteger(grade) || grade < 0 || grade > 3)) {
        errors.push('case ' + item.id + ' has incomplete or invalid independent annotation from ' + (annotation?.annotatorId || 'unknown'));
      }
    }
    if (item.annotationStatus === 'draft') {
      counts.draft++;
      splitCounts.draft++;
      if (annotationIds.length || (Array.isArray(item.goldOrder) && item.goldOrder.length)
        || item.relevance && Object.keys(item.relevance).length) {
        errors.push('draft case ' + item.id + ' must not contain annotations, gold order or relevance labels');
      }
    }
    if (item.annotationStatus === 'double-annotated') {
      counts.doubleAnnotated++;
      splitCounts.doubleAnnotated++;
      if (!Array.isArray(review.annotators) || review.annotators.length < 2 || new Set(review.annotators).size !== review.annotators.length
        || annotationIds.length !== 2 || review.annotators.some(id => !annotationIds.includes(id))) {
        errors.push('double-annotated case ' + item.id + ' requires two distinct annotators');
      }
    }
    if (item.annotationStatus === 'adjudicated') {
      counts.adjudicated++;
      splitCounts.adjudicated++;
      if (!Array.isArray(review.annotators) || review.annotators.length !== 2
        || new Set(review.annotators).size !== review.annotators.length
        || annotationIds.length !== 2 || review.annotators.some(id => !annotationIds.includes(id))
        || !isNonEmptyString(review.adjudicator) || review.annotators.includes(review.adjudicator)
        || !isNonEmptyString(review.reviewedAt) || !isNonEmptyString(item.rationale)) {
        errors.push('adjudicated case ' + item.id + ' requires two distinct annotators, adjudicator, reviewedAt and rationale');
      } else if (errors.length === caseErrorStart) {
        eligibleCases.push({
          id: item.id,
          language: dataset.language,
          dialect: dataset.dialect,
          profileId: dataset.profileId,
          annotationStatus: 'adjudicated',
          baselineOrder: item.baselineOrder.map(id => item.candidates.find(c => c.id === id).text),
          candidateOrder: item.candidateOrder.map(id => item.candidates.find(c => c.id === id).text),
          relevance: Object.fromEntries(Object.entries(item.relevance).map(([id, grade]) => [item.candidates.find(c => c.id === id).text, grade]))
        });
      }
    } else {
      counts.excluded++;
      splitCounts.excluded++;
      if (item.baselineOrder.join('\u0000') !== item.candidateOrder.join('\u0000')) {
        errors.push('non-adjudicated case must preserve baseline order: ' + item.id);
      }
    }
  }
  return { errors, eligibleCases, coverage: { ...counts, bySplit } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2] || 'fixtures/evaluation/mandarin-goldset.json';
  const dataset = JSON.parse(readFileSync(file, 'utf8'));
  const result = validateMandarinGoldset(dataset);
  console.log(JSON.stringify({ datasetId: dataset.datasetId, ...result, metricsStatus: result.eligibleCases.length ? 'ready-for-evaluation' : 'blocked-no-adjudicated-cases' }, null, 2));
  if (result.errors.length) process.exit(1);
}
