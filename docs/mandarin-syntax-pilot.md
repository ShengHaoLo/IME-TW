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

# Official UD validator (requires the pinned UniversalDependencies/tools checkout)
python ud-tools/validate.py --lang=zh --level=5 --max-err=0 fixtures/syntax/mandarin-synthetic.conllu
```

## Scope limitations

This is intentionally a **structural preflight**, not a replacement for the official UD validator and not a linguistic correctness checker. CI runs the official validator from UniversalDependencies/tools at pinned commit `75587a04643554fdd8321451fc15511f6cd1e4a4`, using `--lang=zh --level=5`. The synthetic fixture passes all currently implemented validator levels. The official validator emits one non-blocking warning because the PRON token lacks `PronType`; the inspected zh-specific feature registry does not accept the attempted `PronType=Prs` value, so the fixture intentionally does not invent an unsupported feature. This still does not prove linguistic correctness or make the fixture representative of a real corpus. It does not yet validate every CoNLL-U convention, all enhanced dependency graph constraints, feature-value inventories, language-specific annotation guidelines, or project-specific language profiles.

A structurally valid tree only means that the checked representation is internally consistent. It does not prove that the tokenization, POS, lemma, morphology, syntax or semantics are linguistically correct.

## Fixture provenance

`fixtures/syntax/mandarin-synthetic.conllu` is an original, project-authored synthetic example. It is not copied from UD Chinese-GSD, Sinica Treebank, NAER, or any third-party corpus.

## External corpus boundary

Do not commit third-party sentence text or audio until exact release provenance and source-text rights are confirmed. In particular, the UD Chinese-GSD repository states that its CC BY-SA 4.0 license applies to UD annotations, not the underlying text. Keep external treebanks local-only until their text rights and intended use are independently reviewed.

## Next validation work

1. Expand the synthetic fixture suite and compare it with the pinned official UD validator at higher levels where the language-specific metadata permits.
2. Add positive/negative fixtures for multiword tokens and empty nodes.
3. Pin exact UD 2.19 archive metadata and checksums before using any source corpus.
4. Obtain native-speaker / language-specialist review before using parsed examples to influence candidate ranking.


## CoNLL-U structural edge-case coverage

The dependency-free preflight validator also checks:
- multiword-token ranges do not overlap and their range rows precede the first component word;
- multiword-token annotation columns follow the CoNLL-U underscore convention, including the documented `Typo=Yes` FEATS exception;
- empty-node IDs support sentence-initial `0.1`, follow their base word, use consecutive suffixes in file order, and keep HEAD/DEPREL as underscores while requiring DEPS;
- empty-node FORM may be underscore.

These checks are structural only. The official UD validator remains the authority for UD-specific validation levels, and linguistic correctness still requires qualified human review.
