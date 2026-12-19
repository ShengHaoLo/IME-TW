# Dictionary data: provenance, licence, review

This project must never present unreviewed language data as authoritative.
Every entry carries a review status, and the tooling enforces it.

## Status lifecycle

| status | meaning | who can set it |
| --- | --- | --- |
| `seed-unreviewed` | our own overlay entries (`data/dict.js`) | — (initial state) |
| `imported-unreviewed` | imported from a stated source under a stated licence | `tools/import-moe-data.py` |
| `reviewed` | checked entry-by-entry against the source by a named human | a human reviewer, with `reviewedBy` + `reviewedAt` |

`npm run validate` fails if an entry has no status, if `reviewed` lacks a
reviewer/date, if an imported file lacks attribution/licence, or if file
row counts drift from `data/moe/manifest.json`. It reports how many
entries are still unreviewed. It cannot verify readings against the MOE
dictionaries — that is human work (issues #2/#4).

## Imported MOE datasets (issue #4, imported 2026-12-19)

All three dictionaries are **CC BY-ND 3.0 Taiwan** (checked 2026-12-19
against the official sites; no separate application needed):

| dictionary | source | rows kept | file(s) |
| --- | --- | ---: | --- |
| 教育部《臺灣台語常用詞辭典》 | <https://sutian.moe.edu.tw/zh-hant/siongkuantsuguan> (`kautian.ods`) | 28,655 | `data/moe/nan.js` (1.0 MB, gzip ~0.31 MB) |
| 教育部《臺灣客語辭典》六腔 | <https://hakkadict.moe.edu.tw/resource_download> (per-dialect ODS) | 108,701 | `data/moe/hak-<dialect>.js` (~0.44 MB each) |
| 教育部《重編國語辭典修訂本》`dict_revised_2015_20260929` | <https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/dict_reviseddict_download.html> | 162,426 | `data/moe/cmn-<zhuyin>.js` (37 shards, largest 0.26 MB) |

Do **not** take these from the 臺灣主權 AI 訓練語料庫 — that version adds
non-commercial + AI-training terms. Use the dictionary sites above.

### ND compliance design

CC BY-ND allows reproduction/distribution (including commercial) with
attribution, but **no derivatives**. Therefore:

- Imported headwords/readings are reproduced **verbatim**, one file per
  dictionary (Hakka: per dialect; Mandarin: sharded by first Zhuyin
  symbol — partitioning only, no content change). Each file carries the
  attribution, licence, source URL, download date and source SHA-256;
  `manifest.json` records counts, rejected-row reasons and hashes.
- Only the fields an IME needs are reproduced （詞目 + 讀音； plus 詞目類型 /
  變體注音）. Definitions/examples are not included.
- Tone-mark → tone-digit conversion, variant splitting and indexing are
  **runtime** transformations (`src/moe-data.js`); no modified copy of the
  data is shipped.
- Corrections never edit `data/moe/*.js`. They go in the overlay
  (`data/dict.js`, ranked first) and should be reported to the MOE. The
  overlay also supplies common words the MOE 詞目 sheet does not list
  （臺灣、臺語、食飯、你好）, stamped `seed-unreviewed`.
- Mandarin additionally follows the 《重編國語辭典修訂本》公眾授權使用說明：
  no modifying entry content or converting to simplified characters;
  keep the usage note and version; report errors to the MOE. The note is
  recorded in `manifest.json` (`files.cmn.usageNote`).

### Loading strategy (PWA)

Total imported data is ~9.5 MB raw, so nothing is precached. The app
lazy-loads per language (Hakka: per dialect ~0.44 MB; Mandarin: per
Zhuyin shard ≤0.26 MB) on first use; the service worker then caches that
file cache-first, so a used language works offline and unused ones cost
nothing. Bump the `CACHE` version in `sw.js` whenever data files change.
Measured in Node: building the 臺語 index takes ~230 ms, a Hakka dialect
~220 ms, a Mandarin shard ~30 ms; 1,000 candidate lookups ~80 ms.

### Re-running the import

```sh
mkdir moe-src && cd moe-src
curl -O https://sutian.moe.edu.tw/media/senn/ods/kautian.ods
for d in 四縣腔 南四縣腔 海陸腔 大埔腔 饒平腔 詔安腔; do
  curl -o "hak-$d.ods" "https://hakkadict.moe.edu.tw/static/resource/客語資源下載/本辭典的文字/${d}詞條詞目文字.ods"
done
curl -O https://language.moe.gov.tw/001/Upload/Files/site_content/M0001/respub/download/dict_revised_2015_20260929.zip
unzip dict_revised_2015_20260929.zip
cd ..
python3 tools/import-moe-data.py --src-dir moe-src --downloaded YYYY-MM-DD
npm run validate && npm test
```

Rows missing a headword/reading and exact duplicates are not imported;
counts land in `manifest.json`. Never hand-patch the output — fix the
source mapping or add an overlay entry. Original ODS/XLSX downloads are
not committed (size); the manifest hashes identify them.

A native speaker / qualified reviewer still needs to check the imported
entries (issue #4). Only then may status become `reviewed` (with
reviewer + date), ideally in a PR that names the reviewer.

## Indigenous languages (issue #5)

`data/indigenous.js` registers the 16 recognised languages with **empty**
lexicons on purpose. Adding data for a language requires:

- a licensed source (e.g. 原住民族語言研究發展基金會族語辭典 / 族語E樂園
  materials — check terms), and
- review by speakers of that language,

before `lexicon` is populated and `status` leaves `no-data`. Do not
hand-enter or generate vocabulary. The input framework (Latin orthography,
glottal-stop apostrophe, language selector) is ready to receive reviewed
data through the same `Dictionary` path as other modes.
