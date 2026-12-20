# 阿美語 2024 書寫系統驗證試點

## 官方依據

原住民族委員會於 2024-10-21 以原民教字第11300502531號公告修正「原住民族語言書寫系統」，並設三年緩衝期；緩衝期間內仍可使用修正前系統。官方 PDF 的阿美語部分區分通用版（秀姑巒、海岸、馬蘭、恆春）與南勢版，並明示南勢版的 v/b 不可混用、長音符號「:」等規則。

Source: https://www.cip.gov.tw/data/news/202411/T-36649214.pdf (阿美語修正對照表，第 2 頁)
Announcement: https://www.cip.gov.tw/zh-tw/news/data-list/964B9BFAAA44B32A/B2B42DBDE795CEE4F1902311059684DE-info.html

## Profile design

`specs/orthographies/amis-2024.json` stores the version, source metadata, dialect scopes and orthographic inventories. The general profile and Nanshi profile are separate. The validator does not infer dialect from spelling.

## Checks

- Unicode NFC.
- Published letter inventory and the `ng` digraph.
- Long marker placement.
- Nanshi v/b mutual exclusion.
- Unknown and legacy characters are warnings, not automatic deletion or correction.

## Important limitations

- The 2024 notice provides a three-year transition period; older spellings are not automatically treated as errors during that period.
- The current `data/ind/ami.tsv` has no explicit dialect metadata. Do not run one dialect's strict rules over the entire merged dataset.
- This validator checks form-level constraints only. It cannot certify word meaning, grammaticality, pronunciation, community preference or lexical completeness.
- The fixture examples for long marking are taken from the official explanatory examples; they are not a general gold-standard word list.
- Human review by Amis language users / specialists is required before any profile becomes a blocking CI gate.

## Run

```sh
node --test test/orthography-amis.test.js
node tools/validate-orthography.mjs general tadenga:lay iti:raw inac i:la
node tools/validate-orthography.mjs nanshi vava baba
```
