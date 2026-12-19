package org.shenghaolo.imetw

import android.inputmethodservice.InputMethodService
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader

/** System keyboard shell: the existing PWA keyboard runs in a WebView,
 *  text goes to the host app through this bridge. Fully offline. */
class ImeService : InputMethodService() {
    private var webView: WebView? = null

    inner class Bridge {
        @JavascriptInterface fun commit(text: String) {
            currentInputConnection?.commitText(text, 1)
        }
        @JavascriptInterface fun deleteBefore() {
            val ic = currentInputConnection ?: return
            val sel = ic.getSelectedText(0)
            if (!sel.isNullOrEmpty()) ic.commitText("", 1)
            else ic.deleteSurroundingText(1, 0)
        }
        @JavascriptInterface fun moveCaret(d: Int) {
            val code = if (d < 0) KeyEvent.KEYCODE_DPAD_LEFT else KeyEvent.KEYCODE_DPAD_RIGHT
            repeat(kotlin.math.abs(d)) {
                currentInputConnection?.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
                currentInputConnection?.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
            }
        }
    }

    override fun onCreateInputView(): View {
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        val wv = WebView(this)
        wv.settings.javaScriptEnabled = true
        wv.settings.domStorageEnabled = true // learning data stays on-device
        wv.addJavascriptInterface(Bridge(), "AndroidIME")
        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(req.url)
        }
        wv.loadUrl("https://appassets.androidplatform.net/assets/ime/index.html")
        webView = wv
        return wv
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        // Password fields: host apps switch IME or we simply never learn
        // (learning data is localStorage-only and never leaves the device).
    }

    override fun onDestroy() { webView?.destroy(); super.onDestroy() }
}
