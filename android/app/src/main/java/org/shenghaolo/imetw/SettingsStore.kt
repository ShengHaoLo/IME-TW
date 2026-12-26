package org.shenghaolo.imetw

import android.content.Context
import org.json.JSONArray

/** Single source of truth for language priority, shared by the app settings
 *  screen and the IME keyboard (via the JS bridge). Values are JSON arrays of
 *  language codes, e.g. ["hak","cmn","ind","nan","eng"]. */
object SettingsStore {
    val LANGS = listOf("nan", "hak", "cmn", "ind", "eng")
    val LANG_NAME = mapOf(
        "nan" to "臺語", "hak" to "客語", "cmn" to "華語",
        "ind" to "族語", "eng" to "英語",
    )

    private fun prefs(ctx: Context) =
        ctx.getSharedPreferences("ime-tw-settings", Context.MODE_PRIVATE)

    fun getOrderJson(ctx: Context): String? = prefs(ctx).getString("order", null)
    fun getOffJson(ctx: Context): String? = prefs(ctx).getString("off", null)
    fun setOrderJson(ctx: Context, json: String) =
        prefs(ctx).edit().putString("order", json).apply()
    fun setOffJson(ctx: Context, json: String) =
        prefs(ctx).edit().putString("off", json).apply()

    private fun parse(json: String?): List<String> = try {
        val arr = JSONArray(json ?: "[]")
        (0 until arr.length()).map { arr.getString(it) }.filter { it in LANGS }
    } catch (e: Exception) { emptyList() }

    /** Saved order first, any missing languages appended in default order. */
    fun order(ctx: Context): List<String> =
        (parse(getOrderJson(ctx)) + LANGS).distinct()

    fun off(ctx: Context): List<String> =
        parse(getOffJson(ctx)).distinct().take(LANGS.size - 1)

    fun saveOrder(ctx: Context, order: List<String>) =
        setOrderJson(ctx, JSONArray(order).toString())

    fun kbdMode(ctx: Context): String = prefs(ctx).getString("kbd_mode", "qwerty") ?: "qwerty"
    fun saveKbdMode(ctx: Context, mode: String) =
        prefs(ctx).edit().putString("kbd_mode", mode).apply()

    fun saveOff(ctx: Context, off: List<String>) =
        setOffJson(ctx, JSONArray(off).toString())

    // Hakka dialect (客語腔調): one of the six MOE dialect ids, shared
    // with the keyboard menu selector (src/hakka.js).
    val HAK_DIALECTS = listOf(
        "sixian" to "四縣腔", "nan-sixian" to "南四縣腔", "hailu" to "海陸腔",
        "dapu" to "大埔腔", "raoping" to "饒平腔", "zhaoan" to "詔安腔",
    )
    fun hakDialect(ctx: Context): String =
        prefs(ctx).getString("hak_dialect", "sixian")
            ?.takeIf { id -> HAK_DIALECTS.any { it.first == id } } ?: "sixian"
    fun saveHakDialect(ctx: Context, id: String) =
        prefs(ctx).edit().putString("hak_dialect", id).apply()

    // Candidate selection keys 1-9 (#20): while composing, digits pick the
    // numbered candidate; off restores tone digits / the 大千 number row.
    fun numSelect(ctx: Context): Boolean = prefs(ctx).getBoolean("num_select", false)
    fun saveNumSelect(ctx: Context, on: Boolean) =
        prefs(ctx).edit().putBoolean("num_select", on).apply()

    // Optional QWERTY number row (#141), shared by both native IME services.
    fun numberRow(ctx: Context): Boolean = prefs(ctx).getBoolean("number_row", false)
    fun saveNumberRow(ctx: Context, on: Boolean) =
        prefs(ctx).edit().putBoolean("number_row", on).apply()

    // One-hand keyboard (#44): "off" | "left" | "right", width percent
    // 60-95. Shared with the keyboard menu (src/glide.js normalises too).
    fun oneHand(ctx: Context): String =
        prefs(ctx).getString("one_hand", "off")
            ?.takeIf { it in listOf("off", "left", "right") } ?: "off"
    fun saveOneHand(ctx: Context, mode: String) =
        prefs(ctx).edit().putString("one_hand", mode).apply()
    fun oneHandWidth(ctx: Context): Int =
        prefs(ctx).getInt("one_hand_width", 80).coerceIn(60, 95)
    fun saveOneHandWidth(ctx: Context, width: Int) =
        prefs(ctx).edit().putInt("one_hand_width", width.coerceIn(60, 95)).apply()

    // Glide (swipe) typing on letter keys (#40), on by default.
    fun glide(ctx: Context): Boolean = prefs(ctx).getBoolean("glide", true)
    fun saveGlide(ctx: Context, on: Boolean) =
        prefs(ctx).edit().putBoolean("glide", on).apply()
}
