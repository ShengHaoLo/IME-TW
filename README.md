# IME-TW

Input method editor for Taiwanese languages: Hokkien (臺語), Hakka (客語),
Mandarin (華語) and an Indigenous-language writing framework (原住民族語),
with CJK characters, extended Bopomofo (方音符號 ㆠㆣㆦ…) and Latin scripts
(Tâi-lô, Hakka pinyin, Indigenous orthographies).

It is a static, offline-capable web app (PWA) with its own on-screen keyboard, so it works on computers (physical keyboard), tablets and smartphones (touch). No build step.

## Run

```sh
npm start        # serves http://localhost:8080
npm test         # engine + data tests
npm run validate # dictionary structure / provenance / review-status report
```

## Usage

- **臺語 TL**: type Tâi-lô with tone digits (`tai5-uan5`). Candidates: Han characters, extended Bopomofo (`ㄉㄞˊ ㄨㄢˊ`), and tone-marked TL (`tâi-uân`).
- **客語 Pinyin**: pick a dialect (腔調: 四縣/南四縣/海陸/大埔/饒平/詔安), type Hakka pinyin with tone-category digits — 1陰平 2陽平 3上聲 4陰去 5陽去 6陰入 7陽入 (8超陰平, 大埔 only), e.g. `hag6-ga1` → `hagˋ-gaˊ` in 四縣腔. Tone marks follow the MOE 臺灣客語拼音方案. Without digits it behaves as plain pinyin lookup (`hak-ga`).
- **華語 ㄅㄆㄇ**: standard Zhuyin keyboard layout (the on-screen keys show the symbols).
- **原住民族語**: Latin-orthography input for the 16 recognised Indigenous languages (`'` is the glottal stop in several of them). **No lexicon yet** — candidates are just the normalised text you typed, until licensed, speaker-reviewed data is added (see `docs/DATA.md`).
- Space commits the highlighted candidate, Enter commits the raw text, arrows change selection, Esc cancels.
- The **符號** panel inserts extended Bopomofo, tone marks, and Latin letters with diacritics directly.

## Dictionary

`data/dict.js` is a **small hand-entered seed** for demonstrating the engine, stamped `seed-unreviewed`: readings follow the Ministry of Education (Taiwan) dictionaries in intent but have **not** been checked entry-by-entry.

- 臺灣閩南語常用詞辭典 <https://sutian.moe.edu.tw/>
- 臺灣客家語常用詞辭典 <https://hakka.dict.moe.edu.tw/>
- 重編國語辭典修訂本 <https://dict.revised.moe.edu.tw/>

Known data gaps (tracked in issues #2–#5): seed readings unreviewed and Hakka seed entries have no dialect/tone information; the full MOE datasets are not imported (licence check + native-speaker review required first); Indigenous lexicons are empty pending licensed sources and speaker review.

Tooling for closing those gaps honestly — validation, a licence-gated import pipeline, and the review-status lifecycle — is documented in [`docs/DATA.md`](docs/DATA.md):

```sh
npm run validate   # what is unreviewed / malformed?
npm run import -- --input <csv> --mode nan --source "<source>" \
  --licence "<licence>" --licence-confirmed --dry-run
```
