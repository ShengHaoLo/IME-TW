# Mandarin candidate-ranking gold-set protocol

Status: Phase 0 protocol. No third-party corpus text is included in this branch.

## Purpose

Move the candidate-ranking evaluator beyond project-authored synthetic fixtures without confusing software-pipeline tests with evidence of Mandarin linguistic quality.

## Data classes

Every example must be assigned exactly one provenance class:

- `synthetic`: project-authored test fixture; useful for deterministic software tests only.
- `project-authored-reviewed`: a project-authored natural-language example reviewed by qualified annotators; not corpus-derived.
- `licensed-external`: sourced from a pinned external release with verified text rights and a recorded license/attribution.
- `external-local-only`: permitted for local evaluation but not redistribution; never commit sentence text.

Do not promote an example to a higher class by inference.

## Proposed record contract

Each case records:

- stable case ID and schema version;
- language, script/locale and profile ID;
- input spelling and optional preceding context;
- candidate IDs and candidate strings;
- graded relevance labels (0..3) and optional adjudicated gold order;
- rationale for relevance and disambiguation;
- provenance class, source URL, exact release/version, retrieval date and checksum where applicable;
- license identifier, attribution and separate status for annotation-layer and underlying-text rights;
- annotator IDs, review timestamps, review state and adjudication note;
- split assignment (train/dev/test) and a grouping key to prevent near-duplicate leakage.

No personal information or real user-typed text is permitted.

## Annotation protocol

1. Two independent annotators label candidate relevance without seeing each other's labels or the system ranking.
2. Disagreements are adjudicated by a qualified Mandarin language specialist.
3. Record rationale and preserve original annotations; never overwrite disagreement history.
4. Only adjudicated cases enter headline metrics. Pending/unreviewed cases appear only in coverage counts.
5. Split by source/document or lexical/context group, not randomly by row, to reduce leakage.

## Metrics and reporting

Reuse the evaluator from PR #77. Report Top-1, MRR and NDCG@k, with counts and coverage by split and profile. Keep each profile separate. Include baseline-vs-opt-in deltas and confidence intervals only when sample size and methodology justify them. Empty or underpowered partitions must be labelled insufficient, not scored as success.

## Rights gate

UD annotation licensing does not automatically grant rights to the underlying sentence text. The current UD Chinese-GSD access review in #69 / PR #70 remains a blocker until exact release metadata, archive checksum algorithm/value and underlying text rights are independently resolved. Do not download, commit, redistribute or train on external corpus text before approval.

## Acceptance checklist

- [x] JSON schema and validation tests implemented.
- [x] Provenance/license and annotator review fields required.
- [x] Synthetic and reviewed examples reported separately.
- [x] Unreviewed examples excluded from headline metrics.
- [x] Grouped held-out split and leakage tests implemented.
- [x] Deterministic reports and Node 20/22 CI pass.
- [ ] Language-specialist adjudication completed before any linguistic-performance claim.

This document is a protocol proposal, not a claim that a real gold set already exists.

## Implemented preflight

The branch now includes:
- `schemas/mandarin-goldset.schema.json` — versioned JSON Schema contract.
- `tools/validate-mandarin-goldset.mjs` — dependency-free validation for provenance, rights, candidate IDs/orders, relevance grades, independent annotators, adjudication metadata and split leakage.
- `tools/run-mandarin-goldset-evaluation.mjs` — evaluates adjudicated cases only and emits deterministic coverage/metric reports.
- `fixtures/evaluation/mandarin-goldset.json` — an intentionally empty, rights-safe template.
- `test/mandarin-goldset.test.js` — tests the review and rights gates.

The current report is `blocked-no-adjudicated-cases`. This is intentional: no examples have yet been submitted to a qualified reviewer, and no external corpus text has been imported. The pipeline is ready for a reviewed dataset, but linguistic evaluation is not yet available.


## Blinded human review package

The annotation guide, blank packet template and packet builder are now available. The builder emits a reviewer-safe packet with opaque candidate IDs and per-annotator shuffled presentation order, plus a separate coordinator-only mapping file. The evaluator schema preserves both independent rating maps and the adjudicated relevance map. Never distribute the source evaluation file or mapping file to annotators.

Command:
`npm run build:mandarin-review-packet -- <input.json> <annotator-id> <packet.json> <coordinator-map.json>`


Latest validation: PR workflow run [50625034616](https://github.com/ShengHaoLo/IME-TW/actions/runs/50625034616) and repository CI run [50625034624](https://github.com/ShengHaoLo/IME-TW/actions/runs/50625034624) passed. The report remains blocked because no human-reviewed cases have been supplied.
