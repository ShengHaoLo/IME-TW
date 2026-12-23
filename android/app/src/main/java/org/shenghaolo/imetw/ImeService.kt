package org.shenghaolo.imetw

import android.content.res.Configuration
import android.graphics.Color
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.text.InputType
import android.view.inputmethod.EditorInfo
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebChromeClient
import android.webkit.WebViewClient
import android.widget.LinearLayout
import androidx.webkit.WebViewAssetLoader

/** System keyboard shell: the existing PWA keyboard runs in a WebView,
 *  text goes to the host app through this bridge. Fully offline: the
 *  WebView is sealed to bundled assets (see network isolation below);
 *  only the app's update checker may use the network, github.com only. */
open class ImeService : InputMethodService() {
    protected open val keyboardMode: String = "qwerty"
    private var webView: WebView? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    // True while the current field is a password field or the host app
    // asked for no personalized learning (#22). The keyboard JS reads
    // this synchronously (isSensitive) and is pushed updates on every
    // field change (__imeSetSensitive), so learning, the personal
    // dictionary, suggestions and clipboard recording stay off there.
    @Volatile private var sensitiveField = false

    inner class Bridge {
        @JavascriptInterface fun commit(text: String) {
            mainHandler.post { currentInputConnection?.commitText(text, 1) }
        }
        // Keep the unconfirmed buffer in the host editor's composing region.
        // Android supplies the native underline and replaces this span on update.
        @JavascriptInterface fun setComposingText(text: String) {
            mainHandler.post { currentInputConnection?.setComposingText(text, 1) }
        }
        @JavascriptInterface fun finishComposingText() {
            mainHandler.post { currentInputConnection?.finishComposingText() }
        }
        @JavascriptInterface fun deleteBefore() {
            mainHandler.post {
                val ic = currentInputConnection ?: return@post
                val sel = ic.getSelectedText(0)
                if (!sel.isNullOrEmpty()) ic.commitText("", 1)
                else ic.deleteSurroundingText(1, 0)
            }
        }
        @JavascriptInterface fun moveCaret(d: Int) {
            mainHandler.post {
                val code = if (d < 0) KeyEvent.KEYCODE_DPAD_LEFT else KeyEvent.KEYCODE_DPAD_RIGHT
                repeat(kotlin.math.abs(d)) {
                    currentInputConnection?.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
                    currentInputConnection?.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
                }
            }
        }
        // Language priority shared with the app settings screen.
        @JavascriptInterface fun getOrder(): String? = SettingsStore.getOrderJson(this@ImeService)
        @JavascriptInterface fun setOrder(json: String) = SettingsStore.setOrderJson(this@ImeService, json)
        @JavascriptInterface fun getOff(): String? = SettingsStore.getOffJson(this@ImeService)
        // Synchronous theme answer read by index.html before first paint,
        // so the keyboard never flashes light in dark mode.
        @JavascriptInterface fun getTheme(): String = if (isDark()) "dark" else "light"
        @JavascriptInterface fun getKbdMode(): String = keyboardMode
        @JavascriptInterface fun showInputMethodPicker() {
            val imm = getSystemService(android.view.inputmethod.InputMethodManager::class.java)
            android.os.Handler(android.os.Looper.getMainLooper()).post { imm?.showInputMethodPicker() }
        }
        @JavascriptInterface fun setOff(json: String) = SettingsStore.setOffJson(this@ImeService, json)
        @JavascriptInterface fun getHakDialect(): String = SettingsStore.hakDialect(this@ImeService)
        @JavascriptInterface fun setHakDialect(id: String) = SettingsStore.saveHakDialect(this@ImeService, id)
        @JavascriptInterface fun getNumSelect(): Boolean = SettingsStore.numSelect(this@ImeService)
        @JavascriptInterface fun setNumSelect(on: Boolean) = SettingsStore.saveNumSelect(this@ImeService, on)
        @JavascriptInterface fun getOneHand(): String = SettingsStore.oneHand(this@ImeService)
        @JavascriptInterface fun setOneHand(mode: String) = SettingsStore.saveOneHand(this@ImeService, mode)
        @JavascriptInterface fun getOneHandWidth(): Int = SettingsStore.oneHandWidth(this@ImeService)
        @JavascriptInterface fun setOneHandWidth(width: Int) = SettingsStore.saveOneHandWidth(this@ImeService, width)
        @JavascriptInterface fun getGlide(): Boolean = SettingsStore.glide(this@ImeService)
        @JavascriptInterface fun setGlide(on: Boolean) = SettingsStore.saveGlide(this@ImeService, on)
        @JavascriptInterface fun isSensitive(): Boolean = sensitiveField
        // Explicit user action only (export learning data from the menu):
        // copy the JSON to the system clipboard so it can be saved.
        @JavascriptInterface fun copyText(text: String): Boolean = try {
            val cm = getSystemService(android.content.ClipboardManager::class.java)
            cm.setPrimaryClip(android.content.ClipData.newPlainText("IME-TW learning data", text))
            true
        } catch (e: Exception) { false }
    }

    private fun isDark(): Boolean =
        (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES

    private fun bgColor(): Int = Color.parseColor(if (isDark()) "#191c1a" else "#eef2ee")

    // Never replace the host editor with Android's fullscreen extract editor
    // in landscape; the keyboard must remain a docked, touchable IME surface.
    override fun onEvaluateFullscreenMode(): Boolean = false

    override fun onCreateInputView(): View {
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        val wv = WebView(this)
        // Paint the WebView itself the right colour before any page load,
        // so even the first frame is not a white/light flash in dark mode.
        wv.setBackgroundColor(bgColor())
        wv.settings.javaScriptEnabled = true
        wv.settings.domStorageEnabled = true // learning data stays on-device
        // Network isolation: the keyboard must never reach the network.
        // INTERNET permission exists at app level for the update checker
        // (UpdateChecker.kt, github.com only); the keyboard path is sealed
        // here: only bundled assets under appassets.androidplatform.net
        // load, every other request is answered with an empty response,
        // and navigation away from the local page is refused.
        wv.settings.allowFileAccess = false
        wv.settings.allowContentAccess = false
        wv.settings.mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
        wv.addJavascriptInterface(Bridge(), "AndroidIME")
        // Surface JavaScript failures from the bundled keyboard in CI logcat.
        // The keyboard is intentionally offline, so console diagnostics are
        // the primary way to distinguish a blank UI from a bridge/load failure.
        wv.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: android.webkit.ConsoleMessage): Boolean {
                android.util.Log.e(
                    "IME-TW-WebView",
                    "${message.message()} (${message.sourceId()}:${message.lineNumber()})"
                )
                return true
            }
        }
        wv.webViewClient = object : WebViewClient() {
            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: android.webkit.WebResourceError
            ) {
                android.util.Log.e(
                    "IME-TW-WebView",
                    "resource error ${request.url}: ${error.errorCode} ${error.description}"
                )
            }
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? {
                if (req.url.host == "appassets.androidplatform.net") {
                    return loader.shouldInterceptRequest(req.url)
                }
                // Block http/https (and anything else) from the keyboard.
                return WebResourceResponse("text/plain", "utf-8", java.io.ByteArrayInputStream(ByteArray(0)))
            }
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean =
                req.url.host != "appassets.androidplatform.net"
            override fun onPageFinished(view: WebView, url: String) {
                // evaluateJavascript before load finishes is dropped; this
                // is the reliable moment to apply dynamic colors.
                applyDynamicColors()
                applySensitive()
                webView?.evaluateJavascript(
                    "console.info('IME-TW ready ' + JSON.stringify({imeMode: document.body.classList.contains('ime-mode'), keyCount: document.querySelectorAll('#kbd .key').length, kbdChildren: document.getElementById('kbd')?.children.length, bridge: Boolean(window.AndroidIME)}));",
                    null
                )
                webView?.evaluateJavascript("window.__imeResetComposition && window.__imeResetComposition()", null)
            }
        }
        wv.loadUrl("https://appassets.androidplatform.net/assets/ime/index.html")
        webView = wv

        // Bottom spacer so the gesture bar / system menu symbols never cover
        // the space row: navigation-bar inset + breathing room, with a floor
        // for gesture-nav devices that report a tiny inset.
        val density = resources.displayMetrics.density
        val landscape = resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        val spacerBaseDp = if (landscape) 8 else 32
        val spacer = View(this).apply {
            setBackgroundColor(bgColor())
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (spacerBaseDp * density).toInt(),
            )
        }
        val root = LinearLayout(this).apply {
            setBackgroundColor(bgColor())
            orientation = LinearLayout.VERTICAL
            // The IME input frame measures this root as wrap-content. A
            // weighted WebView without a minimum could collapse to the
            // spacer height, or be remeasured on every composing-row change.
            minimumHeight = ((if (landscape) 156 else 344) * density).toInt()
            addView(wv, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f,
            ))
            addView(spacer)
        }
        root.setOnApplyWindowInsetsListener { _, insets ->
            val navBottom = if (Build.VERSION.SDK_INT >= 30) {
                insets.getInsets(WindowInsets.Type.navigationBars()).bottom
            } else {
                @Suppress("DEPRECATION") insets.systemWindowInsetBottom
            }
            val minSpacer = ((if (landscape) 8 else 32) * density).toInt()
            val extra = ((if (landscape) 4 else 12) * density).toInt()
            spacer.layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                maxOf(minSpacer, navBottom + extra),
            )
            insets
        }
        return root
    }

    override fun onStartInput(info: EditorInfo?, restarting: Boolean) {
        super.onStartInput(info, restarting)
        updateSensitive(info)
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        updateSensitive(info)
        // A newly focused field must never inherit the previous field's composition.
        webView?.evaluateJavascript("window.__imeResetComposition && window.__imeResetComposition()", null)
        // Pick up language-order changes made in the app settings screen.
        webView?.evaluateJavascript("window.__imeReloadSettings && window.__imeReloadSettings()", null)
        applyDynamicColors()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        super.onFinishInputView(finishingInput)
        currentInputConnection?.finishComposingText()
        // Do not carry a stale sensitive flag into the next field; the
        // next onStartInput(View) sets it from that field's EditorInfo.
        sensitiveField = false
        applySensitive()
    }

    private fun updateSensitive(info: EditorInfo?) {
        sensitiveField = isSensitive(info)
        applySensitive()
    }

    private fun applySensitive() {
        webView?.evaluateJavascript(
            "window.__imeSetSensitive && window.__imeSetSensitive($sensitiveField)", null,
        )
    }

    companion object {
        /** Password fields (text/visible/web/number variations) and
         *  fields flagged IME_FLAG_NO_PERSONALIZED_LEARNING are
         *  sensitive: the keyboard must not learn from them (#22). */
        fun isSensitive(info: EditorInfo?): Boolean {
            if (info == null) return false
            if (info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0) return true
            val type = info.inputType
            val variation = type and InputType.TYPE_MASK_VARIATION
            return when (type and InputType.TYPE_MASK_CLASS) {
                InputType.TYPE_CLASS_TEXT -> variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
                    variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
                    variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD
                InputType.TYPE_CLASS_NUMBER ->
                    variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD
                else -> false
            }
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        webView?.setBackgroundColor(bgColor())
        applyDynamicColors()
    }

    /** Material You: feed system dynamic colors into the keyboard CSS
     *  variables (API 31+; older devices keep the built-in palette, but
     *  still get the explicit data-theme so dark mode is right). */
    private fun applyDynamicColors() {
        val dark = isDark()
        if (Build.VERSION.SDK_INT < 31) {
            webView?.evaluateJavascript(
                "document.documentElement.dataset.theme='${if (dark) "dark" else "light"}';" +
                    "document.documentElement.style.colorScheme='${if (dark) "dark" else "light"}';",
                null,
            )
            return
        }
        fun hex(res: Int) = String.format("#%06X", 0xFFFFFF and getColor(res))
        // Every variable must be set in both modes: the IME WebView does
        // not reliably report prefers-color-scheme, so overriding only
        // backgrounds left dark text on dark keys (contrast ~1.3:1).
        val js = if (dark) """
            document.documentElement.dataset.theme='dark';
            document.documentElement.style.colorScheme='dark';
            document.documentElement.style.setProperty('--accent','${hex(android.R.color.system_accent1_200)}');
            document.documentElement.style.setProperty('--accent-fg','${hex(android.R.color.system_accent1_900)}');
            document.documentElement.style.setProperty('--accent-container','${hex(android.R.color.system_accent1_700)}');
            document.documentElement.style.setProperty('--bg','${hex(android.R.color.system_neutral1_900)}');
            document.documentElement.style.setProperty('--fg','${hex(android.R.color.system_neutral1_50)}');
            document.documentElement.style.setProperty('--muted','${hex(android.R.color.system_neutral2_200)}');
            document.documentElement.style.setProperty('--key','${hex(android.R.color.system_neutral1_800)}');
            document.documentElement.style.setProperty('--key-fn','${hex(android.R.color.system_neutral2_700)}');
            document.documentElement.style.setProperty('--key-border','${hex(android.R.color.system_neutral2_700)}');
        """ else """
            document.documentElement.dataset.theme='light';
            document.documentElement.style.colorScheme='light';
            document.documentElement.style.setProperty('--accent','${hex(android.R.color.system_accent1_600)}');
            document.documentElement.style.setProperty('--accent-fg','${hex(android.R.color.system_neutral1_50)}');
            document.documentElement.style.setProperty('--accent-container','${hex(android.R.color.system_accent1_100)}');
            document.documentElement.style.setProperty('--bg','${hex(android.R.color.system_neutral1_100)}');
            document.documentElement.style.setProperty('--fg','${hex(android.R.color.system_neutral1_900)}');
            document.documentElement.style.setProperty('--muted','${hex(android.R.color.system_neutral2_700)}');
            document.documentElement.style.setProperty('--key','${hex(android.R.color.system_neutral1_50)}');
            document.documentElement.style.setProperty('--key-fn','${hex(android.R.color.system_neutral2_100)}');
            document.documentElement.style.setProperty('--key-border','${hex(android.R.color.system_neutral2_200)}');
        """
        webView?.evaluateJavascript(js, null)
    }

    override fun onDestroy() { webView?.destroy(); super.onDestroy() }
}


class QwertyImeService : ImeService() { override val keyboardMode: String = "qwerty" }
class DachenImeService : ImeService() { override val keyboardMode: String = "dachen" }
