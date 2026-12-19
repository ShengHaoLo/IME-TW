# IME-TW Android 輸入法（第 1 期 MVP）

Kotlin `InputMethodService` + WebView 載入 repo 根目錄的 PWA 鍵盤（單一真身，build 時複製進 assets），JS bridge：`AndroidIME.commit/deleteBefore/moveCaret`。**不申請 INTERNET 權限**，完全離線，學習資料只存本機 localStorage。

## 建置
本機需 JDK 17 + Android SDK：`cd android && gradle :app:assembleDebug`
或 CI：把 `ci/android.yml` 複製到 `.github/workflows/android.yml`（需用 GitHub 網頁建，App 無 Workflows 權限），push 後在 Actions 下載 `ime-tw-debug-apk` artifact。

## 手機安裝與啟用（手機可點完）
1. 下載 APK，點開安裝（允許「安裝未知應用程式」一次）。
2. 開 IME-TW App →「1. 開啟輸入法設定」→ 啟用 IME-TW（系統警告為第三方輸入法通用）。
3. 回 App →「2. 切換輸入法」→ 選 IME-TW。
4. 到 LINE/瀏覽器/備忘錄打字驗證。

已知限制：debug 簽章、WebView 啟動速度、密碼欄學習隔離待強化、Play 上架需封測（issue #18）。
