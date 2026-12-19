package org.shenghaolo.imetw

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView

/** Enable-and-pick guide: the two taps Android requires from the user. */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val layout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(48, 48, 48, 48) }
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
        setContentView(layout)
    }
}
