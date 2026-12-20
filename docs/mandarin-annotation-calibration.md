# Mandarin Annotator Calibration Protocol

## Purpose
Calibration aligns the two annotators' interpretation of the 0–3 relevance rubric before formal annotation. Calibration is training, not evaluation. Practice cases must never enter the reviewed gold set, held-out test set, or headline metrics.

## Materials
- Prepare 10–20 project-authored practice cases with varied ambiguity and candidate relevance.
- Keep practice cases in a separate calibration packet and identify the rubric version.
- Do not use real user input, personal data, or external text whose underlying text rights have not been verified.
- Hide system ranking, baseline order, candidate order and the other annotator's ratings.

## Procedure
1. The two annotators independently rate each candidate from 0 to 3 and record context sufficiency and rationale.
2. The coordinator locks both first-pass submissions before discussion.
3. A qualified Mandarin specialist facilitates review of disagreements and explains relevant lexical, semantic, orthographic or contextual distinctions.
4. Update the rubric only when a clarification is generalizable; record the version change.
5. Each annotator completes a short re-calibration set if the specialist identifies a material misunderstanding.
6. The specialist records a qualification decision and rationale for each annotator: qualified, retrain, or not-assessed.
7. If retraining is required, repeat calibration with a fresh practice set. Never silently edit original ratings.

## Qualification
Do not use an arbitrary universal percentage as an automatic pass threshold. The specialist should consider disagreement patterns, severe disagreements, rationale quality, context-sufficiency judgments and demonstrated understanding of the rubric. The decision and rationale are auditable human judgments.

## Separation and privacy
- Calibration packet IDs must be distinct from gold-set case IDs.
- Calibration labels and discussion notes remain outside the reviewed gold-set fixture.
- Do not send coordinator mappings or system rankings to annotators.
- Keep only pseudonymous annotator IDs in project records.

## Required calibration record
Record packet version, rubric version, annotator ID, completion date, specialist ID, decision, rationale, retraining requirement and the fresh packet version if retraining occurs.

## Limitations
Calibration improves procedural consistency; it does not prove that an annotator is linguistically correct. Formal double annotation and independent expert adjudication remain required.

## Agreement diagnostics

The automated report calculates exact agreement, within-one-point agreement, severe disagreement, quadratic weighted Cohen's kappa and Krippendorff's ordinal alpha over paired candidate ratings from double-annotated/adjudicated cases. Degenerate or insufficient samples are reported as undefined. These are descriptive consistency diagnostics only; they are not qualification cutoffs and do not establish correctness.
