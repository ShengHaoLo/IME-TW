# IME-TW

[![CI](https://github.com/ShengHaoLo/IME-TW/actions/workflows/ci.yml/badge.svg)](https://github.com/ShengHaoLo/IME-TW/actions/workflows/ci.yml)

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
- **客語 Pinyin**: pick a dialect (腔調: 四縣/南四縣/海陸/大埔/饒平/詔安), type Hakka pinyin with tone-category digits — 1陰平 2陽平 3上聲 4陰去 5陽去 6陰入 7陽入 (8超陰平, 大埔 only), e.g. `hag6-ga1` → `hagˋ-gaˊ` in 四縣腔. Tone marks follow the MOE 臺灣客語拼音方案. Without digits it behaves as plain pinyin lookup (`hag-ga`).
- **華語 ㄅㄆㄇ**: standard Zhuyin keyboard layout (the on-screen keys show the symbols).
- **原住民族語**: Latin-orthography input for the 16 recognised Indigenous languages (`'` is the glottal stop in several of them). **No lexicon yet** — candidates are just the normalised text you typed, until licensed, speaker-reviewed data is added (see `docs/DATA.md`).
- Space commits the highlighted candidate, Enter commits the raw text, arrows change selection, Esc cancels.
- The **符號** panel inserts extended Bopomofo, tone marks, and Latin letters with diacritics directly.

## Dictionary

Full MOE datasets were imported on 2026-12-19 under **CC BY-ND 3.0
Taiwan**, reproduced verbatim (headword + reading) and lazy-loaded per
language/dialect/shard — see [`docs/DATA.md`](docs/DATA.md) for licence,
ND-compliance design, sizes and re-import steps:

- 教育部《臺灣台語常用詞辭典》28,655 rows <https://sutian.moe.edu.tw/>
- 教育部《臺灣客語辭典》六腔 108,701 rows <https://hakkadict.moe.edu.tw/>
- 教育部《重編國語辭典修訂本》162,426 rows <https://dict.revised.moe.edu.tw/>

Entries are `imported-unreviewed`: not yet checked entry-by-entry by a
native speaker (issue #4). Our own corrections/common words live in the
overlay `data/dict.js` and rank first; imported files are never edited.
Indigenous lexicons are still empty pending licensed sources and speaker
review (issue #5).

```sh
npm run validate   # provenance / licence / manifest / review-status report
```
