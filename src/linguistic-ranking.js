const UPOS = new Set([
  'ADJ', 'ADP', 'ADV', 'AUX', 'CCONJ', 'DET', 'INTJ', 'NOUN', 'NUM',
  'PART', 'PRON', 'PROPN', 'PUNCT', 'SCONJ', 'SYM', 'VERB', 'X'
]);
const REVIEW_STATES = new Set(['synthetic', 'unreviewed', 'reviewed']);
const MAX_ABS_SCORE = 2;
const MAX_WEIGHT = 2;

function assertScoreMap(value, label, keyPattern) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
  for (const [key, score] of Object.entries(value)) {
    if (!keyPattern.test(key) || !Number.isFinite(score) || Math.abs(score) > MAX_ABS_SCORE) {
      throw new TypeError(`Invalid ${label} entry: ${key}`);
    }
  }
}

export function validateLinguisticRankingInput(input) {
  if (!input || typeof input !== 'object') throw new TypeError('linguistic ranking input must be an object');
  const { profile, context, annotations } = input;
  if (input.schemaVersion !== 1) throw new TypeError('schemaVersion must be 1');
  if (!profile || typeof profile.id !== 'string' || !profile.id.trim()
    || !Number.isInteger(profile.version) || profile.version < 1
    || typeof profile.language !== 'string' || !/^[a-z][a-z0-9-]*$/.test(profile.language)) {
    throw new TypeError('profile requires id, positive integer version and language');
  }
  if (profile.dialect != null && (typeof profile.dialect !== 'string' || !profile.dialect.trim())) {
    throw new TypeError('profile dialect must be a non-empty string when supplied');
  }
  const weights = profile.weights;
  if (!weights || typeof weights !== 'object'
    || !Number.isFinite(weights.syntax) || weights.syntax < 0 || weights.syntax > MAX_WEIGHT
    || !Number.isFinite(weights.semantic) || weights.semantic < 0 || weights.semantic > MAX_WEIGHT) {
    throw new TypeError('profile weights.syntax and weights.semantic must be between 0 and 2');
  }
  assertScoreMap(profile.syntaxTransitions, 'syntaxTransitions', /^[A-Z]+>[A-Z]+$/);
  for (const key of Object.keys(profile.syntaxTransitions)) {
    const [from, to] = key.split('>');
    if (!UPOS.has(from) || !UPOS.has(to)) throw new TypeError(`Unsupported UPOS transition: ${key}`);
  }
  assertScoreMap(profile.semanticCompatibility, 'semanticCompatibility', /^[A-Z0-9_-]+>[A-Z0-9_-]+$/);

  if (context != null) {
    if (typeof context !== 'object' || context.language !== profile.language) {
      throw new TypeError('context language must match profile language');
    }
    if ((context.dialect ?? null) !== (profile.dialect ?? null)) {
      throw new TypeError('context dialect must match profile dialect');
    }
    if (context.upos != null && !UPOS.has(context.upos)) throw new TypeError('context has unsupported UPOS');
    if (context.semanticTypes != null && (!Array.isArray(context.semanticTypes)
      || context.semanticTypes.some(type => typeof type !== 'string' || !/^[A-Z0-9_-]+$/.test(type)))) {
      throw new TypeError('context semanticTypes must be uppercase type labels');
    }
  }
  if (!annotations || typeof annotations !== 'object' || Array.isArray(annotations)) {
    throw new TypeError('annotations must be an object keyed by language|candidate text');
  }
  for (const [key, annotation] of Object.entries(annotations)) {
    if (!key.startsWith(profile.language + '|') || !annotation || typeof annotation !== 'object'
      || annotation.language !== profile.language) {
      throw new TypeError(`Invalid language-scoped annotation: ${key}`);
    }
    if ((annotation.dialect ?? null) !== (profile.dialect ?? null)) {
      throw new TypeError(`Annotation dialect must match profile dialect: ${key}`);
    }
    if (annotation.upos == null && annotation.semanticTypes == null) {
      throw new TypeError(`Annotation requires UPOS or semanticTypes: ${key}`);
    }
    if (annotation.upos != null && !UPOS.has(annotation.upos)) {
      throw new TypeError(`Unsupported UPOS in annotation: ${key}`);
    }
    if (annotation.semanticTypes != null && (!Array.isArray(annotation.semanticTypes)
      || annotation.semanticTypes.some(type => typeof type !== 'string' || !/^[A-Z0-9_-]+$/.test(type)))) {
      throw new TypeError(`Invalid semanticTypes in annotation: ${key}`);
    }
    const source = annotation.source;
    if (!source || typeof source.kind !== 'string' || !source.kind.trim()
      || typeof source.reference !== 'string' || !source.reference.trim()
      || !REVIEW_STATES.has(source.reviewStatus)) {
      throw new TypeError(`Annotation provenance is required: ${key}`);
    }
    if (source.reviewStatus === 'reviewed'
      && (typeof source.reviewedBy !== 'string' || !source.reviewedBy.trim()
        || typeof source.reviewedAt !== 'string' || !Number.isFinite(Date.parse(source.reviewedAt)))) {
      throw new TypeError(`Reviewed annotations require reviewer identity and review timestamp: ${key}`);
    }
  }
  return true;
}

export function rankCandidatesWithLinguistics(candidates, input) {
  validateLinguisticRankingInput(input);
  if (!Array.isArray(candidates)) throw new TypeError('candidates must be an array');
  const { profile, context, annotations } = input;
  const scored = candidates.map((candidate, index) => {
    if (!candidate || typeof candidate.text !== 'string' || !candidate.text
      || (candidate.langs != null && (!Array.isArray(candidate.langs)
        || candidate.langs.some(lang => typeof lang !== 'string')))) {
      throw new TypeError('each candidate requires text and an optional string-array langs field');
    }
    const annotationKey = `${profile.language}|${candidate.text}`;
    const supplied = candidate.langs?.includes(profile.language) ? annotations[annotationKey] : null;
    // Unreviewed annotations remain unknown; synthetic annotations are accepted only for test fixtures.
    const annotation = supplied && ['reviewed', 'synthetic'].includes(supplied.source.reviewStatus) ? supplied : null;
    let syntax = 0;
    let semantic = 0;
    if (context && annotation) {
      if (context.upos && annotation.upos) {
        syntax = profile.syntaxTransitions[`${context.upos}>${annotation.upos}`] ?? 0;
      }
      const contextTypes = context.semanticTypes || [];
      const candidateTypes = annotation.semanticTypes || [];
      const pairScores = [];
      for (const left of contextTypes) {
        for (const right of candidateTypes) {
          const value = profile.semanticCompatibility[`${left}>${right}`];
          if (value != null) pairScores.push(value);
        }
      }
      if (pairScores.length) semantic = pairScores.reduce((sum, value) => sum + value, 0) / pairScores.length;
    }
    const syntaxContribution = syntax * profile.weights.syntax;
    const semanticContribution = semantic * profile.weights.semantic;
    const total = syntaxContribution + semanticContribution;
    return [{
      ...candidate,
      linguistic: {
        profileId: profile.id,
        profileVersion: profile.version,
        syntax,
        semantic,
        syntaxContribution,
        semanticContribution,
        total,
        annotationStatus: annotation?.source?.reviewStatus ?? 'unknown'
      }
    }, index];
  });
  scored.sort((a, b) => b[0].linguistic.total - a[0].linguistic.total || a[1] - b[1]);
  return scored.map(([candidate]) => candidate);
}
