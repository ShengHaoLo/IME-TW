package org.shenghaolo.imetw

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.Switch
import android.widget.Toast
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** Enable-and-pick guide plus language priority settings.
 *  The order saved here is the same one the keyboard uses (SettingsStore);
 *  long-pressing space in the keyboard updates it too. */
class MainActivity : Activity() {
    private lateinit var orderList: LinearLayout

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Material-style settings: tonal background, rounded cards.
        window.statusBarColor = android.graphics.Color.parseColor("#1f6f5c")
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 48, 48, 48)
            setBackgroundColor(android.graphics.Color.parseColor("#eef2ee"))
        }
        layout.addView(TextView(this).apply {
            text = "IME-TW 臺灣語言輸入法\n\n1. 點「開啟輸入法設定」，啟用 IME-TW（系統會跳警告，這是所有第三方輸入法都有的）。\n2. 點「切換輸入法」，選 IME-TW。\n\n鍵盤完全離線：打字與學習資料只存在手機裡，永遠不上傳。只有下方的更新檢查會連 github.com 查版本與下載新版 APK，可以關閉。"
            textSize = 16f
        })
        layout.addView(Button(this).apply {
            text = "1. 開啟輸入法設定"
            setOnClickListener { startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS)) }
        })
        layout.addView(Button(this).apply {
            text = "2. 切換輸入法"
            setOnClickListener {
                (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager).showInputMethodPicker()
            }
        })
        layout.addView(EditText(this).apply {
            id = R.id.test_input
            hint = "在這裡試打（例如 tai5，空白選字）"
            textSize = 18f
        })

        layout.addView(TextView(this).apply {
            text = "\n鍵盤模式"
            textSize = 18f
        })
        val modeRow = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("qwerty" to "羅馬字", "dachen" to "大千注音（改版）").forEach { (mode, label) ->
            modeRow.addView(Button(this).apply {
                text = label
                isEnabled = SettingsStore.kbdMode(this@MainActivity) != mode
                setOnClickListener {
                    SettingsStore.saveKbdMode(this@MainActivity, mode)
                    recreate()
                }
            })
        }
        layout.addView(modeRow)
        layout.addView(TextView(this).apply {
            text = "大千模式含擴充注音/方音符號（長按鍵位），候選與羅馬字共用同一引擎。"
            textSize = 12f
        })
        layout.addView(TextView(this).apply {
            text = "\n語言優先順序"
            textSize = 18f
        })
        layout.addView(TextView(this).apply {
            text = "用 ↑ ↓ 調整順序，候選字會照這個順序排。鍵盤上長按空白鍵也能調整，兩邊會同步。"
            textSize = 14f
        })
        orderList = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = android.graphics.drawable.GradientDrawable().apply {
                cornerRadius = 48f
                setColor(android.graphics.Color.WHITE)
            }
            setPadding(32, 16, 32, 16)
        }
        layout.addView(orderList)
        renderOrder()

        // --- Update check section ---
        layout.addView(TextView(this).apply {
            text = "\n更新"
            textSize = 18f
        })
        val versionText = TextView(this).apply {
            text = "目前版本：${UpdateChecker.currentVersionName(this@MainActivity)}"
            textSize = 14f
        }
        layout.addView(versionText)
        val statusText = TextView(this).apply { textSize = 14f }
        layout.addView(Button(this).apply {
            text = "檢查更新"
            setOnClickListener {
                statusText.text = "檢查中…"
                Thread {
                    val latest = UpdateChecker.fetchLatest()
                    runOnUiThread {
                        when {
                            latest == null ->
                                statusText.text = "檢查失敗（網路或版本檔尚未發布），稍後再試。"
                            latest.versionCode > UpdateChecker.currentVersionCode(this@MainActivity) -> {
                                statusText.text = "有新版 ${latest.versionName}，下載中…"
                                downloadAndInstall(statusText)
                            }
                            else -> statusText.text = "已是最新版。"
                        }
                    }
                }.start()
            }
        })
        layout.addView(statusText)
        layout.addView(Switch(this).apply {
            text = "自動檢查更新（每日一次，有新版通知我）"
            isChecked = UpdateChecker.autoCheckEnabled(this@MainActivity)
            setOnCheckedChangeListener { _, checked ->
                UpdateChecker.setAutoCheck(this@MainActivity, checked)
                if (checked && android.os.Build.VERSION.SDK_INT >= 33) {
                    requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1)
                }
            }
        })
        layout.addView(TextView(this).apply {
            text = "更新檢查只會連 github.com 讀取版本檔與下載 APK，不傳送任何打字或使用資料。"
            textSize = 12f
        })
        // --- Privacy section (#22) ---
        layout.addView(TextView(this).apply {
            text = "\n隱私"
            textSize = 18f
        })
        layout.addView(TextView(this).apply {
            text = "打字與學習資料只存在這台手機，不上傳、無帳號、無追蹤。密碼欄（及 App 標示不學習的欄位）不學習、不記錄剪貼簿、不顯示個人建議。學習資料可在鍵盤選單「個人字典」匯出（JSON）或全部清除。"
            textSize = 14f
        })
        layout.addView(Button(this).apply {
            text = "隱私政策"
            setOnClickListener {
                val body = TextView(this@MainActivity).apply {
                    text = PRIVACY_POLICY
                    setPadding(48, 32, 48, 32)
                    textSize = 15f
                }
                android.app.AlertDialog.Builder(this@MainActivity)
                    .setTitle("IME-TW 隱私政策")
                    .setView(ScrollView(this@MainActivity).apply { addView(body) })
                    .setPositiveButton("關閉", null)
                    .show()
            }
        })
        UpdateChecker.schedule(this)
        if (intent?.getBooleanExtra("download_update", false) == true) {
            statusText.text = "下載新版中…"
            downloadAndInstall(statusText)
        }

        setContentView(ScrollView(this).apply { addView(layout) })
    }

    private fun downloadAndInstall(status: TextView) {
        Thread {
            val apk = UpdateChecker.downloadApk(this)
            runOnUiThread {
                if (apk == null) {
                    status.text = "下載失敗，稍後再試。"
                    Toast.makeText(this, "下載失敗", Toast.LENGTH_SHORT).show()
                } else {
                    status.text = "下載完成，請確認安裝。"
                    startActivity(UpdateChecker.installIntent(this, apk))
                }
            }
        }.start()
    }

    override fun onResume() {
        super.onResume()
        if (::orderList.isInitialized) renderOrder() // keyboard may have changed it
    }

    private fun renderOrder() {
        val order = SettingsStore.order(this)
        val off = SettingsStore.off(this)
        orderList.removeAllViews()
        order.forEachIndexed { i, lang ->
            val enabled = lang !in off
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, 8, 0, 8)
            }
            row.addView(TextView(this).apply {
                text = "${i + 1}. ${SettingsStore.LANG_NAME[lang]}${if (enabled) "" else "（停用）"}"
                textSize = 17f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            row.addView(Button(this).apply {
                text = "↑"
                isEnabled = i > 0
                contentDescription = "把${SettingsStore.LANG_NAME[lang]}往上移"
                setOnClickListener { move(i, -1) }
            })
            row.addView(Button(this).apply {
                text = "↓"
                isEnabled = i < order.size - 1
                contentDescription = "把${SettingsStore.LANG_NAME[lang]}往下移"
                setOnClickListener { move(i, 1) }
            })
            row.addView(Button(this).apply {
                text = if (enabled) "停用" else "啟用"
                // Never disable the last enabled language.
                isEnabled = !enabled || off.size < SettingsStore.LANGS.size - 1
                setOnClickListener { toggle(lang, enabled) }
            })
            orderList.addView(row)
        }
    }

    private fun move(index: Int, delta: Int) {
        val order = SettingsStore.order(this).toMutableList()
        val j = index + delta
        if (j !in order.indices) return
        val tmp = order[index]; order[index] = order[j]; order[j] = tmp
        SettingsStore.saveOrder(this, order)
        renderOrder()
    }

    private fun toggle(lang: String, currentlyEnabled: Boolean) {
        val off = SettingsStore.off(this).toMutableList()
        if (currentlyEnabled) {
            if (off.size >= SettingsStore.LANGS.size - 1) return
            off.add(lang)
        } else {
            off.remove(lang)
        }
        SettingsStore.saveOff(this, off)
        renderOrder()
    }

    companion object {
        // Mirrors privacy.html (bundled in the APK and on the website),
        // shown offline here so the policy is readable without network.
        const val PRIVACY_POLICY = """打字內容不離開裝置
鍵盤本身完全離線運作：輸入的文字、組字與選字不會傳送到任何伺服器，也沒有帳號、廣告或追蹤分析。唯一的網路功能是更新檢查：只連 github.com 讀版本與下載新版 APK，不傳送打字或使用資料，可在上方關閉自動檢查。

學習資料只存在本機
選過的詞與次數、詞的搭配、手動調整的候選順序與本機剪貼簿歷史，只存在這台裝置，不上傳、不同步。解除安裝即刪除。

密碼欄不學習
欄位是密碼欄（一般／顯示型／網頁／數字密碼）或 App 標示「不進行個人化學習」時，停用學習、個人字典排序、下一詞建議與剪貼簿記錄，輸入內容不會被記錄。

匯出與清除
鍵盤選單「個人字典（學習資料）」可匯出學習資料 JSON（複製到剪貼簿保存），或一次清除全部學習資料與剪貼簿歷史（無法復原）；也可逐詞刪除。

權限
網路僅供更新檢查；通知僅在開啟自動檢查時提示新版；安裝未知來源僅在你確認下載更新後使用。不要求聯絡人、位置、麥克風、相機等權限。

完整版見網站 privacy.html。問題請至 github.com/ShengHaoLo/IME-TW 反映。"""
    }
}
