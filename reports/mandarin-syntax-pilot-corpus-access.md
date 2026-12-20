# Mandarin Syntax Pilot and Taiwan-Language Corpus Access Review

**Audit date:** 2026-12-20  
**Project snapshot:** IME-TW integration branch `integration/option-a-live-to-main`  
**Related:** #64 (orthography/data validation), #66 (syntax/semantics architecture), #67 (resource inventory), #69 (this access and pilot workstream)

## Executive decision

Proceed with a **project-authored CoNLL-U validation harness and synthetic Mandarin fixtures** first. Do not copy third-party sentence text or full treebanks into IME-TW yet.

For Taiwan-language research, the most useful near-term discovery is the National Academy for Educational Research (NAER) Taiwanese Hokkien corpus portal. It already exposes grammar-point descriptions/examples, textbook word classes, collocations and corpus search, and it has a formal application path for downloadable material. The Hakka corpus is also a significant lead: MODA announced approximately 20 million Hakka tokens in the Taiwan Sovereign AI Training Corpus in July 2026, but access is application-gated and its general use terms limit downloaded material to AI model training and learning.

## 1. Mandarin syntax resources

### 1.1 UD Chinese-GSD — engineering benchmark candidate

Official pages:
- Treebank: https://universaldependencies.org/treebanks/zh_gsd/
- UD release index: https://universaldependencies.org/download.html
- Repository: https://github.com/UniversalDependencies/UD_Chinese-GSD

Verified metadata:
- Traditional Chinese Universal Dependencies treebank; wiki genre.
- 4,997 sentences and 123,289 tokens.
- The current UD release index lists **UD 2.19**, released 2026-11-15.
- The treebank page lists CC BY-SA 4.0.
- Split in the checked repository metadata: 3,997 train / 500 dev / 500 test.
- POS and dependency relations were manually annotated in a non-UD scheme and automatically converted to UD. Lemmas and morphological features were assigned by a program with some manual corrections, not fully manually verified.

**Important rights distinction:** the repository README states that the CC BY-SA 4.0 license applies to the UD annotations, not the underlying text, of which Google claims no ownership or copyright. The CoNLL-U files contain the sentence forms themselves. Therefore, the treebank's annotation license alone is not enough to establish rights to redistribute or bundle the raw sentence text.

**Version pinning caveat:** the public release index identifies UD 2.19, but the inspected repository's README changelog only records changes through v2.17. Do not assume the repository default branch is byte-identical to the UD 2.19 release archive. Before benchmarking, obtain the exact 2.19 archive, record the treebank snapshot/commit and SHA-256 checksums, and review the complete release metadata. No external corpus file has been downloaded or committed in this workstream.

Release pinning evidence (2026-12-20): the official download index identifies UD 2.19 as released 2026-11-15 at persistent handle `http://hdl.handle.net/11234/1-6316`. The Chinese-GSD repository's latest inspected commit is `d01c0c04c7de341c85212f30c184d9b16a516ccc` (2026-11-10), which is a pre-release snapshot, not proof of byte identity with the 2.19 archive. Record this commit only as a traceable repository snapshot; do not label it the exact 2.19 release until the LINDAT archive's Chinese-GSD files are compared and checksummed.

Decision: use UD Chinese-GSD to inform schema and validator design. Keep source text external/local-only until source-text rights and exact release provenance are confirmed. It is a wiki-genre Traditional Chinese benchmark, not a representative model of all Taiwan Mandarin conversation.

### 1.2 Sinica Treebank 3.0 — high-value but access-gated

Official access page: https://aclclp.org.tw/use_stb.php

The Association for Computational Linguistics and Chinese Language Processing describes:
- 61,087 syntactic tree structures and 361,834 words.
- Segmented and parsed structures with POS and argument labels.
- 1,000 structures available freely on the website.
- Licensed access requires an application, institutional proof, a research-only/non-commercial undertaking and an agreement. The published fee is US$200 for individuals, with separate institutional tiers.

Decision: potentially valuable Taiwan-oriented Traditional Chinese syntax resource, but not a freely reusable dataset. Do not download or incorporate it without meeting the current application requirements and obtaining explicit permission. Its research-only/non-commercial conditions may be incompatible with later commercial deployment.

### 1.3 UD Chinese-Beginner — supplementary only

Official page: https://universaldependencies.org/treebanks/zh_beginner/

- Learner-oriented Chinese grammar examples, originally collected from Chinese Grammar Wiki.
- CC BY-NC-SA 3.0.
- Manually annotated in native UD style, but the page reports that annotation is incomplete and the current data split is not representative/stable.
- The material is not a Taiwan-specific native conversational corpus.

Decision: optional supplementary grammar fixtures only after license and attribution review; not the primary IME-TW runtime corpus and not a substitute for Taiwan usage.

## 2. Taiwanese Hokkien resources

### 2.1 NAER Taiwanese Hokkien Corpus Application and Retrieval System

Official portal: https://tggl.naer.edu.tw/  
System instructions: https://tggl.naer.edu.tw/instructions  
Corpus search: https://tggl.naer.edu.tw/corpora  
Grammar-point search: https://tggl.naer.edu.tw/grammars  
Textbook vocabulary: https://tggl.naer.edu.tw/textbooks

The National Academy for Educational Research system documents:
- Corpus search with example contexts, collocations and semantically related words.
- Textbook vocabulary search with word classes and usage examples.
- Grammar-point search with explanations and attested examples.
- More than 56,000 searchable Taiwanese Hokkien corpus entries reported by MOE.
- An application process for downloading corpus material; the applicant submits the form, confirms terms, returns a signed application, and receives a download link after approval.

The underlying materials have different sources and permissions. The system instructions identify TATMOE speech-corpus material, textbook examples licensed from publishers, dictionary examples, separately licensed dictionaries and historical texts. Public search visibility does not mean all source texts/audio may be bulk copied or redistributed.

The MOE announcement also described an earlier speech-corpus project with over 26,000 utterances and 208 hours of recordings. A later corpus expansion project was scheduled through October 2026; the current downloadable release and its exact contents should be confirmed through the portal rather than inferred from the earlier announcement.

Decision: this is the strongest Taiwan-specific Hokkien source lead for POS, collocations, grammar constructions and context examples. Start with public grammar-point and textbook metadata for research. Apply for downloadable corpus only after reviewing the current application terms and project use case. Do not scrape or bulk-copy searchable examples.

### 2.2 MOE Taiwanese Hokkien Dictionary

Editorial policy: https://sutian.moe.edu.tw/und-hani/piantsip/piantsip-thele/

The dictionary editorial policy states that entries (except affixes) receive part-of-speech labels, and that a polyfunctional entry is labeled according to its common use while examples should fit the labeled POS. This is useful for lexical POS metadata and cross-checking Hokkien lexical entries.

Decision: use as a source for dictionary-level POS verification subject to its published terms. It is not a substitute for sentence-level syntax annotation.

## 3. Hakka corpus resources

### 3.1 Taiwan Sovereign AI Training Corpus — Hakka collection

Official MODA announcement: https://moda.gov.tw/en/press/press-releases/20230  
Portal: https://taic.moda.gov.tw/

MODA announced on 2026-07-24 that approximately 20 million Hakka tokens, supplied in collaboration with the Hakka Affairs Council, had been added. The materials include Hakka resources, publications, historical/cultural materials and research reports. AI development teams, academic institutions and other eligible applicants may apply through the portal.

The application rules require a defined AI development/research purpose and supporting project documents. The corpus terms state that downloaded materials may be used only for AI model training and learning, and users must comply with the individual dataset's license and platform terms. The corpus license also has restrictions on onward licensing/transfer. Therefore, approval to use a corpus for model training does **not** automatically grant permission to turn it into a distributable dictionary, searchable lexical database, runtime lookup table or general-purpose example corpus.

Decision: promising for a future Hakka language-model training/evaluation workstream if the specific Hakka dataset license permits the intended model training. Not currently approved for direct IME-TW dictionary import or runtime retrieval. Request the dataset-level terms and annotation schema before any use.

## 4. Source readiness matrix

| Resource | Useful evidence | Access status | IME-TW decision |
|---|---|---|---|
| UD Chinese-GSD | Traditional Chinese POS, morphology and dependencies | Public release; text-rights caveat and release pin needed | Schema/validator benchmark; keep corpus text external for now |
| Sinica Treebank 3.0 | Taiwan-oriented parsed sentences, POS and argument labels | Application, institutional proof, research-only/non-commercial terms and fee | Defer pending permission and compatibility review |
| NAER Hokkien corpus | Hokkien POS, collocations, grammar points, usage examples | Searchable portal; bulk corpus requires application; source-specific terms | Best Hokkien research lead; no scraping |
| MOE Hokkien Dictionary | Entry-level POS and senses/definitions | Public lookup; dictionary terms apply | POS cross-check, not a sentence treebank |
| Taiwan Sovereign AI Hakka corpus | Approx. 20M Hakka tokens | Application and AI-training-only terms; dataset-specific license applies | Training-only candidate after approval; no direct lexicon import |
| UD Chinese-Beginner | Manually annotated learner grammar examples | Public, CC BY-NC-SA 3.0; incomplete learner corpus | Optional supplementary fixtures only |

## 5. Recommended implementation sequence

### Phase A — safe local engineering (start here)
1. Implement a small CoNLL-U reader/structural validator.
2. Use project-authored synthetic Mandarin fixtures only.
3. Validate ten-column rows, token IDs, sentence boundaries, head references, root count, cycles and dependency-tree integrity.
4. Keep structural validation separate from linguistic correctness.
5. Do not bundle an external parser/model or change candidate ranking.

### Phase B — exact UD release verification
1. Obtain the UD 2.19 release archive and identify the exact Chinese-GSD snapshot.
2. Record archive URL, release identifier, repository commit (if available), file SHA-256, license files and README caveats.
3. Establish whether underlying text may be used for local evaluation and whether any redistribution is allowed.
4. If rights remain unclear, use only synthetic fixtures and public metadata.

### Phase C — Taiwanese Hokkien research
1. Build a source map of the NAER portal's POS, grammar-point, collocation and corpus-search fields.
2. Keep public search results as references only; do not bulk scrape.
3. Review the current application and dataset-specific licenses before requesting downloads.
4. If approved, preserve source, variety, annotation scheme, source version and license per record.

### Phase D — Hakka research
1. Identify the exact Hakka dataset(s) in the Sovereign AI portal.
2. Obtain dataset-specific terms, variety coverage, text/audio format and annotation schema.
3. Confirm that the approved AI-training-only purpose is compatible with the proposed model-training task.
4. Do not use those data as a distributable dictionary or direct runtime lookup resource unless a separate explicit license permits it.

## 6. Governance and boundaries

- No corpus application has been submitted; applications require user/project information and acceptance of legal terms.
- No external corpus text or audio has been downloaded, copied or committed.
- No dictionary, runtime engine, keyboard behavior or candidate ranking has been changed.
- No network calls are permitted at input time.
- Any later corpus acquisition requires source-specific license review, attribution, variety metadata and a documented intended use.
- Language specialists/native speakers must review linguistic fixtures; automated structural validation is not proof of grammatical correctness.
- No changes to `main` or `gh-pages`, no production deployment and no merge authorization implied by this report.

## 7. Validator implementation status

- The project has a small dependency-free structural preflight validator for fast local feedback.
- CI now additionally checks the project-authored fixture with the official `UniversalDependencies/tools` validator at pinned commit `75587a04643554fdd8321451fc15511f6cd1e4a4`.
- Official validator invocation is `--lang=zh --level=5 --max-err=0`, pinned to tools commit `75587a04643554fdd8321451fc15511f6cd1e4a4`. The project-authored fixture passes all currently implemented levels; one non-blocking warning remains because the PRON token has no `PronType` value accepted by the inspected zh-specific registry. This is a single synthetic fixture, not a complete treebank validation or linguistic certification.
- The official validator repository README explains that level 5 is the release-level validation target and that the validator uses language-specific metadata. The project should not silently promote level 1 success to full conformance.

## 8. References

- UD Chinese-GSD: https://universaldependencies.org/treebanks/zh_gsd/
- UD downloads/releases: https://universaldependencies.org/download.html (UD 2.19, released 2026-11-15, persistent handle http://hdl.handle.net/11234/1-6316)
- Official UD validator documentation: https://universaldependencies.org/contributing/validation.html
- Pinned official validator tools commit: https://github.com/UniversalDependencies/tools/commit/75587a04643554fdd8321451fc15511f6cd1e4a4
- Chinese-GSD repository snapshot inspected: https://github.com/UniversalDependencies/UD_Chinese-GSD/commit/d01c0c04c7de341c85212f30c184d9b16a516ccc
- UD Chinese-Beginner: https://universaldependencies.org/treebanks/zh_beginner/
- Sinica Treebank access: https://aclclp.org.tw/use_stb.php
- NAER Taiwanese Hokkien corpus system instructions: https://tggl.naer.edu.tw/instructions
- NAER Hokkien corpus grammar points: https://tggl.naer.edu.tw/grammars
- MOE Hokkien dictionary editorial policy: https://sutian.moe.edu.tw/und-hani/piantsip/piantsip-thele/
- MODA Hakka corpus announcement: https://moda.gov.tw/en/press/press-releases/20230
- Taiwan Sovereign AI corpus portal: https://taic.moda.gov.tw/
- Taiwan Sovereign AI corpus application rules: https://www.tngs.tn.edu.tw/wp-content/uploads/sites/54/2026/01/來文附件_A09000000E_1150003766_senddoc1_Attach2.pdf


## 9. CoNLL-U preflight edge cases added (2026-12-20)

The project-authored structural preflight now additionally checks multiword-token range overlap and placement, permitted annotation-column shape (including the `Typo=Yes` FEATS exception), and empty-node placement, sequential suffixes, sentence-initial `0.1` IDs, underscore HEAD/DEPREL and non-empty DEPS. It explicitly permits underscore FORM on empty nodes. Positive/negative test fixtures cover these cases.

Latest verification:
- Integration validation run 50619232872: Node 20, Node 22 and official UD validator passed.
- PR CI run 50619236252: Node 20 and Node 22 passed.
- Browser regression run 50619236245: passed, including artifact upload.

This remains a project-specific structural preflight, not a replacement for the official validator or a linguistic correctness assessment. No third-party corpus was downloaded or imported.


## 10. UD 2.19 archive checksum lead (2026-12-20)

A secondary technical release analysis page reports the following LINDAT-record values for the multi-treebank archive:

- File: `ud-treebanks-v2.19.tgz`
- Reported size: 693,376,253 bytes
- Reported MD5: `b17a48b52be561010470f8c5c2146809`
- Secondary source: https://mova.elamur.ai/free/en/docs/dialects/ud-2.19/

This is useful as a concrete verification target, but it is **not yet accepted as authoritative provenance** in this project: the LINDAT landing/bitstream metadata endpoint was not retrievable in this audit session, the archive was not downloaded, and no local digest was computed. MD5 is recorded here only as a repository-reported cross-check value; it does not replace a locally computed SHA-256 or prove the Chinese-GSD subtree matches the release archive.

The UD 2.19 release index independently confirms the persistent handle and release date, while the Chinese-GSD treebank page continues to describe its annotation license. UD's own licensing guidance explicitly warns that underlying text may have separate copyright status and that individual treebank LICENSE files must be consulted.

Next verification gate:
1. Retrieve the archive metadata and bitstream checksum directly from the LINDAT record.
2. If access permits, download the archive to a temporary audit workspace only; do not commit it.
3. Compute SHA-256 locally and extract only the Chinese-GSD subtree for comparison with the repository snapshot.
4. Compare file paths, byte sizes and hashes; retain a manifest of results.
5. Keep raw text out of the repository and runtime until the source-text rights review is resolved.

Current PR-head validation (commit `4186f9372170b497321785c43ff00516ea43f862`):
- Integration PR validation: run 50619369349 — passed.
- PR CI: run 50619371372 — passed.
- Browser regression: run 50619371438 — passed.

No archive was downloaded, no third-party corpus was imported, and no licensing or runtime-use approval is inferred from the secondary checksum report.


## 11. Automated official LINDAT bitstream metadata audit (2026-12-20)

Added a reproducible metadata-only resolver for the official LINDAT/CLARIAH-CZ DSpace REST API:

- Script: `tools/verify-ud-release-metadata.mjs`
- Unit tests: `test/ud-release-metadata.test.js`
- Scheduled/manual workflow: `.github/workflows/ud-release-metadata.yml`
- Local command: `npm run audit:ud-release`

The resolver queries the official persistent handle `11234/1-6316`, selects the UD 2.19 compressed archive bitstream, and writes a machine-readable report with the returned identifier, filename, size and checksum fields when present. The workflow runs weekly and can also be dispatched manually; its JSON report is uploaded as a 30-day artifact.

Safety boundaries:
- This workflow retrieves metadata only. It does not download the archive, any treebank file, or sentence text.
- An API-reported checksum is recorded as source metadata, not treated as a locally verified digest.
- The report explicitly retains the unresolved underlying-text rights status and does not approve runtime, training or redistribution use.
- The artifact is an audit record, not a license grant or legal determination.

The resolver's selection and report-building behavior is covered by unit tests, including missing API structures, missing release archives and explicit rights/provenance limitations. The standard test suite runs these tests in Node 20 and 22.



## 12. Official LINDAT metadata observation (2026-12-20)

The new scheduled/manual metadata workflow successfully queried the official API for handle `11234/1-6316` and resolved `ud-treebanks-v2.19.tgz`.

Evidence:
- Workflow run: https://github.com/ShengHaoLo/IME-TW/actions/runs/50620188517 (success).
- Artifact: `ud-2.19-lindat-bitstream-metadata`, ID `17363414040`, retained until 2027-01-19.
- Runner log reports the API checksum field as `1468d12d41b7232eac9a228e8ceed3d6`.
- The API response did not supply a size value or an explicit checksum-algorithm value in the generated report.

**Discrepancy:** a previously found secondary page reported MD5 `b17a48b52be561010470f8c5c2146809`, which differs from the checksum string returned by the official LINDAT API. Do not silently choose either value. The official API field is now the primary observation; the secondary value remains an unresolved conflicting lead. Because the algorithm is not explicit in the captured metadata and no archive bytes have been downloaded and hashed locally, neither value is recorded as a verified SHA-256.

Next steps:
1. Inspect the LINDAT bitstream record and its checksum-algorithm metadata directly.
2. If authorized and technically accessible, download the archive to a temporary audit workspace, compute SHA-256, and compare it with the official record.
3. Resolve the conflicting secondary checksum or discard it if its provenance cannot be established.
4. Keep the release manifest's archive status pending until the archive bytes and exact Chinese-GSD file hashes are independently verified.

The metadata workflow did not download the archive or sentence text. The artifact contains metadata only. Source-text rights remain unverified; no redistribution, runtime or training use is approved.


## 13. Official LINDAT single-bitstream metadata verification (2026-12-20)

The metadata resolver now follows the archive UUID returned by the official release-handle search and queries the DSpace single-bitstream endpoint. The endpoint's documented response exposes `sizeBytes` and `checkSum.checkSumAlgorithm/value`; see the DSpace REST contract for [single-bitstream metadata](https://github.com/DSpace/RestContract/blob/main/bitstreams.md).

Official API observation for `ud-treebanks-v2.19.tgz`:

- Persistent release handle: `11234/1-6316`.
- Bitstream UUID: `134bd6d1-32cc-46f8-97f8-3dd2974c64f0`.
- Size: **693,380,762 bytes**.
- Checksum algorithm: **MD5**.
- Checksum: `1468d12d41b7232eac9a228e8ceed3d6`.
- Detail endpoint: `https://lindat.mff.cuni.cz/repository/server/api/core/bitstreams/134bd6d1-32cc-46f8-97f8-3dd2974c64f0`.
- Workflow run: https://github.com/ShengHaoLo/IME-TW/actions/runs/50620637407 (success).
- Metadata artifact: https://github.com/ShengHaoLo/IME-TW/actions/runs/50620637407/artifacts/17363842293 (30-day retention).

**Checksum discrepancy assessment:** the secondary page's earlier values (`693,376,253` bytes and MD5 `b17a48b52be561010470f8c5c2146809`) do not match the official single-bitstream metadata. They are now classified as an unverified conflicting secondary report, not the UD 2.19 archive's authoritative metadata. The official API record is the primary metadata reference.

This resolves the ambiguity about the algorithm and the repository-recorded size/checksum pair, but it does **not** independently verify the archive bytes. The archive has not been downloaded or hashed locally; MD5 is retained as the repository's integrity metadata, not promoted to a cryptographic SHA-256 provenance pin. Exact Chinese-GSD subtree hashes and underlying sentence-text rights remain unresolved.

Updated resolver behavior:
- Queries the release handle and selects the `.tgz` archive.
- Queries the single-bitstream endpoint using the returned UUID.
- Prefers the detailed record's `sizeBytes` and `checkSum` fields over search-index metadata.
- Tests the documented DSpace field shape and missing-field behavior.
- Continues to download metadata only; it does not download archive bytes or corpus text.

Validation for resolver update:
- UD metadata audit run 50620637407: success.
- Integration PR validation run 50620637401: Node 20, Node 22 and official UD validator all passed.
- Browser regression remains covered by the previously successful run 50620265268; this metadata-only change does not alter browser/runtime behavior.

No corpus text was downloaded or imported. No license, redistribution, model-training, runtime or deployment permission is inferred.
