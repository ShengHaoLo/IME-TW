package org.shenghaolo.imetw

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.inputmethod.InputMethodManager
import android.widget.Button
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
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 48, 48, 48)
        }
        layout.addView(TextView(this).apply {
            text = "IME-TW 臺灣語言輸入法\n\n1. 點「開啟輸入法設定」，啟用 IME-TW（系統會跳警告，這是所有第三方輸入法都有的）。\n2. 點「切換輸入法」，選 IME-TW。\n\n完全離線：本 App 沒有網路權限，學習資料只存在手機裡。"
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
            text = "\n語言優先順序"
            textSize = 18f
        })
        layout.addView(TextView(this).apply {
            text = "用 ↑ ↓ 調整順序，候選字會照這個順序排。鍵盤上長按空白鍵也能調整，兩邊會同步。"
            textSize = 14f
        })
        orderList = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        layout.addView(orderList)
        renderOrder()

        setContentView(ScrollView(this).apply { addView(layout) })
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
}
