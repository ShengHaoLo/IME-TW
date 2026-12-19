package org.shenghaolo.imetw

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Update check against the public GitHub release.
 *
 * Privacy scope (hard-coded): the ONLY network traffic is
 *  - GET https://github.com/ShengHaoLo/IME-TW/releases/download/android-latest/version.json
 *  - GET .../ime-tw.apk when the user taps download
 * No typing data, usage data, or identifiers are ever sent. The keyboard
 * itself remains fully offline; only this checker uses the network, and
 * automatic checking can be turned off in the app settings.
 */
object UpdateChecker {
    const val VERSION_URL =
        "https://github.com/ShengHaoLo/IME-TW/releases/download/android-latest/version.json"
    const val APK_URL =
        "https://github.com/ShengHaoLo/IME-TW/releases/download/android-latest/ime-tw.apk"
    private const val CHANNEL = "ime-tw-updates"
    private const val NOTIF_ID = 1001
    private const val WORK_NAME = "ime-tw-update-check"

    data class Latest(val versionCode: Long, val versionName: String)

    fun currentVersionCode(ctx: Context): Long =
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).longVersionCode

    fun currentVersionName(ctx: Context): String =
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "?"

    /** Blocking; call from a background thread. Null on any failure. */
    fun fetchLatest(): Latest? = try {
        val conn = (URL(VERSION_URL).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 10_000
            instanceFollowRedirects = true
        }
        if (conn.responseCode != 200) null else {
            val json = JSONObject(conn.inputStream.bufferedReader().readText())
            Latest(json.getLong("versionCode"), json.optString("versionName", ""))
        }
    } catch (e: Exception) {
        null
    }

    fun autoCheckEnabled(ctx: Context): Boolean =
        ctx.getSharedPreferences("ime-tw-settings", Context.MODE_PRIVATE)
            .getBoolean("auto_update_check", true)

    fun setAutoCheck(ctx: Context, enabled: Boolean) {
        ctx.getSharedPreferences("ime-tw-settings", Context.MODE_PRIVATE)
            .edit().putBoolean("auto_update_check", enabled).apply()
        if (enabled) schedule(ctx) else
            WorkManager.getInstance(ctx).cancelUniqueWork(WORK_NAME)
    }

    fun schedule(ctx: Context) {
        if (!autoCheckEnabled(ctx)) return
        val req = PeriodicWorkRequestBuilder<UpdateWorker>(1, TimeUnit.DAYS)
            .setConstraints(
                Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
            )
            .build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(
            WORK_NAME, ExistingPeriodicWorkPolicy.KEEP, req
        )
    }

    fun notifyIfNewer(ctx: Context, latest: Latest) {
        if (latest.versionCode <= currentVersionCode(ctx)) return
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CHANNEL, "IME-TW 更新", NotificationManager.IMPORTANCE_DEFAULT)
        )
        val intent = Intent(ctx, MainActivity::class.java).apply {
            putExtra("download_update", true)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            ctx, 0, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notif = NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle("IME-TW 有新版 ${latest.versionName}")
            .setContentText("點此下載並安裝更新")
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()
        try {
            nm.notify(NOTIF_ID, notif)
        } catch (e: SecurityException) {
            // POST_NOTIFICATIONS not granted; in-app check still works.
        }
    }

    /** Blocking download; call from a background thread. Null on failure. */
    fun downloadApk(ctx: Context): File? = try {
        val out = File(ctx.cacheDir, "ime-tw.apk")
        val conn = (URL(APK_URL).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15_000
            readTimeout = 30_000
            instanceFollowRedirects = true
        }
        if (conn.responseCode != 200) null else {
            conn.inputStream.use { input -> out.outputStream().use { input.copyTo(it) } }
            if (out.length() > 0) out else null
        }
    } catch (e: Exception) {
        null
    }

    fun installIntent(ctx: Context, apk: File): Intent {
        val uri: Uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.fileprovider", apk)
        return Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }
}

class UpdateWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        if (!UpdateChecker.autoCheckEnabled(applicationContext)) return Result.success()
        val latest = UpdateChecker.fetchLatest() ?: return Result.retry()
        UpdateChecker.notifyIfNewer(applicationContext, latest)
        return Result.success()
    }
}
