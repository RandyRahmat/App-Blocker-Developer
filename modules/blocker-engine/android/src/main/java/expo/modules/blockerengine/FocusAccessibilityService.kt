package expo.modules.blockerengine

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import java.util.Calendar

/**
 * Battery-friendly, event-driven Android AccessibilityService that powers:
 * 1) Real-time foreground app quota, continuous session limits, cooldowns, and focus schedules.
 * 2) Scoped, throttled Short-Feed detection (Instagram Reels, YouTube Shorts, TikTok, Facebook Reels)
 *    with post-action verification and CalmShield fallback.
 */
class FocusAccessibilityService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private var activeForegroundPackage: String? = null
  private var currentSessionSeconds = 0
  private var warned2MinForPkg: String? = null
  private var warned30SecForPkg: String? = null
  private var lastShortInspectAtMs = 0L
  private var lastShortBackActionAtMs = 0L
  private var lastWebsiteInspectAtMs = 0L
  private var lastWebsiteBlockAtMs = 0L
  private var lastShieldLaunchAtMs = 0L
  private var lastUsageReconcileAtMs = 0L
  private var activeShortFeedPlatform: String? = null
  private var pendingShortInspectRunnable: Runnable? = null
  private var pendingShortVerifyRunnable: Runnable? = null
  private var tickerRunning = false

  private var cachedLauncherPackage: String? = null
  private var cachedLauncherAtMs = 0L
  private var cachedImePackages: Set<String> = emptySet()
  private var cachedImeAtMs = 0L

  private val ignoredSystemPackages = mutableSetOf(
    "com.android.systemui",
    "com.google.android.permissioncontroller",
    "com.android.permissioncontroller",
    "com.android.settings"
  )

  private val screenOffReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
      if (intent?.action == Intent.ACTION_SCREEN_OFF) {
        stopSessionTicker()
        cancelPendingShortInspect()
        cancelPendingShortVerify()
        activeForegroundPackage = null
        activeShortFeedPlatform = null
        currentSessionSeconds = 0
      }
    }
  }

  private val sessionTicker = object : Runnable {
    override fun run() {
      val pkg = activeForegroundPackage
      if (pkg.isNullOrEmpty() || !isScreenInteractive()) {
        tickerRunning = false
        return
      }

      val cfg = BlockerConfigStore.getConfig(this@FocusAccessibilityService)
      if (!cfg.masterEnabled) {
        tickerRunning = false
        return
      }

      val usedTotalSeconds = BlockerConfigStore.addUsageSeconds(
        this@FocusAccessibilityService,
        pkg,
        1
      )
      currentSessionSeconds += 1

      // Track micro-allowance seconds if user is currently watching an allowed Short Feed
      val sfPlatform = activeShortFeedPlatform
      if (sfPlatform != null) {
        val sfRule = cfg.shortFeedRules[sfPlatform]
        if (sfRule != null && sfRule.enabled && sfRule.mode == "allowance") {
          val sfSec = BlockerConfigStore.addShortFeedSeconds(
            this@FocusAccessibilityService,
            sfPlatform,
            1
          )
          if (sfSec >= sfRule.allowanceMinutes * 60) {
            enforceShortFeedIntervention(pkg, sfPlatform, cfg, isAllowanceExhausted = true)
          }
        }
      }

      evaluateAndEnforceAppLimits(pkg, usedTotalSeconds, cfg, isNewOpen = false)

      if (tickerRunning) {
        handler.postDelayed(this, 1000L)
      }
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    isServiceRunning = true
    try {
      registerReceiver(screenOffReceiver, IntentFilter(Intent.ACTION_SCREEN_OFF))
    } catch (_: Exception) {
      // Ignore receiver registration error
    }
    maybeReconcileUsageStats(force = true)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    val ev = event ?: return
    val pkg = ev.packageName?.toString() ?: return
    if (pkg.isBlank()) return

    val cfg = BlockerConfigStore.getConfig(this)
    if (!cfg.masterEnabled) {
      stopSessionTicker()
      cancelPendingShortInspect()
      cancelPendingShortVerify()
      return
    }

    if (ev.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      if (shouldIgnorePackage(pkg)) {
        if (!isInputMethodPackage(pkg)) {
          // Switched to launcher, system UI, or App Blocker / CalmShield -> pause session timer
          stopSessionTicker()
          cancelPendingShortInspect()
          cancelPendingShortVerify()
          activeForegroundPackage = null
          activeShortFeedPlatform = null
          currentSessionSeconds = 0
        }
        return
      }

      val isNewForegroundSwitch = pkg != activeForegroundPackage
      if (isNewForegroundSwitch) {
        handleForegroundPackageActivated(pkg, cfg, countAsNewOpen = true)
        if (!tickerRunning && activeForegroundPackage == null) {
          return
        }
      }
    }

    if (shouldIgnorePackage(pkg)) return

    // Recover foreground tracking if a transient system overlay (e.g., volume bar / notification shade)
    // previously cleared activeForegroundPackage and the underlying app resumed without TYPE_WINDOW_STATE_CHANGED.
    if (activeForegroundPackage == null) {
      val activeWindowPkg = rootInActiveWindow?.packageName?.toString()
      if (activeWindowPkg == pkg) {
        handleForegroundPackageActivated(pkg, cfg, countAsNewOpen = false)
        if (activeForegroundPackage == null) {
          return
        }
      }
    }

    // Scoped Short-Feed Inspection (runs ONLY on Instagram, YouTube, TikTok, Facebook)
    val candidatePlatform = ShortFeedDetector.resolveTargetPlatformForPackage(pkg)
    if (candidatePlatform != null) {
      val now = System.currentTimeMillis()
      val elapsed = now - lastShortInspectAtMs
      if (elapsed >= 180L) {
        lastShortInspectAtMs = now
        cancelPendingShortInspect()
        inspectShortFeedForPackage(pkg, candidatePlatform, cfg, ev.source)
      } else {
        scheduleTrailingShortInspect(pkg, candidatePlatform, (180L - elapsed).coerceAtLeast(40L))
      }
    }

    // Scoped Browser URL / Website Inspection (supports curated + dynamically discovered browsers)
    if (WebsiteBlockerDetector.isBrowserPackage(this, pkg)) {
      val now = System.currentTimeMillis()
      if (now - lastWebsiteInspectAtMs >= 220L) {
        lastWebsiteInspectAtMs = now
        inspectBrowserWebsite(pkg, cfg, ev.source)
      }
    }
  }

  private fun handleForegroundPackageActivated(
    pkg: String,
    cfg: EngineConfigNative,
    countAsNewOpen: Boolean
  ) {
    maybeReconcileUsageStats(force = false)

    activeForegroundPackage = pkg
    activeShortFeedPlatform = null
    cancelPendingShortInspect()
    cancelPendingShortVerify()
    currentSessionSeconds = 0
    warned2MinForPkg = null
    warned30SecForPkg = null

    val opensToday = if (countAsNewOpen) {
      BlockerConfigStore.incrementOpenCount(this, pkg)
    } else {
      BlockerConfigStore.getOpenCount(this, pkg)
    }
    val usedSec = BlockerConfigStore.getUsageSeconds(this, pkg)

    val blockedImmediately = evaluateAndEnforceAppLimits(
      pkg,
      usedSec,
      cfg,
      isNewOpen = countAsNewOpen,
      knownOpenCount = opensToday
    )
    if (blockedImmediately) {
      stopSessionTicker()
      return
    }

    if (shouldTrackTickerForPackage(pkg, cfg)) {
      startSessionTicker()
    } else {
      stopSessionTicker()
    }
  }

  private fun maybeReconcileUsageStats(force: Boolean) {
    val now = System.currentTimeMillis()
    if (!force && now - lastUsageReconcileAtMs < 30_000L) return
    lastUsageReconcileAtMs = now
    BlockerConfigStore.reconcileSystemUsageToday(this)
  }

  private fun scheduleTrailingShortInspect(
    pkg: String,
    candidatePlatform: String,
    delayMs: Long
  ) {
    cancelPendingShortInspect()
    val runnable = Runnable {
      pendingShortInspectRunnable = null
      if (activeForegroundPackage != null && activeForegroundPackage != pkg) return@Runnable
      val latestCfg = BlockerConfigStore.getConfig(this)
      if (!latestCfg.masterEnabled) return@Runnable
      lastShortInspectAtMs = System.currentTimeMillis()
      inspectShortFeedForPackage(pkg, candidatePlatform, latestCfg, null)
    }
    pendingShortInspectRunnable = runnable
    handler.postDelayed(runnable, delayMs)
  }

  private fun cancelPendingShortInspect() {
    pendingShortInspectRunnable?.let { handler.removeCallbacks(it) }
    pendingShortInspectRunnable = null
  }

  private fun cancelPendingShortVerify() {
    pendingShortVerifyRunnable?.let { handler.removeCallbacks(it) }
    pendingShortVerifyRunnable = null
  }

  private fun resolveWindowRootForPackage(
    pkg: String,
    fallbackSource: AccessibilityNodeInfo?
  ): AccessibilityNodeInfo? {
    val active = rootInActiveWindow
    if (active != null && active.packageName?.toString() == pkg) {
      return active
    }
    try {
      for (win in windows) {
        val winRoot = win.root
        if (winRoot != null && winRoot.packageName?.toString() == pkg) {
          return winRoot
        }
      }
    } catch (_: Exception) {
      // Ignore if interactive windows cannot be enumerated
    }
    if (fallbackSource != null && fallbackSource.packageName?.toString() == pkg) {
      return fallbackSource
    }
    return active
  }

  private fun inspectBrowserWebsite(
    pkg: String,
    cfg: EngineConfigNative,
    eventSource: AccessibilityNodeInfo?
  ) {
    val activeSchedules = findActiveSchedules(cfg)
    val hasActiveSchedule = activeSchedules.isNotEmpty()
    val activeScheduleBlocksShorts = activeSchedules.any { it.blockShortFeeds }
    val quickFocusActive = cfg.quickFocusUntilMs > System.currentTimeMillis()
    val hasActiveWebsiteRules = cfg.websiteRules.any {
      it.isActive && (!it.scheduleOnly || quickFocusActive || hasActiveSchedule)
    }
    val hasActiveBrowserShortShield =
      quickFocusActive ||
        activeScheduleBlocksShorts ||
        cfg.shortFeedRules.values.any { it.enabled && it.mode == "block" }

    if (!hasActiveWebsiteRules && !hasActiveBrowserShortShield) return

    val windowRoot = resolveWindowRootForPackage(pkg, eventSource)
    val loadedUrl = WebsiteBlockerDetector.extractAddressBarUrl(pkg, windowRoot) ?: return
    val now = System.currentTimeMillis()

    // 1. Check explicit user Website Rules first
    val matchedRule = cfg.websiteRules.firstOrNull { rule ->
      rule.isActive &&
        (!rule.scheduleOnly || quickFocusActive || hasActiveSchedule) &&
        WebsiteBlockerDetector.matchesPattern(loadedUrl, rule.pattern)
    }

    if (matchedRule != null) {
      if (now - lastWebsiteBlockAtMs < 1100L) return
      lastWebsiteBlockAtMs = now

      val blockedCount = BlockerConfigStore.incrementWebsiteBlocked(this, matchedRule.pattern)
      performGlobalAction(GLOBAL_ACTION_BACK)
      launchShield(
        pkg = pkg,
        appName = matchedRule.label.ifBlank { matchedRule.pattern },
        reasonTitle = "Situs Dibatasi",
        reasonSubtitle = "Akses ke ${matchedRule.pattern} ditahan agar fokusmu tidak terganggu.",
        statsText = "Ditahan ${blockedCount}× hari ini",
        allowExtension = false
      )
      return
    }

    // 2. Prevent Short-Feed bypass inside mobile browsers
    val browserShortPlatform = WebsiteBlockerDetector.matchBrowserShortFeedPlatform(loadedUrl)
    if (browserShortPlatform != null) {
      val sfRule = cfg.shortFeedRules[browserShortPlatform]
      val shouldBlockShort =
        quickFocusActive ||
          activeScheduleBlocksShorts ||
          (sfRule != null && sfRule.enabled && sfRule.mode == "block")

      if (shouldBlockShort) {
        if (now - lastWebsiteBlockAtMs < 1100L) return
        lastWebsiteBlockAtMs = now
        val blockedCount = BlockerConfigStore.incrementShortFeedBlocked(this, browserShortPlatform)
        performGlobalAction(GLOBAL_ACTION_BACK)
        launchShield(
          pkg = pkg,
          appName = shortFeedLabel(browserShortPlatform),
          reasonTitle = "Short Feed Dinonaktifkan",
          reasonSubtitle = "Akses Short Feed lewat browser ditahan agar fokusmu tetap terjaga.",
          statsText = "Ditahan ${blockedCount}× hari ini",
          allowExtension = false
        )
      }
    }
  }

  private fun inspectShortFeedForPackage(
    pkg: String,
    candidatePlatform: String,
    cfg: EngineConfigNative,
    eventSource: AccessibilityNodeInfo?
  ) {
    val activeScheduleBlocksShorts = findActiveSchedules(cfg).any { it.blockShortFeeds }
    val quickFocusActive = cfg.quickFocusUntilMs > System.currentTimeMillis()
    val sfRule = cfg.shortFeedRules[candidatePlatform]

    val shouldMonitor =
      (sfRule != null && sfRule.enabled) || activeScheduleBlocksShorts || quickFocusActive
    if (!shouldMonitor) {
      activeShortFeedPlatform = null
      return
    }

    val windowRoot = resolveWindowRootForPackage(pkg, eventSource)
    val detected = ShortFeedDetector.detectActiveShortFeed(pkg, windowRoot, eventSource)
    activeShortFeedPlatform = detected
    if (detected == null) return

    val forceBlockNow =
      quickFocusActive ||
        activeScheduleBlocksShorts ||
        sfRule?.mode == "block"

    if (forceBlockNow) {
      enforceShortFeedIntervention(pkg, detected, cfg, isAllowanceExhausted = false)
      return
    }

    if (sfRule != null && sfRule.mode == "allowance") {
      val watchedSec = BlockerConfigStore.getShortFeedSeconds(this, detected)
      if (watchedSec >= sfRule.allowanceMinutes * 60) {
        enforceShortFeedIntervention(pkg, detected, cfg, isAllowanceExhausted = true)
      } else if (!tickerRunning) {
        startSessionTicker()
      }
    }
  }

  private fun shortFeedLabel(platformId: String): String {
    return when (platformId) {
      ShortFeedDetector.PLATFORM_INSTAGRAM_REELS -> "Instagram Reels"
      ShortFeedDetector.PLATFORM_YOUTUBE_SHORTS -> "YouTube Shorts"
      ShortFeedDetector.PLATFORM_FACEBOOK_REELS -> "Facebook Reels"
      ShortFeedDetector.PLATFORM_TIKTOK -> "TikTok Short Feed"
      ShortFeedDetector.PLATFORM_DOUYIN -> "Douyin Short Feed"
      ShortFeedDetector.PLATFORM_X_REELS -> "X (Twitter) Videos"
      else -> "Short Feed"
    }
  }

  private fun enforceShortFeedIntervention(
    pkg: String,
    platformId: String,
    cfg: EngineConfigNative,
    isAllowanceExhausted: Boolean
  ) {
    val now = System.currentTimeMillis()
    if (now - lastShortBackActionAtMs < 900L) return
    lastShortBackActionAtMs = now

    val blockedCount = BlockerConfigStore.incrementShortFeedBlocked(this, platformId)
    activeShortFeedPlatform = null

    if (platformId == ShortFeedDetector.PLATFORM_TIKTOK || platformId == ShortFeedDetector.PLATFORM_DOUYIN) {
      launchShield(
        pkg = pkg,
        appName = shortFeedLabel(platformId),
        reasonTitle = if (isAllowanceExhausted) "Kuota Short Feed Habis" else "Short Feed Dinonaktifkan",
        reasonSubtitle = "Perisai Short Feed aktif agar waktumu tidak tersedot scroll tanpa ujung.",
        statsText = "Ditahan ${blockedCount}× hari ini",
        allowExtension = false
      )
      return
    }

    // For Instagram Reels, YouTube Shorts, and Facebook Reels:
    // Prefer clicking the visible Home/Feed tab (so switching away from Reels/Shorts tabs never exits the app).
    // Fall back to a single GLOBAL_ACTION_BACK when in a full-screen viewer without a bottom tab bar.
    val root = resolveWindowRootForPackage(pkg, null)
    val homeTab = ShortFeedDetector.findSafeHomeTabNode(pkg, root)
    val clickedHome = homeTab?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
    if (!clickedHome) {
      performGlobalAction(GLOBAL_ACTION_BACK)
    }

    val label = shortFeedLabel(platformId)
    val msg = if (isAllowanceExhausted) {
      "Kuota $label hari ini sudah habis • Fokus tetap terjaga"
    } else {
      "$label ditahan (${blockedCount}× hari ini) • Fokus tetap terjaga"
    }
    Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()

    scheduleShortFeedExitVerification(pkg, platformId, isAllowanceExhausted, blockedCount)
  }

  private fun scheduleShortFeedExitVerification(
    pkg: String,
    platformId: String,
    isAllowanceExhausted: Boolean,
    blockedCount: Int
  ) {
    cancelPendingShortVerify()
    val runnable = Runnable {
      pendingShortVerifyRunnable = null
      val latestCfg = BlockerConfigStore.getConfig(this)
      if (!latestCfg.masterEnabled) return@Runnable
      val activeWinPkg = rootInActiveWindow?.packageName?.toString()
      if (activeWinPkg != null && activeWinPkg != pkg) return@Runnable

      val root = resolveWindowRootForPackage(pkg, null)
      val stillInShortFeed = ShortFeedDetector.detectActiveShortFeed(pkg, root, null)
      if (stillInShortFeed == null) return@Runnable

      // Try Home tab once more if visible; never send a 2nd blind BACK (which could exit Home to Launcher).
      val homeTab = ShortFeedDetector.findSafeHomeTabNode(pkg, root)
      if (homeTab?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true) {
        return@Runnable
      }

      // Fallback: if the app refused to leave Reels/Shorts, enforce CalmShield cleanly.
      launchShield(
        pkg = pkg,
        appName = shortFeedLabel(platformId),
        reasonTitle = if (isAllowanceExhausted) "Kuota Short Feed Habis" else "Short Feed Dinonaktifkan",
        reasonSubtitle = "Perisai menahan ${shortFeedLabel(platformId)} agar waktumu tetap terjaga.",
        statsText = "Ditahan ${blockedCount}× hari ini",
        allowExtension = false
      )
    }
    pendingShortVerifyRunnable = runnable
    handler.postDelayed(runnable, 450L)
  }

  private fun evaluateAndEnforceAppLimits(
    pkg: String,
    usedSeconds: Int,
    cfg: EngineConfigNative,
    isNewOpen: Boolean,
    knownOpenCount: Int? = null
  ): Boolean {
    val now = System.currentTimeMillis()
    val rule = cfg.appRules[pkg]?.takeIf { it.isActive }
    val appLabel = rule?.appName ?: resolveAppLabel(pkg)
    val opensToday = knownOpenCount ?: BlockerConfigStore.getOpenCount(this, pkg)
    val extensionMin = BlockerConfigStore.getExtensionMinutes(this, pkg)
    val tempExtensionActive = BlockerConfigStore.getTempExtensionUntilMs(this, pkg) > now

    // 1. Quick Focus Session
    if (cfg.quickFocusUntilMs > now) {
      val targeted =
        (cfg.quickFocusPackages.isEmpty() && rule != null) ||
          (pkg in cfg.quickFocusPackages)
      if (targeted && (cfg.quickFocusStrict || !tempExtensionActive)) {
        val remMin = ((cfg.quickFocusUntilMs - now) / 60000L).coerceAtLeast(1L)
        launchShield(
          pkg = pkg,
          appName = appLabel,
          reasonTitle = cfg.quickFocusTitle,
          reasonSubtitle = "Sesi fokus sedang berlangsung. Selesaikan targetmu terlebih dahulu.",
          statsText = "Sisa sesi fokus: ${remMin} menit",
          allowExtension = !cfg.quickFocusStrict
        )
        return true
      }
    }

    // 2. Scheduled Focus Windows (supports multiple overlapping schedules & explicit app targets)
    for (activeSched in findActiveSchedules(cfg)) {
      val targeted =
        (activeSched.targetPackages.isEmpty() && rule != null) ||
          pkg in activeSched.targetPackages
      if (targeted) {
        launchShield(
          pkg = pkg,
          appName = appLabel,
          reasonTitle = "Jadwal Fokus: ${activeSched.title}",
          reasonSubtitle = "Aplikasi ini diblokir mutlak selama jadwal berlangsung.",
          statsText = "Dibuka ${opensToday}× hari ini",
          allowExtension = false
        )
        return true
      }
    }

    // 2b. Absolute App Block (Blokir Mutlak)
    if (rule != null && rule.alwaysBlocked) {
      launchShield(
        pkg = pkg,
        appName = appLabel,
        reasonTitle = "Aplikasi Diblokir Mutlak",
        reasonSubtitle = "$appLabel dikunci penuh setiap saat agar fokusmu tidak terganggu.",
        statsText = "Percobaan buka ke-${opensToday} hari ini",
        allowExtension = false
      )
      return true
    }

    // Skip time/frequency limits while mindful emergency pass (+5 min) is active
    if (tempExtensionActive) {
      return false
    }

    // 3. Active Session Cooldown
    val cooldownUntil = BlockerConfigStore.getCooldownUntil(this, pkg)
    if (cooldownUntil > now) {
      val remMin = ((cooldownUntil - now + 59999L) / 60000L).coerceAtLeast(1L)
      launchShield(
        pkg = pkg,
        appName = appLabel,
        reasonTitle = "Masa Jeda Sesi Aktif",
        reasonSubtitle = "Istirahatkan mata & pikiran sejenak sebelum membuka aplikasi ini kembali.",
        statsText = "Bisa dibuka lagi dalam ${remMin} menit",
        allowExtension = true
      )
      return true
    }

    // 4. Group Shared Daily Limit (all matching active groups)
    for (activeGroup in cfg.groups) {
      if (!activeGroup.isActive || pkg !in activeGroup.packageNames) continue
      val groupUsedSec = BlockerConfigStore.getGroupUsageSeconds(this, activeGroup.packageNames)
      val groupLimitSec = (activeGroup.dailyLimitMinutes + extensionMin) * 60
      val groupRemainingSec = groupLimitSec - groupUsedSec
      if (groupRemainingSec <= 0) {
        launchShield(
          pkg = pkg,
          appName = "${appLabel} • ${activeGroup.name}",
          reasonTitle = "Kuota Grup Aplikasi Habis",
          reasonSubtitle = "Anggaran waktu gabungan untuk grup ${activeGroup.name} hari ini telah terpakai.",
          statsText = "${groupUsedSec / 60} / ${activeGroup.dailyLimitMinutes} menit grup terpakai",
          allowExtension = true
        )
        return true
      }

      if (cfg.gentleReminderEnabled) {
        val warnKey = "group:${activeGroup.id}"
        if (groupRemainingSec in 118..120 && warned2MinForPkg != warnKey) {
          warned2MinForPkg = warnKey
          Toast.makeText(
            this,
            "⏳ Sisa 2 menit kuota grup ${activeGroup.name}",
            Toast.LENGTH_SHORT
          ).show()
        } else if (groupRemainingSec in 28..30 && warned30SecForPkg != warnKey) {
          warned30SecForPkg = warnKey
          Toast.makeText(
            this,
            "⏳ Sisa 30 detik sebelum grup ${activeGroup.name} dikunci",
            Toast.LENGTH_SHORT
          ).show()
        }
      }
    }

    if (rule == null) return false

    // 5. Daily Open Count Limit
    if (isNewOpen && rule.openLimitPerDay > 0 && opensToday > rule.openLimitPerDay) {
      launchShield(
        pkg = pkg,
        appName = appLabel,
        reasonTitle = "Batas Frekuensi Buka Tercapai",
        reasonSubtitle = "Kamu membatasi pembukaan aplikasi ini maksimal ${rule.openLimitPerDay}× sehari.",
        statsText = "Percobaan buka ke-${opensToday} hari ini",
        allowExtension = true
      )
      return true
    }

    // 6. Individual Daily Quota + Gentle Heads-Up Reminders
    if (rule.dailyLimitMinutes > 0) {
      val limitSeconds = (rule.dailyLimitMinutes + extensionMin) * 60
      val remainingSeconds = limitSeconds - usedSeconds
      if (remainingSeconds <= 0) {
        launchShield(
          pkg = pkg,
          appName = appLabel,
          reasonTitle = "Kuota Waktu Harian Habis",
          reasonSubtitle = "Anggaran waktu untuk $appLabel hari ini sudah selesai. Kembali ke hal yang penting.",
          statsText = "${usedSeconds / 60} dari ${rule.dailyLimitMinutes} menit • Dibuka ${opensToday}×",
          allowExtension = true
        )
        return true
      }

      if (cfg.gentleReminderEnabled) {
        if (remainingSeconds in 118..120 && warned2MinForPkg != pkg) {
          warned2MinForPkg = pkg
          Toast.makeText(this, "⏳ Sisa 2 menit untuk $appLabel hari ini", Toast.LENGTH_SHORT).show()
        } else if (remainingSeconds in 28..30 && warned30SecForPkg != pkg) {
          warned30SecForPkg = pkg
          Toast.makeText(this, "⏳ Sisa 30 detik sebelum $appLabel dikunci", Toast.LENGTH_SHORT).show()
        }
      }
    }

    // 7. Continuous Session Limit -> Trigger Cooldown
    if (rule.sessionLimitMinutes > 0 && currentSessionSeconds >= rule.sessionLimitMinutes * 60) {
      val cdMin = if (rule.cooldownMinutes > 0) rule.cooldownMinutes else 10
      val untilMs = now + cdMin * 60_000L
      BlockerConfigStore.setCooldownUntil(this, pkg, untilMs)
      currentSessionSeconds = 0
      launchShield(
        pkg = pkg,
        appName = appLabel,
        reasonTitle = "Batas Sesi ${rule.sessionLimitMinutes} Menit Selesai",
        reasonSubtitle = "Jeda otomatis selama $cdMin menit diaktifkan untuk memutus kebiasaan lupa waktu.",
        statsText = "Total hari ini: ${usedSeconds / 60} menit • Jeda $cdMin menit",
        allowExtension = true
      )
      return true
    }

    return false
  }

  private fun launchShield(
    pkg: String,
    appName: String,
    reasonTitle: String,
    reasonSubtitle: String,
    statsText: String,
    allowExtension: Boolean
  ) {
    val now = System.currentTimeMillis()
    if (now - lastShieldLaunchAtMs < 800L) return
    lastShieldLaunchAtMs = now
    stopSessionTicker()
    cancelPendingShortInspect()
    cancelPendingShortVerify()
    activeForegroundPackage = null
    activeShortFeedPlatform = null
    currentSessionSeconds = 0
    BlockerConfigStore.incrementInterventions(this)
    CalmShieldActivity.launch(
      context = this,
      packageName = pkg,
      appName = appName,
      reasonTitle = reasonTitle,
      reasonSubtitle = reasonSubtitle,
      statsText = statsText,
      allowExtension = allowExtension
    )
  }

  private fun findActiveSchedules(cfg: EngineConfigNative): List<FocusScheduleNative> {
    val cal = Calendar.getInstance()
    // Calendar.DAY_OF_WEEK: 1 = Sunday .. 7 = Saturday -> convert to 0..6
    val dayIndex = (cal.get(Calendar.DAY_OF_WEEK) - 1).coerceIn(0, 6)
    val prevDayIndex = (dayIndex + 6) % 7
    val nowMin = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)

    val active = mutableListOf<FocusScheduleNative>()
    for (sched in cfg.schedules) {
      if (!sched.isActive) continue
      val inWindow = if (sched.startMinuteOfDay <= sched.endMinuteOfDay) {
        dayIndex in sched.daysOfWeek && nowMin in sched.startMinuteOfDay until sched.endMinuteOfDay
      } else {
        // Overnight window (e.g. 22:30 -> 06:00): evening uses today's day; post-midnight uses previous day
        (dayIndex in sched.daysOfWeek && nowMin >= sched.startMinuteOfDay) ||
          (prevDayIndex in sched.daysOfWeek && nowMin < sched.endMinuteOfDay)
      }
      if (inWindow) active.add(sched)
    }
    return active
  }

  private fun shouldTrackTickerForPackage(pkg: String, cfg: EngineConfigNative): Boolean {
    if (cfg.appRules[pkg]?.isActive == true) return true
    if (cfg.groups.any { it.isActive && pkg in it.packageNames }) return true
    if (cfg.schedules.any { it.isActive && pkg in it.targetPackages }) return true
    if (cfg.quickFocusUntilMs > System.currentTimeMillis() && pkg in cfg.quickFocusPackages) return true
    val sf = ShortFeedDetector.resolveTargetPlatformForPackage(pkg)
    if (sf != null && cfg.shortFeedRules[sf]?.enabled == true) return true
    return false
  }

  private fun shouldIgnorePackage(pkg: String): Boolean {
    if (pkg == packageName) return true
    if (pkg in ignoredSystemPackages) return true
    if (isInputMethodPackage(pkg)) return true
    if (pkg == resolveDefaultLauncherPackage()) return true
    return false
  }

  private fun isInputMethodPackage(pkg: String): Boolean {
    val now = System.currentTimeMillis()
    if (now - cachedImeAtMs > 30_000L) {
      cachedImeAtMs = now
      cachedImePackages = try {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
        imm?.enabledInputMethodList?.mapNotNull { it.packageName }?.toSet() ?: emptySet()
      } catch (_: Exception) {
        emptySet()
      }
    }
    return pkg in cachedImePackages
  }

  private fun resolveDefaultLauncherPackage(): String? {
    val now = System.currentTimeMillis()
    if (now - cachedLauncherAtMs > 30_000L) {
      cachedLauncherAtMs = now
      cachedLauncherPackage = try {
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val resolveInfo = packageManager.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY)
        resolveInfo?.activityInfo?.packageName
      } catch (_: Exception) {
        null
      }
    }
    return cachedLauncherPackage
  }

  private fun resolveAppLabel(pkg: String): String {
    return try {
      val info = packageManager.getApplicationInfo(pkg, 0)
      packageManager.getApplicationLabel(info).toString()
    } catch (_: Exception) {
      pkg
    }
  }

  private fun isScreenInteractive(): Boolean {
    val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return true
    return pm.isInteractive
  }

  private fun startSessionTicker() {
    if (tickerRunning) return
    tickerRunning = true
    handler.removeCallbacks(sessionTicker)
    handler.postDelayed(sessionTicker, 1000L)
  }

  private fun stopSessionTicker() {
    tickerRunning = false
    handler.removeCallbacks(sessionTicker)
  }

  override fun onInterrupt() {
    stopSessionTicker()
    cancelPendingShortInspect()
    cancelPendingShortVerify()
  }

  override fun onUnbind(intent: Intent?): Boolean {
    isServiceRunning = false
    stopSessionTicker()
    cancelPendingShortInspect()
    cancelPendingShortVerify()
    return super.onUnbind(intent)
  }

  override fun onDestroy() {
    isServiceRunning = false
    stopSessionTicker()
    cancelPendingShortInspect()
    cancelPendingShortVerify()
    try {
      unregisterReceiver(screenOffReceiver)
    } catch (_: Exception) {
      // Ignore
    }
    super.onDestroy()
  }

  companion object {
    @Volatile
    var isServiceRunning: Boolean = false
  }
}
