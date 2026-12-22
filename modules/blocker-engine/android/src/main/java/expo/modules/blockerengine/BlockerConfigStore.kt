package expo.modules.blockerengine

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.SharedPreferences
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class AppLimitRuleNative(
  val id: String,
  val packageName: String,
  val appName: String,
  val dailyLimitMinutes: Int,
  val sessionLimitMinutes: Int,
  val cooldownMinutes: Int,
  val openLimitPerDay: Int,
  val groupId: String?,
  val alwaysBlocked: Boolean = false,
  val promptOnOpen: Boolean = false,
  val isActive: Boolean
)

data class AppGroupNative(
  val id: String,
  val name: String,
  val packageNames: Set<String>,
  val dailyLimitMinutes: Int,
  val isActive: Boolean
)

data class ShortFeedRuleNative(
  val platformId: String,
  val enabled: Boolean,
  val mode: String, // "block" | "allowance"
  val allowanceMinutes: Int
)

data class FocusScheduleNative(
  val id: String,
  val title: String,
  val daysOfWeek: Set<Int>, // 0 = Sunday .. 6 = Saturday
  val startMinuteOfDay: Int,
  val endMinuteOfDay: Int,
  val blockShortFeeds: Boolean,
  val blockAllApps: Boolean = false,
  val targetPackages: Set<String>,
  val targetWebsites: Set<String> = emptySet(),
  val isActive: Boolean
)

data class WebsiteRuleNative(
  val id: String,
  val pattern: String,
  val label: String,
  val matchType: String = "domain", // "domain" | "starting" | "exact"
  val scheduleOnly: Boolean,
  val isActive: Boolean
)

data class InstagramFeaturesNative(
  val blockExplore: Boolean = false,
  val blockStories: Boolean = false,
  val blockSuggestions: Boolean = false
)

data class FacebookFeaturesNative(
  val blockStories: Boolean = false
)

data class TikTokFeaturesNative(
  val blockStories: Boolean = false
)

data class EngineConfigNative(
  val masterEnabled: Boolean = true,
  val pausedUntilMs: Long = 0L,
  val strictnessLevel: String = "mindful", // "mindful" | "friction" | "strict"
  val themeMode: String = "oled", // "light" | "dark" | "oled"
  val accentColor: String = "#14B8A6",
  val gentleReminderEnabled: Boolean = true,
  val uninstallProtectionEnabled: Boolean = false,
  val adultContentBlockEnabled: Boolean = false,
  val quickFocusUntilMs: Long = 0L,
  val quickFocusTitle: String = "Sesi Fokus Instan",
  val quickFocusStrict: Boolean = false,
  val quickFocusPackages: Set<String> = emptySet(),
  val appRules: Map<String, AppLimitRuleNative> = emptyMap(),
  val groups: List<AppGroupNative> = emptyList(),
  val shortFeedRules: Map<String, ShortFeedRuleNative> = emptyMap(),
  val instagramFeatures: InstagramFeaturesNative = InstagramFeaturesNative(),
  val facebookFeatures: FacebookFeaturesNative = FacebookFeaturesNative(),
  val tiktokFeatures: TikTokFeaturesNative = TikTokFeaturesNative(),
  val websiteRules: List<WebsiteRuleNative> = emptyList(),
  val schedules: List<FocusScheduleNative> = emptyList(),
  val focusNotificationEnabled: Boolean = false,
  val focusNotificationTitle: String = "Perisai Fokus Aktif",
  val focusNotificationButton: String = "+ Fokus"
)

object BlockerConfigStore {
  private const val PREFS_NAME = "app_blocker_engine_v1"
  private const val KEY_CONFIG_JSON = "engine_config_json"
  private const val KEY_RUNTIME_DATE = "runtime_date_iso"
  private const val KEY_RUNTIME_JSON = "runtime_state_json"
  private const val KEY_LAST_NOTIFIED_PAUSE_UNTIL = "last_notified_pause_until_ms"

  @Volatile
  private var cachedConfig: EngineConfigNative? = null

  @Volatile
  var eventSink: ((String, Map<String, Any?>) -> Unit)? = null

  private fun prefs(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun todayIso(): String {
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    return fmt.format(Date())
  }

  fun isShieldActive(
    cfg: EngineConfigNative,
    nowMs: Long = System.currentTimeMillis()
  ): Boolean {
    if (!cfg.masterEnabled) return false
    return cfg.pausedUntilMs <= 0L || nowMs >= cfg.pausedUntilMs
  }

  fun getConfig(context: Context): EngineConfigNative {
    cachedConfig?.let { return it }
    synchronized(this) {
      cachedConfig?.let { return it }
      val raw = prefs(context).getString(KEY_CONFIG_JSON, null)
      val parsed = if (!raw.isNullOrBlank()) parseConfigJson(raw) else EngineConfigNative()
      cachedConfig = parsed
      return parsed
    }
  }

  fun saveConfigJson(context: Context, rawJson: String): EngineConfigNative {
    val parsed = parseConfigJson(rawJson)
    synchronized(this) {
      cachedConfig = parsed
      prefs(context).edit().putString(KEY_CONFIG_JSON, rawJson).apply()
    }
    PauseExpiryReceiver.syncAlarm(context, parsed)
    return parsed
  }

  @Synchronized
  fun markPauseExpiredNotifiedIfNeeded(context: Context, pausedUntilMs: Long): Boolean {
    if (pausedUntilMs <= 0L) return false
    val sp = prefs(context)
    val last = sp.getLong(KEY_LAST_NOTIFIED_PAUSE_UNTIL, 0L)
    if (last == pausedUntilMs) return false
    sp.edit().putLong(KEY_LAST_NOTIFIED_PAUSE_UNTIL, pausedUntilMs).apply()
    return true
  }

  private fun parseConfigJson(raw: String): EngineConfigNative {
    return try {
      val root = JSONObject(raw)
      val appRulesMap = mutableMapOf<String, AppLimitRuleNative>()
      val rulesArr = root.optJSONArray("appRules") ?: JSONArray()
      for (i in 0 until rulesArr.length()) {
        val obj = rulesArr.optJSONObject(i) ?: continue
        val pkg = obj.optString("packageName", "").trim()
        if (pkg.isEmpty()) continue
        val rule = AppLimitRuleNative(
          id = obj.optString("id", pkg),
          packageName = pkg,
          appName = obj.optString("appName", pkg),
          dailyLimitMinutes = obj.optInt("dailyLimitMinutes", 30).coerceAtLeast(0),
          sessionLimitMinutes = obj.optInt("sessionLimitMinutes", 0).coerceAtLeast(0),
          cooldownMinutes = obj.optInt("cooldownMinutes", 0).coerceAtLeast(0),
          openLimitPerDay = obj.optInt("openLimitPerDay", 0).coerceAtLeast(0),
          groupId = obj.optString("groupId", "").takeIf { it.isNotBlank() },
          alwaysBlocked = obj.optBoolean("alwaysBlocked", false),
          promptOnOpen = obj.optBoolean("promptOnOpen", false),
          isActive = obj.optBoolean("isActive", true)
        )
        appRulesMap[pkg] = rule
      }

      val groupsList = mutableListOf<AppGroupNative>()
      val groupsArr = root.optJSONArray("groups") ?: JSONArray()
      for (i in 0 until groupsArr.length()) {
        val obj = groupsArr.optJSONObject(i) ?: continue
        val pkgs = mutableSetOf<String>()
        val pkgArr = obj.optJSONArray("packageNames") ?: JSONArray()
        for (j in 0 until pkgArr.length()) {
          val p = pkgArr.optString(j, "").trim()
          if (p.isNotEmpty()) pkgs.add(p)
        }
        groupsList.add(
          AppGroupNative(
            id = obj.optString("id", "group_$i"),
            name = obj.optString("name", "Grup Aplikasi"),
            packageNames = pkgs,
            dailyLimitMinutes = obj.optInt("dailyLimitMinutes", 45).coerceAtLeast(1),
            isActive = obj.optBoolean("isActive", true)
          )
        )
      }

      val shortMap = mutableMapOf<String, ShortFeedRuleNative>()
      val shortArr = root.optJSONArray("shortFeedRules") ?: JSONArray()
      for (i in 0 until shortArr.length()) {
        val obj = shortArr.optJSONObject(i) ?: continue
        val id = obj.optString("platformId", "").trim()
        if (id.isEmpty()) continue
        shortMap[id] = ShortFeedRuleNative(
          platformId = id,
          enabled = obj.optBoolean("enabled", false),
          mode = obj.optString("mode", "block"),
          allowanceMinutes = obj.optInt("allowanceMinutes", 10).coerceAtLeast(1)
        )
      }

      val schedulesList = mutableListOf<FocusScheduleNative>()
      val schedArr = root.optJSONArray("schedules") ?: JSONArray()
      for (i in 0 until schedArr.length()) {
        val obj = schedArr.optJSONObject(i) ?: continue
        val daysSet = mutableSetOf<Int>()
        val daysArr = obj.optJSONArray("daysOfWeek") ?: JSONArray()
        for (j in 0 until daysArr.length()) {
          daysSet.add(daysArr.optInt(j, 0))
        }
        val pkgsSet = mutableSetOf<String>()
        val tArr = obj.optJSONArray("targetPackages") ?: JSONArray()
        for (j in 0 until tArr.length()) {
          val p = tArr.optString(j, "").trim()
          if (p.isNotEmpty()) pkgsSet.add(p)
        }
        val webSet = mutableSetOf<String>()
        val wArr = obj.optJSONArray("targetWebsites") ?: JSONArray()
        for (j in 0 until wArr.length()) {
          val w = wArr.optString(j, "").trim()
          if (w.isNotEmpty()) webSet.add(w)
        }
        schedulesList.add(
          FocusScheduleNative(
            id = obj.optString("id", "sched_$i"),
            title = obj.optString("title", "Jadwal Fokus"),
            daysOfWeek = daysSet,
            startMinuteOfDay = obj.optInt("startMinuteOfDay", 540),
            endMinuteOfDay = obj.optInt("endMinuteOfDay", 1020),
            blockShortFeeds = obj.optBoolean("blockShortFeeds", true),
            blockAllApps = obj.optBoolean("blockAllApps", pkgsSet.isEmpty() && webSet.isEmpty()),
            targetPackages = pkgsSet,
            targetWebsites = webSet,
            isActive = obj.optBoolean("isActive", true)
          )
        )
      }

      val websiteRulesList = mutableListOf<WebsiteRuleNative>()
      val webArr = root.optJSONArray("websiteRules") ?: JSONArray()
      for (i in 0 until webArr.length()) {
        val obj = webArr.optJSONObject(i) ?: continue
        val pattern = obj.optString("pattern", "").trim()
        if (pattern.isEmpty()) continue
        val fallbackMatch = if (pattern.contains("/")) "starting" else "domain"
        websiteRulesList.add(
          WebsiteRuleNative(
            id = obj.optString("id", "web_$i"),
            pattern = pattern,
            label = obj.optString("label", pattern),
            matchType = obj.optString("matchType", fallbackMatch).ifBlank { fallbackMatch },
            scheduleOnly = obj.optBoolean("scheduleOnly", false),
            isActive = obj.optBoolean("isActive", true)
          )
        )
      }

      val qfPkgs = mutableSetOf<String>()
      val qfArr = root.optJSONArray("quickFocusPackages") ?: JSONArray()
      for (i in 0 until qfArr.length()) {
        val p = qfArr.optString(i, "").trim()
        if (p.isNotEmpty()) qfPkgs.add(p)
      }

      val igObj = root.optJSONObject("instagramFeatures")
      val igFeatures = if (igObj != null) {
        InstagramFeaturesNative(
          blockExplore = igObj.optBoolean("blockExplore", false),
          blockStories = igObj.optBoolean("blockStories", false),
          blockSuggestions = igObj.optBoolean("blockSuggestions", false)
        )
      } else {
        InstagramFeaturesNative()
      }

      val fbObj = root.optJSONObject("facebookFeatures")
      val fbFeatures = if (fbObj != null) {
        FacebookFeaturesNative(
          blockStories = fbObj.optBoolean("blockStories", false)
        )
      } else {
        FacebookFeaturesNative()
      }

      val ttObj = root.optJSONObject("tiktokFeatures")
      val ttFeatures = if (ttObj != null) {
        TikTokFeaturesNative(
          blockStories = ttObj.optBoolean("blockStories", false)
        )
      } else {
        TikTokFeaturesNative()
      }

      EngineConfigNative(
        masterEnabled = root.optBoolean("masterEnabled", true),
        pausedUntilMs = root.optLong("pausedUntilMs", 0L),
        strictnessLevel = root.optString("strictnessLevel", "mindful"),
        themeMode = root.optString("themeMode", "oled"),
        accentColor = root.optString("accentColor", "#14B8A6"),
        gentleReminderEnabled = root.optBoolean("gentleReminderEnabled", true),
        uninstallProtectionEnabled = root.optBoolean("uninstallProtectionEnabled", false),
        adultContentBlockEnabled = root.optBoolean("adultContentBlockEnabled", false),
        quickFocusUntilMs = root.optLong("quickFocusUntilMs", 0L),
        quickFocusTitle = root.optString("quickFocusTitle", "Sesi Fokus Instan"),
        quickFocusStrict = root.optBoolean("quickFocusStrict", false),
        quickFocusPackages = qfPkgs,
        appRules = appRulesMap,
        groups = groupsList,
        shortFeedRules = shortMap,
        instagramFeatures = igFeatures,
        facebookFeatures = fbFeatures,
        tiktokFeatures = ttFeatures,
        websiteRules = websiteRulesList,
        schedules = schedulesList,
        focusNotificationEnabled = root.optBoolean("focusNotificationEnabled", false),
        focusNotificationTitle = root.optString("focusNotificationTitle", "Perisai Fokus Aktif"),
        focusNotificationButton = root.optString("focusNotificationButton", "+ Fokus")
      )
    } catch (_: Exception) {
      EngineConfigNative()
    }
  }

  @Synchronized
  private fun loadRuntimeJson(context: Context): JSONObject {
    val sp = prefs(context)
    val today = todayIso()
    val savedDate = sp.getString(KEY_RUNTIME_DATE, null)
    if (savedDate != today) {
      val fresh = JSONObject().apply {
        put("date", today)
        put("usageSeconds", JSONObject())
        put("openCounts", JSONObject())
        put("cooldownUntil", JSONObject())
        put("extensionMinutes", JSONObject())
        put("tempExtensionUntil", JSONObject())
        put("shortBlocked", JSONObject())
        put("shortSeconds", JSONObject())
        put("websiteBlocked", JSONObject())
        put("featureBlocked", JSONObject())
        put("appBlocked", JSONObject())
        put("interventions", 0)
      }
      sp.edit()
        .putString(KEY_RUNTIME_DATE, today)
        .putString(KEY_RUNTIME_JSON, fresh.toString())
        .apply()
      return fresh
    }
    val raw = sp.getString(KEY_RUNTIME_JSON, null)
    return if (!raw.isNullOrBlank()) {
      try {
        JSONObject(raw)
      } catch (_: Exception) {
        JSONObject()
      }
    } else {
      JSONObject()
    }
  }

  @Synchronized
  private fun saveRuntimeJson(context: Context, obj: JSONObject) {
    val today = todayIso()
    obj.put("date", today)
    prefs(context).edit()
      .putString(KEY_RUNTIME_DATE, today)
      .putString(KEY_RUNTIME_JSON, obj.toString())
      .apply()
  }

  @Synchronized
  fun addUsageSeconds(context: Context, packageName: String, deltaSeconds: Int): Int {
    val root = loadRuntimeJson(context)
    val usage = root.optJSONObject("usageSeconds") ?: JSONObject().also { root.put("usageSeconds", it) }
    val next = (usage.optInt(packageName, 0) + deltaSeconds).coerceAtLeast(0)
    usage.put(packageName, next)
    saveRuntimeJson(context, root)
    return next
  }

  @Synchronized
  fun getUsageSeconds(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("usageSeconds")?.optInt(packageName, 0) ?: 0
  }

  @Synchronized
  fun getGroupUsageSeconds(context: Context, packages: Set<String>): Int {
    val root = loadRuntimeJson(context)
    val usage = root.optJSONObject("usageSeconds") ?: return 0
    var total = 0
    for (pkg in packages) {
      total += usage.optInt(pkg, 0)
    }
    return total
  }

  @Synchronized
  fun incrementOpenCount(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    val opens = root.optJSONObject("openCounts") ?: JSONObject().also { root.put("openCounts", it) }
    val next = opens.optInt(packageName, 0) + 1
    opens.put(packageName, next)
    saveRuntimeJson(context, root)
    return next
  }

  @Synchronized
  fun getOpenCount(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("openCounts")?.optInt(packageName, 0) ?: 0
  }

  @Synchronized
  fun setCooldownUntil(context: Context, packageName: String, untilMs: Long) {
    val root = loadRuntimeJson(context)
    val cd = root.optJSONObject("cooldownUntil") ?: JSONObject().also { root.put("cooldownUntil", it) }
    cd.put(packageName, untilMs)
    saveRuntimeJson(context, root)
  }

  @Synchronized
  fun getCooldownUntil(context: Context, packageName: String): Long {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("cooldownUntil")?.optLong(packageName, 0L) ?: 0L
  }

  @Synchronized
  fun grantEmergencyExtensionMinutes(context: Context, packageName: String, extraMinutes: Int) {
    val root = loadRuntimeJson(context)
    val ext = root.optJSONObject("extensionMinutes") ?: JSONObject().also { root.put("extensionMinutes", it) }
    val next = ext.optInt(packageName, 0) + extraMinutes
    ext.put(packageName, next)
    // Grant a real temporary pass for extraMinutes regardless of prior usage reconciliations
    val tempUntil = root.optJSONObject("tempExtensionUntil")
      ?: JSONObject().also { root.put("tempExtensionUntil", it) }
    tempUntil.put(packageName, System.currentTimeMillis() + extraMinutes * 60_000L)
    // Also clear any active session cooldown for this package so user can finish urgent task
    root.optJSONObject("cooldownUntil")?.remove(packageName)
    saveRuntimeJson(context, root)
    emitEvent(
      "onEngineEvent",
      mapOf(
        "type" to "extension_granted",
        "packageName" to packageName,
        "extraMinutes" to extraMinutes
      )
    )
  }

  @Synchronized
  fun getTempExtensionUntilMs(context: Context, packageName: String): Long {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("tempExtensionUntil")?.optLong(packageName, 0L) ?: 0L
  }

  @Synchronized
  fun getExtensionMinutes(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("extensionMinutes")?.optInt(packageName, 0) ?: 0
  }

  @Synchronized
  fun grantIntendedSessionPass(context: Context, packageName: String, minutes: Int) {
    val safeMin = minutes.coerceIn(1, 180)
    val root = loadRuntimeJson(context)
    val untilObj = root.optJSONObject("intendedPassUntil")
      ?: JSONObject().also { root.put("intendedPassUntil", it) }
    val minObj = root.optJSONObject("intendedPassMinutes")
      ?: JSONObject().also { root.put("intendedPassMinutes", it) }
    untilObj.put(packageName, System.currentTimeMillis() + safeMin * 60_000L)
    minObj.put(packageName, safeMin)
    saveRuntimeJson(context, root)
  }

  @Synchronized
  fun getIntendedSessionUntilMs(context: Context, packageName: String): Long {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("intendedPassUntil")?.optLong(packageName, 0L) ?: 0L
  }

  @Synchronized
  fun getIntendedSessionMinutes(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("intendedPassMinutes")?.optInt(packageName, 0) ?: 0
  }

  @Synchronized
  fun clearIntendedSessionPass(context: Context, packageName: String) {
    val root = loadRuntimeJson(context)
    root.optJSONObject("intendedPassUntil")?.remove(packageName)
    root.optJSONObject("intendedPassMinutes")?.remove(packageName)
    saveRuntimeJson(context, root)
  }

  @Synchronized
  fun incrementShortFeedBlocked(context: Context, platformId: String): Int {
    val root = loadRuntimeJson(context)
    val sb = root.optJSONObject("shortBlocked") ?: JSONObject().also { root.put("shortBlocked", it) }
    val next = sb.optInt(platformId, 0) + 1
    sb.put(platformId, next)
    root.put("interventions", root.optInt("interventions", 0) + 1)
    saveRuntimeJson(context, root)
    emitEvent(
      "onEngineEvent",
      mapOf(
        "type" to "short_feed_blocked",
        "platformId" to platformId,
        "count" to next
      )
    )
    return next
  }

  @Synchronized
  fun incrementWebsiteBlocked(context: Context, pattern: String): Int {
    val root = loadRuntimeJson(context)
    val wb = root.optJSONObject("websiteBlocked") ?: JSONObject().also { root.put("websiteBlocked", it) }
    val next = wb.optInt(pattern, 0) + 1
    wb.put(pattern, next)
    root.put("interventions", root.optInt("interventions", 0) + 1)
    saveRuntimeJson(context, root)
    emitEvent(
      "onEngineEvent",
      mapOf(
        "type" to "website_blocked",
        "pattern" to pattern,
        "count" to next
      )
    )
    return next
  }

  @Synchronized
  fun incrementFeatureBlocked(context: Context, featureId: String): Int {
    val root = loadRuntimeJson(context)
    val fb = root.optJSONObject("featureBlocked") ?: JSONObject().also { root.put("featureBlocked", it) }
    val next = fb.optInt(featureId, 0) + 1
    fb.put(featureId, next)
    root.put("interventions", root.optInt("interventions", 0) + 1)
    saveRuntimeJson(context, root)
    emitEvent(
      "onEngineEvent",
      mapOf(
        "type" to "feature_blocked",
        "featureId" to featureId,
        "count" to next
      )
    )
    return next
  }

  @Synchronized
  fun addShortFeedSeconds(context: Context, platformId: String, deltaSeconds: Int): Int {
    val root = loadRuntimeJson(context)
    val ss = root.optJSONObject("shortSeconds") ?: JSONObject().also { root.put("shortSeconds", it) }
    val next = (ss.optInt(platformId, 0) + deltaSeconds).coerceAtLeast(0)
    ss.put(platformId, next)
    saveRuntimeJson(context, root)
    return next
  }

  @Synchronized
  fun getShortFeedSeconds(context: Context, platformId: String): Int {
    val root = loadRuntimeJson(context)
    return root.optJSONObject("shortSeconds")?.optInt(platformId, 0) ?: 0
  }

  @Synchronized
  fun incrementAppBlocked(context: Context, packageName: String): Int {
    val root = loadRuntimeJson(context)
    val ab = root.optJSONObject("appBlocked") ?: JSONObject().also { root.put("appBlocked", it) }
    val next = ab.optInt(packageName, 0) + 1
    ab.put(packageName, next)
    root.put("interventions", root.optInt("interventions", 0) + 1)
    saveRuntimeJson(context, root)
    emitEvent(
      "onEngineEvent",
      mapOf(
        "type" to "app_blocked",
        "packageName" to packageName,
        "count" to next
      )
    )
    return next
  }

  @Synchronized
  fun incrementInterventions(context: Context) {
    val root = loadRuntimeJson(context)
    root.put("interventions", root.optInt("interventions", 0) + 1)
    saveRuntimeJson(context, root)
  }

  @Synchronized
  fun reconcileSystemUsageToday(context: Context): JSONObject {
    val root = loadRuntimeJson(context)
    try {
      val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as? UsageStatsManager
      if (usm != null) {
        val cal = Calendar.getInstance().apply {
          set(Calendar.HOUR_OF_DAY, 0)
          set(Calendar.MINUTE, 0)
          set(Calendar.SECOND, 0)
          set(Calendar.MILLISECOND, 0)
        }
        val startMs = cal.timeInMillis
        val nowMs = System.currentTimeMillis()
        val usage = root.optJSONObject("usageSeconds") ?: JSONObject().also { root.put("usageSeconds", it) }

        val events = usm.queryEvents(startMs, nowMs)
        val activeStartByPkg = mutableMapOf<String, Long>()
        val foregroundMsByPkg = mutableMapOf<String, Long>()
        val ev = UsageEvents.Event()

        while (events.hasNextEvent()) {
          events.getNextEvent(ev)
          val pkg = ev.packageName ?: continue
          val eventType = ev.eventType
          val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            eventType == UsageEvents.Event.ACTIVITY_RESUMED ||
              @Suppress("DEPRECATION")
              eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
          } else {
            @Suppress("DEPRECATION")
            eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
          }
          val isPaused = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            eventType == UsageEvents.Event.ACTIVITY_PAUSED ||
              eventType == UsageEvents.Event.ACTIVITY_STOPPED ||
              @Suppress("DEPRECATION")
              eventType == UsageEvents.Event.MOVE_TO_BACKGROUND
          } else {
            @Suppress("DEPRECATION")
            eventType == UsageEvents.Event.MOVE_TO_BACKGROUND
          }

          if (isResumed) {
            if (!activeStartByPkg.containsKey(pkg)) {
              activeStartByPkg[pkg] = ev.timeStamp.coerceAtLeast(startMs)
            }
          } else if (isPaused) {
            val startedAt = activeStartByPkg.remove(pkg)
            if (startedAt != null && ev.timeStamp > startedAt) {
              foregroundMsByPkg[pkg] = (foregroundMsByPkg[pkg] ?: 0L) + (ev.timeStamp - startedAt)
            }
          }
        }

        for ((pkg, startedAt) in activeStartByPkg) {
          if (nowMs > startedAt) {
            foregroundMsByPkg[pkg] = (foregroundMsByPkg[pkg] ?: 0L) + (nowMs - startedAt)
          }
        }

        for ((pkg, fgMs) in foregroundMsByPkg) {
          val sysSec = (fgMs / 1000L).toInt()
          if (sysSec > 0) {
            val current = usage.optInt(pkg, 0)
            if (sysSec > current) {
              usage.put(pkg, sysSec)
            }
          }
        }
        saveRuntimeJson(context, root)
      }
    } catch (_: Exception) {
      // Ignore if PACKAGE_USAGE_STATS is not granted yet
    }
    return root
  }

  fun emitEvent(name: String, payload: Map<String, Any?>) {
    try {
      eventSink?.invoke(name, payload)
    } catch (_: Exception) {
      // Ignore if React context is sleeping
    }
  }
}
