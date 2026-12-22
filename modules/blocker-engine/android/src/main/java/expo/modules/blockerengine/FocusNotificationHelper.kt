package expo.modules.blockerengine

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object FocusNotificationHelper {
  const val CHANNEL_ID = "app-blocker-focus-status"
  const val ALERT_CHANNEL_ID = "app-blocker-session-alerts"
  const val NOTIFICATION_ID = 42001
  const val EXTRA_QUICK_ACTION = "app_blocker_quick_action"
  const val ACTION_QUICK_FOCUS = "quick_focus"
  private const val EPHEMERAL_ALERT_TIMEOUT_MS = 4000L

  private val mainHandler = Handler(Looper.getMainLooper())
  private val pendingAlertCancels = mutableMapOf<Int, Runnable>()

  fun ensureAlertChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      ?: return
    if (manager.getNotificationChannel(ALERT_CHANNEL_ID) != null) return

    val channel = NotificationChannel(
      ALERT_CHANNEL_ID,
      "Pengingat Batas Waktu & Perisai",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "Push notifikasi sementara (otomatis hilang) saat waktu aplikasi berakhir atau feed distraksi ditahan."
      enableVibration(true)
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  private fun scheduleAutoCancel(appContext: Context, notifId: Int, delayMs: Long) {
    synchronized(pendingAlertCancels) {
      pendingAlertCancels.remove(notifId)?.let { mainHandler.removeCallbacks(it) }
      val task = Runnable {
        synchronized(pendingAlertCancels) {
          pendingAlertCancels.remove(notifId)
        }
        try {
          NotificationManagerCompat.from(appContext).cancel(notifId)
        } catch (_: Exception) {
          // Ignore cancel failures
        }
      }
      pendingAlertCancels[notifId] = task
      mainHandler.postDelayed(task, delayMs)
    }
  }

  private fun postAlertNotification(
    context: Context,
    notifId: Int,
    title: String,
    body: String,
    accentColor: String?,
    category: String
  ) {
    ensureAlertChannel(context)

    val parsedAccentColor = try {
      if (!accentColor.isNullOrBlank()) Color.parseColor(accentColor) else Color.parseColor("#0F766E")
    } catch (_: Exception) {
      Color.parseColor("#0F766E")
    }

    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent().apply { setPackage(context.packageName) }
    launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)

    val pendingIntent = PendingIntent.getActivity(
      context,
      notifId,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val notificationIconRes = context.resources.getIdentifier(
      "notification_icon",
      "drawable",
      context.packageName
    )
    val smallIcon = when {
      notificationIconRes != 0 -> notificationIconRes
      context.applicationInfo.icon != 0 -> context.applicationInfo.icon
      else -> android.R.drawable.ic_lock_idle_alarm
    }

    val notification = NotificationCompat.Builder(context, ALERT_CHANNEL_ID)
      .setSmallIcon(smallIcon)
      .setColor(parsedAccentColor)
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setContentIntent(pendingIntent)
      .setAutoCancel(true)
      .setTimeoutAfter(EPHEMERAL_ALERT_TIMEOUT_MS)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setCategory(category)
      .build()

    try {
      NotificationManagerCompat.from(context).notify(notifId, notification)
      scheduleAutoCancel(context.applicationContext, notifId, EPHEMERAL_ALERT_TIMEOUT_MS)
    } catch (_: SecurityException) {
      // Ignore if POST_NOTIFICATIONS permission was not granted
    }
  }

  fun showSessionExpiredAlert(
    context: Context,
    packageName: String,
    appName: String,
    chosenMinutes: Int,
    accentColor: String?
  ) {
    val notifId = 43000 + (packageName.hashCode() and 0x0FFF)
    val title = "Waktu $appName Habis"
    val body = "Sesi $chosenMinutes menit yang kamu tentukan telah berakhir. Aplikasi ditutup otomatis untuk menjaga fokusmu."
    postAlertNotification(
      context = context,
      notifId = notifId,
      title = title,
      body = body,
      accentColor = accentColor,
      category = NotificationCompat.CATEGORY_REMINDER
    )
  }

  fun showSurfaceBlockedAlert(
    context: Context,
    surfaceKey: String,
    title: String,
    body: String,
    accentColor: String?
  ) {
    val notifId = 44000 + (surfaceKey.hashCode() and 0x0FFF)
    postAlertNotification(
      context = context,
      notifId = notifId,
      title = title,
      body = body,
      accentColor = accentColor,
      category = NotificationCompat.CATEGORY_STATUS
    )
  }

  fun showPauseExpiredAlert(
    context: Context,
    accentColor: String?
  ) {
    postAlertNotification(
      context = context,
      notifId = 43900,
      title = "Pause Selesai",
      body = "Perisai Fokus kini aktif kembali menjaga aplikasi, Short Feeds, dan websitemu.",
      accentColor = accentColor,
      category = NotificationCompat.CATEGORY_STATUS
    )
  }

  fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return

    val channel = NotificationChannel(
      CHANNEL_ID,
      "Status Perisai Fokus",
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      setShowBadge(false)
      enableVibration(false)
      setSound(null, null)
    }
    manager.createNotificationChannel(channel)
  }

  fun show(context: Context, titleText: String, buttonText: String, accentColor: String?) {
    ensureChannel(context)

    val parsedAccentColor = try {
      if (!accentColor.isNullOrBlank()) Color.parseColor(accentColor) else Color.parseColor("#0F766E")
    } catch (_: Exception) {
      Color.parseColor("#0F766E")
    }

    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent().apply { setPackage(context.packageName) }

    launchIntent.apply {
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(EXTRA_QUICK_ACTION, ACTION_QUICK_FOCUS)
    }

    val pendingIntent = PendingIntent.getActivity(
      context,
      NOTIFICATION_ID,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val collapsedViews = RemoteViews(context.packageName, R.layout.notification_focus_status).apply {
      setTextViewText(R.id.txt_focus_status, titleText)
      setTextViewText(R.id.btn_focus_label, buttonText)
      setInt(R.id.btn_focus_bg, "setColorFilter", parsedAccentColor)
      setOnClickPendingIntent(R.id.btn_focus_container, pendingIntent)
    }

    val expandedViews = RemoteViews(
      context.packageName,
      R.layout.notification_focus_status_expanded
    ).apply {
      setTextViewText(R.id.txt_focus_status_expanded, titleText)
      setTextViewText(R.id.btn_focus_label_expanded, buttonText)
      setInt(R.id.btn_focus_bg_expanded, "setColorFilter", parsedAccentColor)
      setOnClickPendingIntent(R.id.btn_focus_container_expanded, pendingIntent)
    }

    val notificationIconRes = context.resources.getIdentifier(
      "notification_icon",
      "drawable",
      context.packageName
    )
    val smallIcon = when {
      notificationIconRes != 0 -> notificationIconRes
      context.applicationInfo.icon != 0 -> context.applicationInfo.icon
      else -> android.R.drawable.ic_lock_idle_lock
    }

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(smallIcon)
      .setColor(parsedAccentColor)
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setCustomContentView(collapsedViews)
      .setCustomBigContentView(expandedViews)
      .setContentIntent(pendingIntent)
      .setOngoing(true)
      .setAutoCancel(false)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .build()

    try {
      NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification)
    } catch (_: SecurityException) {
      // Ignore if notification permission was revoked
    }
  }

  fun dismiss(context: Context) {
    NotificationManagerCompat.from(context).cancel(NOTIFICATION_ID)
  }
}

class BootCompletedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
      val cfg = BlockerConfigStore.getConfig(context)
      if (cfg.masterEnabled && cfg.focusNotificationEnabled) {
        FocusNotificationHelper.show(
          context,
          cfg.focusNotificationTitle,
          cfg.focusNotificationButton,
          cfg.accentColor
        )
      }
    }
  }
}
