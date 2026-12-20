# IME-TW

Input method editor for Taiwanese languages: Hokkien (臺語), Hakka (客語) and Mandarin (華語), with CJK characters, extended Bopomofo (方音符號 ㆠㆣㆦ…) and Latin scripts (Tâi-lô, Pinyin).

It is a static, offline-capable web app (PWA) with its own on-screen keyboard, so it works on computers (physical keyboard), tablets and smartphones (touch). No build step.

## Run

```sh
npm start        # serves http://localhost:8080
npm test         # engine tests
```

## Usage

One QWERTY keyboard serves all languages. Type Latin letters (Tâi-lô `tai5-uan5`, Hakka pinyin `hak-ga`, Mandarin pinyin `taiwan`) with tone digits, or Zhuyin typed from variants.

- **Variants**: every key carries the extended letters most similar to it (`b` → ㆠ ㄅ, `o` → ㆦ o͘ ㆧ …, `n` → ⁿ ㆭ …, `u` → ṳ …), plus tone marks (á à â ā a̍ ǎ…). The small corner hint shows the top variant.
  - **Long-press** a key to open its variants, then slide to one and release (or tap it).
  - **Shift + key** (on-screen ⇧ or physical Shift) inserts the first variant; repeat the same key to step through the rest, ending on the plain letter. On-screen ⇧ applies to one key at a time; tap it again for another key.
- **Selection keys 1–9** (menu → 輸入 → 數字選字 1–9, off by default so tone digits keep working): while composing, the first nine candidates show numbers and a physical-keyboard (or on-screen number-row) digit 1–9 picks that candidate. When not composing, digit keys keep their ordinary meaning — the digit itself in QWERTY, the Bopomofo symbol on that key in 大千 (1=ㄅ, 8=ㄚ). While it is on, romanisation tone digits (`tai5`, `hag6`) and the 大千 number row select candidates instead of typing.
- **Glide typing** (menu → 單手與滑行 → 滑行輸入， on by default): slide across the QWERTY letter keys without lifting to type an English word or a toneless romanisation (`hello`, `taiwan`, `hakga`); on release the best match becomes the composing buffer and candidates from the other matches are shown too (labelled 滑行 …), so tap a candidate or press space to confirm. Decoding is on-device against the loaded dictionaries. Long-press variants, candidate-strip swiping and space-bar gestures are unchanged; Shift variant cycling, the 大千 layout and the symbol layer do not glide. With 轉換 off, a glide inserts the word plus a space directly.
- **One-hand mode** (menu → 單手與滑行， or the Android app settings): shrink the composer and keyboard to the left or right side at 60–95% width; the side and width are remembered and sync between the keyboard menu and the Android app.
- **Space bar gestures**: tap = space / pick candidate. **Swipe left/right** on it to move through the candidates (or the caret when not composing); release to confirm. **Long-press** opens a popup: while composing it lists the top candidates, and you slide up into it and drag them into your own order (remembered for that spelling); otherwise it lists the languages to reorder priority.
- **Sentences**: type a whole run of syllables without spaces (`womenzaitaiwanxuexi`, `guaaitsiahpng`, `iloveyou`) and the first candidate is the best word-by-word split (marked 整句), chosen by word frequency; any unfinished tail stays as typed. Words you pick or reorder rank higher next time.
- **Next word**: after a word is committed, the candidate bar shows likely continuations (compounds from the dictionaries that start with the last 1–4 characters, plus word pairs you typed before); tap one to insert it.
- **大千 keyboard & output modes** (menu → 鍵盤與輸出): switch between QWERTY and the 大千 Bopomofo layout (on a physical keyboard too); extended Bopomofo for Hokkien sits under the plain letter it resembles (long-press / ⇧). Output can be 全漢字, 漢字＋拼音 (`我(wo)`) or 全拼音, using TL for Hokkien, the MOE romanisation for Hakka and toneless pinyin for Mandarin.
- **Menu (☰ 選單)**: a GUI for language priority (drag rows; tap a row to switch a language on/off), the Indigenous language, full-width, native-script and conversion toggles, copy and clear. With the menu open, **W/A/S/D** (or arrows) move focus, A/D change a dropdown, Enter/Space activates; hold **Shift** to grab the focused language and move it with W/S, release Shift to drop. Esc closes.
- **Indigenous languages** (族語): pick one of the 16 languages from the dropdown. Type plain letters (`nga'ay`); long-press `u` → ʉ, `i` → ɨ, `r` → ṟ, `'` → ^ ʼ for the special letters of Kanakanavu, Saaroa, Tsou, Rukai, Atayal and Amis. Special letters are matched by their plain forms.
- **English**: the 20,000 most frequent words are offered as candidates (capitalised if you type a capital).
- **Punctuation**: `,` `.` and the 符 layer give full-width marks （，。？！：；「」『』（）【】《》“”…～—）; long-press or Shift+key switches to half-width and related forms (`.` → 。 ． … ‧ ·). The 全形標點 button (or 全/半 on the 符 layer) turns full-width off; "3.14" and "10:30" always keep half-width marks. On a physical keyboard Shift+digit/punctuation types the normal symbols, Shift+letter cycles variants, `"` alternates “ ”.
- **Editing keys**: `Aa` is a one-shot capital (double-tap to lock; CapsLock on a physical keyboard); ← → on the 符 layer move the caret.
- Space commits the highlighted candidate, Enter commits the raw text, arrows change selection, Esc cancels. `Aa` = one-shot capital (CapsLock on a physical keyboard). 轉換 turns conversion off for direct typing.
- Typing extended characters explicitly (e.g. ㆠ) commits them as typed first. Candidates always include the Tâi-lô → 方音符號 and tone-marked TL conversions for Hokkien.

Limits: dictionary lookup ignores tones, and standard Bopomofo mixed with Latin letters in one syllable isn't converted.

## Dictionary

Real Ministry of Education (Taiwan) data, imported from the g0v MOE-derived JSON mirrors by `tools/build-dict.mjs` (see `data/NOTICE.md` for sources, CC BY-ND 3.0 Taiwan licence and attribution):

- 臺灣閩南語常用詞辭典: ~16.7k Hokkien entries (Tâi-lô readings)
- 臺灣客家語常用詞辭典: six dialect dictionaries (四縣, 南四縣, 海陸, 大埔, 饒平, 詔安; ~17–19k entries each); pick a dialect in the menu (remembered, synced with the Android app settings), candidates are labelled with it and tones are matched in that dialect's system (˥ = 53-value alias resolved per dialect; Latin tone-category digits like `hag6-ga1`)
- 重編國語辭典修訂本: ~157k Mandarin words up to 4 characters, found by pinyin or Zhuyin

Lookup ignores tones and hyphens (`taiuan` = `tai5-uan5`). Without word-frequency data, results are ranked exact match first, shorter words first. Dictionaries load in the background (about 7 MB plus one ~30–150 KB file for the chosen Indigenous language, cached for offline use).

The MOE site <https://mhi.moe.edu.tw/resource/index.html> could not be reached from the build environment, so the mirrors were used.

- **Indigenous languages**: 16 word lists (~28k words) from the 學習詞表 of 族語E樂園 (ILRDF, <https://web.klokah.tw/>) via the FormosanBank mirror, built by `tools/build-formosan.mjs`. This data is **CC BY-NC-SA 4.0 (non-commercial)**. Dialects of a language are merged and results are word lists, not full dictionaries. Presbyterian-church (Bible-romanisation) and Academia Sinica sources are not imported yet.
- **English**: top 20,000 words of FrequencyWords (CC BY-SA 4.0), built by `tools/build-english.mjs`.

Have the data reviewed by native speakers before relying on it.

## Privacy

Typing and learning data never leave the device: the keyboard is fully offline (the only network use is the Android app's optional update check against github.com, which sends no typing or usage data). Learned words, candidate ordering and the local clipboard history are stored on-device only, can be exported as JSON or cleared entirely from the keyboard menu （個人字典）, and password fields (plus fields flagged no-personalized-learning) disable learning, personal ranking, suggestions and clipboard recording. See [privacy.html](privacy.html) for the full policy.

## Data sources & licences

All dictionary/wordlist sources are attributed on one page, [licenses.html](licenses.html) (linked from the keyboard menu and footer, bundled in the APK): MOE dictionaries CC BY-ND 3.0 Taiwan (g0v mirrors CC0, format conversion only — headwords/readings unchanged), Indigenous wordlists CC BY-NC-SA 4.0 (**non-commercial**), FrequencyWords CC BY-SA 4.0, jieba frequencies MIT. Technical details in `data/NOTICE.md`.
