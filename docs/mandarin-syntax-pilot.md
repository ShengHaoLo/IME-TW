# Mandarin Syntax Pilot — CoNLL-U Structural Harness

## Purpose

This is the first engineering step for the syntax workstream. It adds a small, dependency-free CoNLL-U structural validator and a project-authored Traditional Chinese example.

The validator checks:
- Ten tab-separated columns per token row.
- Valid integer, multiword-token range and empty-node ID shapes.
- Non-empty FORM values and recognized UD UPOS tags for syntactic words.
- Consecutive integer token IDs.
- Existing HEAD targets and no self-headed tokens.
- Exactly one root per sentence, with consistent `HEAD=0` / `DEPREL=root`.
- No cycles in the basic dependency tree.
- Basic CoNLL-U requirements for multiword-token and empty-node HEAD/DEPREL fields.

## Run locally

```sh
npm test
npm run validate:conllu
node tools/validate-conllu.mjs path/to/local-file.conllu
```

## Scope limitations

This is intentionally a **structural preflight**, not the official UD validator and not a linguistic correctness checker. It does not yet validate every CoNLL-U convention, all enhanced dependency graph constraints, feature-value inventories, language-specific annotation guidelines, or project-specific language profiles.

A structurally valid tree only means that the checked representation is internally consistent. It does not prove that the tokenization, POS, lemma, morphology, syntax or semantics are linguistically correct.

## Fixture provenance

`fixtures/syntax/mandarin-synthetic.conllu` is an original, project-authored synthetic example. It is not copied from UD Chinese-GSD, Sinica Treebank, NAER, or any third-party corpus.

## External corpus boundary

Do not commit third-party sentence text or audio until exact release provenance and source-text rights are confirmed. In particular, the UD Chinese-GSD repository states that its CC BY-SA 4.0 license applies to UD annotations, not the underlying text. Keep external treebanks local-only until their text rights and intended use are independently reviewed.

## Next validation work

1. Compare this preflight against the official UD validator using synthetic fixtures.
2. Add positive/negative fixtures for multiword tokens and empty nodes.
3. Pin exact UD 2.19 archive metadata and checksums before using any source corpus.
4. Obtain native-speaker / language-specialist review before using parsed examples to influence candidate ranking.
