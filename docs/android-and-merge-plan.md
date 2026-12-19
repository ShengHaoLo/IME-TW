# Android 輸入法與單一核心合併方案（2026-12-19）

## 現況量測（tools/measure-dict.mjs）
| 語言 | TSV | parse | heap |
|---|---|---|---|
| nan | 0.32MB | 56ms | +9.8MB |
| hak | 0.49MB | 55ms | +13.0MB |
| cmn | 3.10MB | 885ms | +112.8MB |
| eng | 0.15MB | 92ms | +33.1MB |
| ind(ami) | 0.03MB | 9ms | +4.8MB |

華語是瓶頸：Android WebView 可先承受，iOS extension 必須先做詞庫緊湊化（分片/trie/mmap，issue #16）。

## 合併方案（issue #13/#15，不硬合併）
兩分支差異 101 檔、main 多 33 萬行（MOE 資料）。分段：
1. 以 vigilant-adventure 為產品真身（功能、學習、觸控、pipeline）。
2. main 的 MOE 詞庫以「資料」形式併入：把 data/moe 轉成 vigilant 的 TSV 格式比對覆蓋率，客語六腔先以腔調欄位擴充 hak.tsv，不動引擎介面。
3. 審查狀態（reviewed/unreviewed）加進 TSV 欄位與候選標籤。
4. 每段 PR + 瀏覽器 17 項手勢驗收 + pipeline 部署，線上站不中斷。
5. 全部併完後 main 改為指向同一核心，CI/branch protection 遷移到產品分支。

## 符號/大千本期狀態
已具備：grapheme 退格（Intl.Segmenter）、NFC 輸出、變體長按/Shift 循環、大千佈局與擴充注音藏鍵。
待做（issue #19/#20）：字型子集、變體分層、合法聲調組合、選字鍵 1-9（桌面期）。
