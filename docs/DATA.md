# Dictionary data: provenance, licence, review

This project must never present unreviewed language data as authoritative.
Every entry carries a review status, and the tooling enforces it.

## Status lifecycle

| status | meaning | who can set it |
| --- | --- | --- |
| `seed-unreviewed` | hand-entered demo seed (`data/dict.js`) | — (initial state) |
| `imported-unreviewed` | imported from a stated source under a stated licence | `tools/import-moe.mjs` |
| `reviewed` | checked entry-by-entry against the source by a named human | a human reviewer, with `reviewedBy` + `reviewedAt` |

`npm run validate` fails if an entry has no status, if `reviewed` lacks a
reviewer/date, if a reading is malformed for its mode, or if duplicates exist.
It reports how many entries are still unreviewed. It cannot verify readings
against the MOE dictionaries — that is human work (issue #2).

## Importing an MOE dataset (issue #4)

1. Download the dataset from the official source:
   - 臺灣閩南語常用詞辭典 <https://sutian.moe.edu.tw/>
   - 臺灣客家語常用詞辭典 <https://hakka.dict.moe.edu.tw/>
   - 重編國語辭典修訂本 <https://dict.revised.moe.edu.tw/>
2. **Check the licence terms** for that dataset (政府資料開放授權條款 or
   otherwise) and confirm redistribution in this repo is allowed. Record the
   licence name exactly as published.
3. Convert to CSV/TSV with 詞目/讀音 columns (or pass `--text-col` /
   `--reading-col`). Hakka data must state its dialect (`--dialect`).
4. Dry-run first, then import:

   ```sh
   npm run import -- --input moe-nan.csv --mode nan \
     --source "MOE 臺灣閩南語常用詞辭典" --source-url https://sutian.moe.edu.tw/ \
     --licence "<licence as published>" --licence-confirmed --dry-run
   ```

   `--licence-confirmed` is your assertion that step 2 is done; the tool
   refuses to import without it. Rejected rows are listed with reasons —
   fix the source data or the column mapping, never hand-patch the output.
5. A native speaker / qualified reviewer checks the imported entries.
   Only then may `meta.status` become `reviewed` (with reviewer + date),
   ideally in a PR that names the reviewer.

Watch the size: full datasets are large. Before shipping one in the PWA,
measure the generated file and consider splitting per language / lazy
loading so offline install stays reasonable.

## Indigenous languages (issue #5)

`data/indigenous.js` registers the 16 recognised languages with **empty**
lexicons on purpose. Adding data for a language requires:

- a licensed source (e.g. 原住民族語言研究發展基金會族語辭典 / 族語E樂園
  materials — check terms), and
- review by speakers of that language,

before `lexicon` is populated and `status` leaves `no-data`. Do not
hand-enter or generate vocabulary. The input framework (Latin orthography,
glottal-stop apostrophe, language selector) is ready to receive reviewed
data through the same `buildEntries` / `Dictionary` path as other modes.
