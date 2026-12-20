# Mandarin candidate-ranking annotation guide

## Purpose and scope

This guide is for a small, human-reviewed evaluation of candidate relevance for the Taiwan Mandarin (zh-TW) profile. It measures whether the candidate list fits the supplied input and context. It does not certify general Mandarin correctness, grammar coverage, or all user populations.

Only project-authored examples or externally sourced examples whose annotation-layer license AND underlying text rights have been verified may be used. Never paste real user typing history, personal messages, names, addresses, health details, or other personal data into the dataset.

## Roles and blinding

1. A coordinator creates one review packet per annotator with `npm run build:mandarin-review-packet -- <input.json> <annotator-id> <packet.json> <coordinator-map.json>`.
2. The packet builder removes all system ranking, baseline order, candidate order, gold order, relevance labels, split assignments and prior review fields. Candidate IDs are opaque hashes and stable across annotators; presentation order is deterministically shuffled per annotator. The separate mapping file reveals original candidate IDs and must remain coordinator-only.
3. Two annotators independently review the same cases. They must not see each other's labels or any system ranking.
4. A qualified Mandarin reviewer adjudicates disagreements and records a rationale. The adjudicator must not be one of the two annotators.
5. Keep both original annotation records. The final `relevance` map is the adjudicated label, not a replacement for the original records.

## Relevance rubric

Rate each candidate independently against the input and supplied context:

| Grade | Meaning |
|---:|---|
| 3 | Best fit: directly expresses the intended word/phrase in this context. |
| 2 | Plausible: valid in context, but less precise or less preferred. |
| 1 | Weak: related or possible in another context, but poorly supported here. |
| 0 | Not relevant: incompatible with the intended meaning or malformed for this case. |

Do not assume that one candidate must receive grade 3. If the context is insufficient or multiple readings are genuinely indistinguishable, mark `contextSufficient=false`, explain the ambiguity, and allow multiple candidates to receive grade 2 or 3 where justified.

Do not grade based on which candidate appears first. Candidate order is randomized and system ranks are hidden.

## Per-case procedure

- Read the input and context before inspecting candidates.
- Identify the intended meaning without guessing beyond the context.
- Rate every candidate from 0 to 3.
- Mark whether the context is sufficient to distinguish the intended meaning.
- Write a concise rationale for the top-rated candidate(s), and note ambiguity or missing context.
- Do not edit candidate text, invent missing candidates, or silently normalize spelling.

## Adjudication

- Compare the two independent rating maps only after both are submitted.
- Preserve both maps and their rationales in `annotations`.
- Resolve disagreements using the supplied context and documented language evidence; if unresolved, mark the case for exclusion rather than forcing a label.
- Record the adjudicated `relevance` map, a short rationale, adjudicator ID and review timestamp.
- The adjudicator cannot be either annotator.

## Dataset splits and leakage

Assign train/dev/test by source document or lexical/context group, never by random individual rows when related examples could cross splits. All examples sharing one `leakageGroup` must stay in one split. The held-out test split must not be used to tune ranking weights.

## Quality and reporting

- Keep draft and double-annotated cases out of headline metrics.
- Only adjudicated cases enter Top-1, MRR and NDCG@5.
- Report case counts and coverage by split/profile.
- Treat empty or small partitions as insufficient evidence.
- Report disagreements and excluded cases; do not hide them.
- Do not infer a linguistic performance claim from synthetic fixtures or software CI.

## Required case fields

The source evaluation record contains candidate IDs/text and the system orders for evaluation. The generated reviewer packet intentionally contains only the input, context, candidate IDs/text, annotator ID and blank rating fields. Never send the source evaluation JSON or coordinator mapping file to annotators. Keep the mapping file in coordinator-only storage and use it to map returned ratings back to source candidate IDs.
