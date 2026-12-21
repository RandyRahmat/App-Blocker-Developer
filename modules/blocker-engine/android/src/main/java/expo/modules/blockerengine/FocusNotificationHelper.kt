package expo.modules.blockerengine

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

object FocusNotificationHelper {
  const val CHANNEL_ID = "app-blocker-focus-status"
  const val NOTIFICATION_ID = 42001
  const val EXTRA_QUICK_ACTION = "app_blocker_quick_action"
  const val ACTION_QUICK_FOCUS = "quick_focus"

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
