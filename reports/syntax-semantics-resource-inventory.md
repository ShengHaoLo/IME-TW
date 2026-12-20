# IME-TW Syntax and Semantics Resource Inventory

**Snapshot audited:** `integration/option-a-live-to-main` at base commit `92b815818464ae3874ef8adbf93bff3f4a5410a7` (2026-12-20).  
**Scope:** repository data, dictionary build pipeline, runtime candidate engine and existing tests.  
**Status:** inventory and recommendation only; no corpus imported and no runtime behavior changed.

## Executive findings

1. The repository contains substantial **lexical and pronunciation lookup data**, but the inspected dictionary files do not contain explicit POS, morphological feature, syntactic dependency, semantic-role, or sense-ID annotations.
2. The runtime already has a lightweight context layer: unigram-based segmentation, dictionary-compound continuation, and optional local bigram/trigram personalization. It does **not** currently parse sentence syntax or resolve lexical senses.
3. Mandarin is the only immediately practical syntax benchmark because an official Traditional-Chinese UD treebank exists. It is suitable for an engineering baseline, not as a proxy for Taiwanese Hokkien, Hakka, or Indigenous-language grammar.
4. For semantics, Taiwan Chinese Wordnet / Chinese Open Wordnet are promising discovery leads. Their exact current release, license and redistribution conditions must be checked before any import.
5. No external corpus should be added to the keyboard bundle in this phase.

## 1. Existing repository data inventory

All files below were read from the audited integration snapshot. Counts are physical non-empty data rows; repeated headwords can represent multiple pronunciations/readings and must not be treated as duplicate records to delete.

| Dataset | Rows | Distinct headwords | Stored columns | What is present |
|---|---:|---:|---:|---|
| Mandarin `data/cmn.tsv` | 156,615 | 153,955 | 3 | Hanzi, Bopomofo reading, Latin lookup key |
| Taiwanese Hokkien `data/nan.tsv` | 16,693 | 14,169 | 3 | Hanzi, Tâi-lô reading, lookup key |
| Hakka `data/hak.tsv` | 14,974 | 14,259 | 3 | Hanzi, displayed reading, lookup keys |
| English `data/eng.tsv` | 20,000 | 20,000 | 1 | Word form only |
| Indigenous `data/ind/*.tsv` (16 files) | 31,152 | 31,152 | 2 | Orthographic word form, Chinese gloss |
| **Total** | **239,434** | — | — | Lexical lookup data, not sentence-annotated corpora |

The 16 Indigenous files individually contain:

| Code | Rows | Code | Rows |
|---|---:|---|---:|
| ami | 2,925 | bnn | 2,999 |
| ckv | 927 | dru | 5,215 |
| pwn | 2,181 | pyu | 2,675 |
| ssf | 919 | sxr | 1,006 |
| szy | 890 | tao | 924 |
| tay | 4,619 | trk | 976 |
| trv | 2,311 | tsu | 939 |
| xnb | 948 | xsy | 698 |

### Annotation coverage

- Explicit POS labels: **none found** in the inspected TSV schemas.
- Morphological features (person, number, tense, aspect, case, voice, etc.): **none found** as structured annotations.
- Sentence-level syntax / dependency relations: **none found**.
- Semantic roles, synset IDs, sense IDs, hypernym/hyponym relations: **none found**.
- Glosses: available in the Indigenous two-column files only. These are plain Chinese gloss strings, not sense-disambiguated semantic annotations.
- MOE Hokkien/Hakka/Mandarin TSV build pipeline intentionally drops definitions and examples; the resulting rows retain headword, reading and lookup keys.
- English word list contains only the word form.

These are observations about the current generated files, not claims that the upstream dictionaries or corpora lack richer information. The raw upstream datasets should be separately audited before deciding whether metadata can be safely recovered.

## 2. Existing runtime language/context capabilities

Inspected:
- `src/engine.js`
- `src/dictdata.js`
- `src/tps.js`
- `test/context-lm.test.js`
- `tools/build-dict.mjs`
- `tools/build-formosan.mjs`
- `tools/build-english.mjs`
- `tools/build-freq.mjs`
- `data/NOTICE.md`

Already implemented:
- Exact and prefix dictionary lookup.
- Tone-aware ranking for selected input paths.
- Unigram-frequency dynamic-programming segmentation for concatenated input.
- Dictionary-compound continuation prediction.
- Optional local bigram/trigram personalization in candidate re-ranking.
- User language priority and per-language candidate grouping.

Not implemented:
- Token-level POS tagging.
- Morphological analysis.
- Dependency or constituent parsing.
- Semantic sense disambiguation or semantic-role labeling.
- Corpus-backed collocation or semantic compatibility scoring.

The existing context tests verify compound continuation, personal bigram ranking, trigram ranking and a latency bound. They do not test grammatical analysis or semantic disambiguation.

### Frequency caveat

`data/freq.tsv` is derived from jieba's Mandarin frequency dictionary and is joined against headwords in the Mandarin, Hokkien and Hakka dictionaries. The current engine applies available counts to those three dictionaries. The project notice explains that Hokkien and Hakka words absent from that Mandarin-derived frequency source receive a small default. This frequency table should therefore be treated as a Mandarin-derived ranking prior, not as balanced evidence of Hokkien/Hakka usage. New language-specific corpus statistics should be isolated by language/variety.

## 3. External syntax resources

### Recommended engineering benchmark: UD Chinese-GSD

Official resource page: https://universaldependencies.org/treebanks/zh_gsd/

- Traditional Chinese treebank.
- 4,997 sentences and 123,289 tokens on the current resource page.
- POS and dependency relations are manually annotated in a non-UD scheme and automatically converted to UD.
- Lemmas and morphological features are program-assigned with some manual corrections, not fully manually verified.
- Listed license: CC BY-SA 4.0.
- Useful for schema validation, parser evaluation and candidate-ranking experiments over Traditional Chinese.
- Limitations: wiki genre, conversion history and annotation quality mean it is not a universal grammar oracle or representative of Taiwanese spoken Mandarin.

**Recommendation:** use UD Chinese-GSD first as an offline evaluation/engineering benchmark after pinning the exact UD release and reviewing the full dataset license and attribution. Do not bundle the full treebank in the keyboard runtime by default.

### Secondary controlled grammar resource: UD Chinese-Beginner

Official resource page: https://universaldependencies.org/treebanks/zh_beginner/

- Manually annotated learner-oriented Chinese grammar examples.
- Approximately 2,295 manually annotated sentences / 20K tokens reported on the page's historical progress note; the resource page describes a larger target corpus and warns that annotation/data split is incomplete.
- Listed license: CC BY-NC-SA 3.0.
- The corpus is Simplified Chinese and learner-oriented.

**Recommendation:** consider only as a supplementary grammar-fixture source after release/version and license review. It is not a substitute for Taiwan Traditional Chinese usage or native-speaker input data.

### Taiwan languages

The current UD 2.19 language/treebank index lists multiple Chinese treebanks, but the Chinese treebank inventory surfaced in this audit does not provide a dedicated Taiwanese Hokkien, Hakka, or Taiwan Indigenous-language treebank. Do not transfer Mandarin dependency rules to these languages. A language-specific corpus and native-speaker annotation effort will be needed.

UD's own framework explicitly allows language-specific extensions and distinguishes morphology from syntax:
- https://universaldependencies.org/introduction.html
- https://universaldependencies.org/contributing/validation.html
- https://universaldependencies.org/contributing/validation-rules.html

The UD validator is useful for checking CoNLL-U structure and documented annotation constraints. A structurally valid treebank is not thereby linguistically complete or error-free.

## 4. External semantic resources

### Taiwan Chinese Wordnet (CWN)

Project page: https://lope.linguistics.ntu.edu.tw/projects/chinese-wordnet/

CWN is a Taiwan research resource for Chinese lexical senses and semantic relations. Its structure includes synsets, glosses and, in most cases, example sentences. This is a better conceptual fit for sense-aware candidate ranking than treating dictionary gloss strings as if each word had only one meaning.

### Chinese Open Wordnet (COW)

Project page: https://bond-lab.github.io/cow/  
Repository: https://github.com/bond-lab/cow

The project page reports 46,189 synsets, 105,175 senses and 82,660 unique words. It includes hypernym and meronym relations and Chinese lexical units. The repository describes curated material alongside automatically linked resources, so provenance and review status must be retained per entry.

### Open Multilingual Wordnet (OMW)

Project page: https://omwn.org/

OMW aggregates wordnets in multiple languages. Its overview currently reports 60 wordnets for 49 languages; older OMW 1.x collections list Chinese resources including Chinese Open Wordnet and Chinese Wordnet (Taiwan). Do not treat the OMW umbrella license as a substitute for the license of each constituent wordnet.

**License gate:** CWN/COW/OMW are discovery candidates only. Before importing any dataset, verify the exact downloadable release, repository license files, source attribution, derivative/redistribution obligations, and whether the selected files are the curated or automatically linked subset. Record these details in provenance metadata.

## 5. Recommended pilot and decision

### Recommended order

1. **Mandarin syntax engineering pilot using UD Chinese-GSD.** Best immediate availability, Traditional Chinese script, known annotation format and a documented license. Start with offline fixtures and evaluation; do not deploy a parser or alter ranking yet.
2. **Mandarin lexical semantics discovery using Taiwan CWN and COW.** Compare coverage against IME-TW headwords and verify licenses before any integration.
3. **Taiwanese Hokkien and Hakka corpus discovery.** Investigate MOE source data and research corpora for recoverable POS, definitions, example sentences, dialect labels and licensing. Do not assume current TSV rows retain these.
4. **Indigenous-language community-led pilot.** The current 16 word lists have Chinese glosses but no sentence annotations. Choose a language only after identifying a suitable licensed corpus and securing qualified language review. No Mandarin-derived syntax transfer.

### Phase 1 acceptance criteria

- Pin source corpus release, URL, version, license and checksum.
- Convert a small reviewed sample to the shared annotation schema; preserve source tokenization and original forms.
- Validate CoNLL-U structure with the official UD validator.
- Keep gold annotations separate from machine-generated parser output.
- Build positive, ambiguous, dialect/word-order and counterexample fixtures.
- Establish per-language baseline metrics before candidate re-ranking.
- Keep syntax/semantic scores non-blocking and explainable; never auto-correct or remove a selectable candidate.
- No network calls at input time, no typed-content telemetry, no production deployment.

## 6. Audit limitations

- This is a repository snapshot audit, not a complete review of all upstream source archives.
- TSV row counts describe current generated files, not the number of unique lemmas, senses, dialects or sentences in the original sources.
- Repeated headwords in Mandarin/Hokkien/Hakka are preserved because multiple readings/entries may be legitimate.
- No automatic POS inference from Chinese gloss wording was attempted; such guesses would not be trustworthy annotations.
- No third-party corpus has been downloaded, transformed, or copied into IME-TW as part of this inventory.
