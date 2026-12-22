package expo.modules.blockerengine

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/**
 * Schedules a one-shot background wakeup when a timed Pause ends so the user receives a push
 * notification and active foreground apps are re-evaluated immediately.
 */
class PauseExpiryReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context?, intent: Intent?) {
    val ctx = context?.applicationContext ?: return
    val cfg = BlockerConfigStore.getConfig(ctx)
    if (!cfg.masterEnabled || cfg.pausedUntilMs <= 0L) return

    // Trigger notification & foreground re-check once pausedUntilMs has arrived
    if (System.currentTimeMillis() + 1500L >= cfg.pausedUntilMs) {
      if (BlockerConfigStore.markPauseExpiredNotifiedIfNeeded(ctx, cfg.pausedUntilMs)) {
        FocusNotificationHelper.showPauseExpiredAlert(ctx, cfg.accentColor)
        FocusAccessibilityService.recheckForegroundAfterPause()
      }
    }
  }

  companion object {
    private const val ACTION_PAUSE_EXPIRED = "expo.modules.blockerengine.ACTION_PAUSE_EXPIRED"
    private const val REQUEST_CODE = 43901

    private fun buildPendingIntent(context: Context): PendingIntent {
      val intent = Intent(context.applicationContext, PauseExpiryReceiver::class.java).apply {
        action = ACTION_PAUSE_EXPIRED
      }
      return PendingIntent.getBroadcast(
        context.applicationContext,
        REQUEST_CODE,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    fun syncAlarm(context: Context, cfg: EngineConfigNative) {
      val appCtx = context.applicationContext
      val alarmManager = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
      val pendingIntent = buildPendingIntent(appCtx)
      val now = System.currentTimeMillis()

      if (!cfg.masterEnabled || cfg.pausedUntilMs <= now) {
        try {
          alarmManager.cancel(pendingIntent)
        } catch (_: Exception) {
          // Ignore cancel error
        }
        return
      }

      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          alarmManager.setAndAllowWhileIdle(
            AlarmManager.RTC_WAKEUP,
            cfg.pausedUntilMs,
            pendingIntent
          )
        } else {
          alarmManager.set(
            AlarmManager.RTC_WAKEUP,
            cfg.pausedUntilMs,
            pendingIntent
          )
        }
      } catch (_: Exception) {
        // Fallback silently if alarm scheduling is restricted by OEM policy
      }
    }

    fun notifyIfPauseJustExpired(context: Context, cfg: EngineConfigNative, nowMs: Long = System.currentTimeMillis()) {
      if (cfg.masterEnabled && cfg.pausedUntilMs > 0L && nowMs >= cfg.pausedUntilMs) {
        if (BlockerConfigStore.markPauseExpiredNotifiedIfNeeded(context, cfg.pausedUntilMs)) {
          FocusNotificationHelper.showPauseExpiredAlert(context, cfg.accentColor)
        }
      }
    }
  }
}
