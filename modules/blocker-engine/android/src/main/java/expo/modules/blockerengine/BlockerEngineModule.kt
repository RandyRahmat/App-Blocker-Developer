package expo.modules.blockerengine

import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import android.text.TextUtils
import android.util.Base64
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.util.concurrent.ConcurrentHashMap

class BlockerEngineModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val iconBase64Cache = ConcurrentHashMap<String, String>()

  override fun definition() = ModuleDefinition {
    Name("BlockerEngine")

    Events("onQuickAction", "onEngineEvent")

    OnCreate {
      BlockerConfigStore.eventSink = { eventName, payload ->
        sendEvent(eventName, payload)
      }
    }

    OnDestroy {
      BlockerConfigStore.eventSink = null
    }

    OnNewIntent { intent: Intent ->
      val action = intent.getStringExtra(FocusNotificationHelper.EXTRA_QUICK_ACTION)
      if (!action.isNullOrEmpty()) {
        intent.removeExtra(FocusNotificationHelper.EXTRA_QUICK_ACTION)
        sendEvent("onQuickAction", mapOf("action" to action))
      }
    }

    Function("consumePendingQuickAction") {
      val activity = appContext.currentActivity ?: return@Function null
      val intent = activity.intent ?: return@Function null
      val action = intent.getStringExtra(FocusNotificationHelper.EXTRA_QUICK_ACTION)
      if (!action.isNullOrEmpty()) {
        intent.removeExtra(FocusNotificationHelper.EXTRA_QUICK_ACTION)
        return@Function action
      }
      return@Function null
    }

    AsyncFunction("getPermissionsStatus") {
      mapOf(
        "usageAccess" to hasUsageStatsPermission(context),
        "accessibility" to isAccessibilityServiceEnabled(context),
        "overlay" to hasOverlayPermission(context),
        "notifications" to NotificationManagerCompat.from(context).areNotificationsEnabled(),
        "batteryOptimizationIgnored" to isIgnoringBatteryOptimizations(context),
        "deviceAdmin" to isDeviceAdminActive(context)
      )
    }

    AsyncFunction("openPermissionSettings") { target: String ->
      if (target == "device_admin") {
        val adminComponent = ComponentName(context, BlockerDeviceAdminReceiver::class.java)
        val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
          putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
          putExtra(
            DevicePolicyManager.EXTRA_ADD_EXPLANATION,
            context.getString(R.string.blocker_device_admin_description)
          )
        }
        return@AsyncFunction try {
          val activity = appContext.currentActivity
          if (activity != null) {
            activity.startActivity(intent)
          } else {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
          }
          true
        } catch (_: Exception) {
          false
        }
      }

      val intent = when (target) {
        "usage" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
        "accessibility" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        "overlay" -> {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Intent(
              Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
              Uri.parse("package:${context.packageName}")
            )
          } else {
            Intent(Settings.ACTION_SETTINGS)
          }
        }
        "battery" -> {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Intent(
              Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
              Uri.parse("package:${context.packageName}")
            )
          } else {
            Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
          }
        }
        "notifications" -> {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
              putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            }
          } else {
            Intent(
              Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
              Uri.parse("package:${context.packageName}")
            )
          }
        }
        else -> Intent(Settings.ACTION_SETTINGS)
      }.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }

      try {
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        val fallback = Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(fallback)
        false
      }
    }

    AsyncFunction("disableDeviceAdmin") {
      try {
        val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager
          ?: return@AsyncFunction false
        val adminComponent = ComponentName(context, BlockerDeviceAdminReceiver::class.java)
        if (dpm.isAdminActive(adminComponent)) {
          dpm.removeActiveAdmin(adminComponent)
        }
        true
      } catch (_: Exception) {
        false
      }
    }

    AsyncFunction("getInstalledApps") { includeIcons: Boolean ->
      val pm = context.packageManager
      val launchIntent = Intent(Intent.ACTION_MAIN, null).addCategory(Intent.CATEGORY_LAUNCHER)
      val activities = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(
          launchIntent,
          PackageManager.ResolveInfoFlags.of(0L)
        )
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(launchIntent, 0)
      }

      val seenPackages = HashSet<String>()
      val items = ArrayList<Map<String, Any?>>()

      for (resolveInfo in activities) {
        val pkg = resolveInfo.activityInfo?.packageName ?: continue
        if (pkg == context.packageName || !seenPackages.add(pkg)) continue

        val label = try {
          val activityLabel = resolveInfo.loadLabel(pm)?.toString()?.trim()
          if (!activityLabel.isNullOrEmpty() && activityLabel != pkg) {
            activityLabel
          } else {
            val appInfo = resolveInfo.activityInfo?.applicationInfo
            appInfo?.let { pm.getApplicationLabel(it)?.toString()?.trim() }
              .takeUnless { it.isNullOrEmpty() } ?: pkg
          }
        } catch (_: Throwable) {
          pkg
        }

        val iconUri = if (includeIcons) {
          iconBase64Cache[pkg] ?: try {
            val drawable = resolveInfo.loadIcon(pm)
            val encoded = encodeDrawableToDataUri(drawable, 72)
            if (encoded != null) {
              iconBase64Cache[pkg] = encoded
            }
            encoded
          } catch (_: Throwable) {
            null
          }
        } else {
          null
        }

        items.add(
          mapOf(
            "packageName" to pkg,
            "appName" to label,
            "iconUri" to iconUri
          )
        )
      }

      items.sortBy { (it["appName"] as? String)?.lowercase() ?: "" }
      items
    }

    AsyncFunction("resolvePackagesMeta") { packageNames: List<String> ->
      val pm = context.packageManager
      val result = ArrayList<Map<String, Any?>>()

      for (rawPkg in packageNames) {
        val pkg = rawPkg.trim()
        if (pkg.isEmpty()) continue
        try {
          val appInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getApplicationInfo(pkg, PackageManager.ApplicationInfoFlags.of(0L))
          } else {
            @Suppress("DEPRECATION")
            pm.getApplicationInfo(pkg, 0)
          }
          val label = pm.getApplicationLabel(appInfo)?.toString()?.trim()
            .takeUnless { it.isNullOrEmpty() } ?: pkg
          val iconUri = iconBase64Cache[pkg] ?: try {
            val drawable = pm.getApplicationIcon(appInfo)
            val encoded = encodeDrawableToDataUri(drawable, 72)
            if (encoded != null) {
              iconBase64Cache[pkg] = encoded
            }
            encoded
          } catch (_: Throwable) {
            null
          }

          result.add(
            mapOf(
              "packageName" to pkg,
              "appName" to label,
              "iconUri" to iconUri
            )
          )
        } catch (_: Throwable) {
          // Package uninstalled or inaccessible; skip
        }
      }

      result
    }

    AsyncFunction("syncEngineConfig") { rawConfigJson: String ->
      val parsed = BlockerConfigStore.saveConfigJson(context, rawConfigJson)
      if (parsed.masterEnabled && parsed.focusNotificationEnabled) {
        FocusNotificationHelper.show(
          context,
          parsed.focusNotificationTitle,
          parsed.focusNotificationButton,
          parsed.accentColor
        )
      } else {
        FocusNotificationHelper.dismiss(context)
      }
      true
    }

    AsyncFunction("getTodayRuntimeSnapshot") {
      val root = BlockerConfigStore.reconcileSystemUsageToday(context)
      root.toString()
    }

    AsyncFunction("showFocusNotification") { titleText: String, buttonText: String, accentColor: String? ->
      FocusNotificationHelper.show(context, titleText, buttonText, accentColor)
    }

    AsyncFunction("dismissFocusNotification") {
      FocusNotificationHelper.dismiss(context)
    }

    AsyncFunction("previewCalmShield") { appName: String, subtitle: String ->
      CalmShieldActivity.launch(
        context = context,
        packageName = "",
        appName = appName,
        reasonTitle = "Pratinjau Perisai Fokus",
        reasonSubtitle = subtitle,
        statsText = "Pratinjau tampilan layar intervensi App Blocker",
        allowExtension = false
      )
      true
    }
  }

  private fun hasUsageStatsPermission(ctx: Context): Boolean {
    return try {
      val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as? AppOpsManager ?: return false
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          ctx.packageName
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          ctx.packageName
        )
      }
      mode == AppOpsManager.MODE_ALLOWED
    } catch (_: Exception) {
      false
    }
  }

  private fun isAccessibilityServiceEnabled(ctx: Context): Boolean {
    if (FocusAccessibilityService.isServiceRunning) return true
    return try {
      val expected = ComponentName(ctx, FocusAccessibilityService::class.java)
      val enabledServices = Settings.Secure.getString(
        ctx.contentResolver,
        Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
      ) ?: return false

      val splitter = TextUtils.SimpleStringSplitter(':')
      splitter.setString(enabledServices)
      while (splitter.hasNext()) {
        val componentStr = splitter.next()
        val enabledComponent = ComponentName.unflattenFromString(componentStr)
        if (enabledComponent != null && enabledComponent == expected) {
          return true
        }
      }
      false
    } catch (_: Exception) {
      false
    }
  }

  private fun hasOverlayPermission(ctx: Context): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Settings.canDrawOverlays(ctx)
    } else {
      true
    }
  }

  private fun isIgnoringBatteryOptimizations(ctx: Context): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      val pm = ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return false
      pm.isIgnoringBatteryOptimizations(ctx.packageName)
    } else {
      true
    }
  }

  private fun isDeviceAdminActive(ctx: Context): Boolean {
    return try {
      val dpm = ctx.getSystemService(Context.DEVICE_POLICY_SERVICE) as? DevicePolicyManager
        ?: return false
      val adminComponent = ComponentName(ctx, BlockerDeviceAdminReceiver::class.java)
      dpm.isAdminActive(adminComponent)
    } catch (_: Exception) {
      false
    }
  }

  private fun encodeDrawableToDataUri(drawable: Drawable?, targetPx: Int): String? {
    if (drawable == null) return null
    val bitmap = Bitmap.createBitmap(targetPx, targetPx, Bitmap.Config.ARGB_8888)
    return try {
      val canvas = Canvas(bitmap)
      if (drawable is BitmapDrawable && drawable.bitmap != null && !drawable.bitmap.isRecycled) {
        val scaled = Bitmap.createScaledBitmap(drawable.bitmap, targetPx, targetPx, true)
        canvas.drawBitmap(scaled, 0f, 0f, null)
        if (scaled != drawable.bitmap) {
          scaled.recycle()
        }
      } else {
        drawable.setBounds(0, 0, targetPx, targetPx)
        drawable.draw(canvas)
      }
      val stream = ByteArrayOutputStream()
      bitmap.compress(Bitmap.CompressFormat.PNG, 85, stream)
      val b64 = Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
      "data:image/png;base64,$b64"
    } catch (_: Throwable) {
      null
    } finally {
      bitmap.recycle()
    }
  }
}
