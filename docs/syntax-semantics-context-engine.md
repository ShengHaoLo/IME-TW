# Syntax, Semantics and Context-Aware Input — Design Proposal

**Status:** Phase 0 design only  
**Related:** #66 (this workstream), #64 (orthography/data validation), #45 (future neural language-model evaluation)

## 1. Goals and non-goals

Build an offline, language-aware layer that can use grammatical and semantic context to improve candidate ordering. It must support heterogeneous linguistic systems rather than assume one universal grammar.

This phase does **not** change the runtime keyboard, dictionary data, candidate behavior, network permissions, deployment, `main` or `gh-pages`. It defines interfaces and acceptance tests before implementation.

Non-goals:
- Certifying a sentence as universally grammatical or semantically true.
- Treating a missing annotation or low-frequency construction as an error.
- Automatically rewriting, suppressing or deleting a user's intended input.
- Importing third-party corpora before checking their exact license, dialect coverage and provenance.
- Requiring a cloud service or LLM for normal input.

## 2. Layered model

Keep four annotation layers distinct:

| Layer | Examples | Primary use |
|---|---|---|
| Lexical | lemma, pronunciation, part of speech, sense ID | Candidate lookup and lexical ambiguity |
| Morphological | person, number, tense, aspect, mood, case, voice, clitics | Inflection and agreement candidates |
| Syntactic | dependency relation, head, clause role, constituent features | Local grammatical compatibility |
| Semantic | sense, semantic type, semantic role, synonym/hypernym relation, collocation | Contextual ranking and disambiguation |

A token may have multiple valid analyses. Store alternatives rather than forcing a single parse.

## 3. Proposed annotation record

The following is an illustrative JSON shape, not a claim that current dictionary rows already contain these fields:

```json
{
  "id": "example:lexeme:001",
  "form": "example-form",
  "lemma": "example-lemma",
  "language": "und",
  "variety": null,
  "pos": "NOUN",
  "features": {},
  "senses": [],
  "relations": [],
  "provenance": {
    "source": "source-id",
    "version": "edition-or-commit",
    "license": "license-expression"
  },
  "confidence": 0.0,
  "review_status": "unreviewed"
}
```

Required design rules:
- Use stable language identifiers (BCP 47 where applicable) and explicit variety/dialect identifiers when known.
- Preserve original spelling and source identifiers; normalized lookup keys are derived data.
- Represent unknown values as unknown/null, not as negative evidence.
- Separate source annotation from machine-generated analysis.
- Record annotator/reviewer and evidence for community-reviewed material.
- Keep license and attribution metadata attached to the source dataset, not inferred from the language name.

## 4. Language profiles and capability levels

Profiles should be independently versioned per language/variety and declare which capabilities are actually supported:

- `lexical`: reviewed lexical/POS metadata exists.
- `morphology`: documented inflection features and realization rules exist.
- `syntax`: reviewed constructions or treebank evidence exists.
- `semantics`: reviewed sense/role/ontology or collocation evidence exists.
- `ranking`: enough held-out evaluation data exists to enable runtime use.

A capability may be `unsupported`, `experimental`, or `reviewed`. No profile inherits another language's rules by default. Code-switching and mixed-script input must be represented as mixed/unknown context rather than forced into one profile.

## 5. Analysis and candidate-ranking contract

The engine should expose a small deterministic interface, independent of the UI:

```ts
type Analysis = {
  language: string;
  alternatives: Array<{
    tokenization: Token[];
    morphology?: MorphAnalysis[];
    syntax?: SyntaxAnalysis[];
    semantics?: SemanticAnalysis[];
    confidence: number;
    provenance: EvidenceRef[];
  }>;
};

type CandidateScore = {
  candidateId: string;
  inputMatch: number;
  lexicalPrior: number;
  syntaxCompatibility?: number;
  semanticCompatibility?: number;
  userPreference?: number;
  explanation: string[];
};
```

Ranking should be staged:
1. Generate candidates from the existing input-code and dictionary engine.
2. Preserve exact/input-compatible candidates; do not let a language model invent a candidate unsupported by the input.
3. Apply language-specific syntax and semantic evidence only when the active profile supports it.
4. Combine calibrated signals and return an explainable ordering.
5. Keep every candidate selectable; context affects order, not user agency.

Do not commit to universal fixed weights. Calibrate per profile against held-out data. If syntax/semantic confidence is absent or low, fall back toward the current baseline ordering. A hard grammatical filter is out of scope.

## 6. Validation strategy

**Schema validation (blocking):**
- Required identifiers, allowed enum values, valid references and provenance shape.
- Language/variety/profile compatibility.
- Reproducible serialization and stable IDs.

**Linguistic diagnostics (non-blocking):**
- Conflicting annotations, unattested feature combinations, duplicate senses, unusual relation cycles, inconsistent tokenization.
- Low-frequency or unknown constructions are warnings/review items, never automatic errors.

**Runtime evaluation:**
- Top-1 and top-5 candidate accuracy.
- Mean reciprocal rank (MRR).
- Exact input-match preservation and user override success.
- Latency, memory and bundle-size budgets on target mobile hardware.
- Per-language and per-variety results; do not hide poor coverage in aggregate scores.

Use held-out, licensed, reviewed examples. Include grammatical alternatives, ambiguity, code-switching, dialect/word-order variation, out-of-domain input and adversarial counterexamples. Compare every experimental ranker against the current baseline.

## 7. Data sources and licensing gate

Potential references, not blanket data-import permissions:
- Universal Dependencies: https://universaldependencies.org/
- UniMorph: https://unimorph.github.io/
- Open Multilingual Wordnet: https://omwn.org/

Before using any treebank, lexicon or ontology, record the exact dataset/release, language and variety coverage, annotation scheme, license, attribution requirements, redistribution constraints and transformations. A project-level license does not automatically cover every included corpus.

## 8. Proposed implementation sequence

1. Review this design and align the annotation schema with #64's provenance and orthography metadata.
2. Inventory which existing IME-TW language datasets can legally and reliably support POS/morphology/syntax/semantics.
3. Select one pilot language based on reviewed data availability, not convenience alone.
4. Create hand-reviewed positive/negative fixtures and schema tests.
5. Implement a non-blocking offline analyzer and diagnostic report.
6. Evaluate candidate re-ranking behind a feature flag; retain baseline fallback.
7. Expand to other languages only with language-specific evidence and review.

## 9. Safety and release boundaries

- No network access at input time.
- No collection or upload of typed content.
- No silent auto-correction.
- No production deploy, APK release, `main` or `gh-pages` changes in this workstream.
- This document is a design proposal, not evidence that syntax/semantic analysis is implemented.
