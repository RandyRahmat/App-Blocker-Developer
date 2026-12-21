package expo.modules.blockerengine

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Lightweight browser address-bar inspector for offline website/URL blocking via AccessibilityService.
 * Combines an extensive catalog of popular & niche Android browsers (Chrome, Brave, Vivaldi, Zen,
 * Helium, Titanium, Firefox, Opera, Samsung, DuckDuckGo, Kiwi, Cromite, Via, etc.) with dynamic
 * PackageManager BROWSABLE intent discovery so virtually any installed browser is supported.
 */
object WebsiteBlockerDetector {
  private val BROWSER_URL_BAR_IDS = mapOf(
    // Chrome & Chromium forks
    "com.android.chrome" to listOf("url_bar", "search_box_text"),
    "com.chrome.beta" to listOf("url_bar", "search_box_text"),
    "com.chrome.dev" to listOf("url_bar", "search_box_text"),
    "com.chrome.canary" to listOf("url_bar", "search_box_text"),
    "com.brave.browser" to listOf("url_bar"),
    "com.brave.browser_beta" to listOf("url_bar"),
    "com.brave.browser_nightly" to listOf("url_bar"),
    "com.microsoft.emmx" to listOf("url_bar"),
    "com.microsoft.emmx.beta" to listOf("url_bar"),
    "com.microsoft.emmx.dev" to listOf("url_bar"),
    "com.microsoft.emmx.canary" to listOf("url_bar"),
    "com.vivaldi.browser" to listOf("url_bar"),
    "com.vivaldi.browser.snapshot" to listOf("url_bar"),
    "com.kiwibrowser.browser" to listOf("url_bar"),
    "org.cromite.cromite" to listOf("url_bar"),
    "org.bromite.bromite" to listOf("url_bar"),
    "app.vanadium.browser" to listOf("url_bar"),
    "org.thorium.browser" to listOf("url_bar"),
    "com.alex313031.thorium" to listOf("url_bar"),
    "net.imput.helium" to listOf("url_bar"),
    "com.helium.browser" to listOf("url_bar"),
    "org.helium.browser" to listOf("url_bar"),
    "org.ungoogled.chromium.stable" to listOf("url_bar"),
    "org.ungoogled.chromium" to listOf("url_bar"),
    "us.spotco.mulch" to listOf("url_bar"),
    "company.thebrowser.arc" to listOf("url_bar", "omnibox", "search_bar"),
    "net.quetta.browser" to listOf("url_bar"),
    "com.lemur.browser.android" to listOf("url_bar"),
    "site.mises.browser" to listOf("url_bar"),
    "com.berry.browser" to listOf("url_bar", "url_edit", "address_bar"),
    "com.mycompany.app.soulbrowser" to listOf("url_bar", "url_edit", "address_bar", "et_url"),
    "mark.via.gp" to listOf("url_bar", "address_bar", "url"),
    "mark.via" to listOf("url_bar", "address_bar", "url"),
    "net.onecook.browser" to listOf("url_bar", "address_bar", "url_edit"),
    "com.oh.bro" to listOf("url_bar", "address_bar", "url"),
    "com.pure.mini.browser" to listOf("url_bar", "address_bar", "url_edit"),
    "com.stoutner.privacybrowser.standard" to listOf("url_edittext", "url_bar"),
    "com.stoutner.privacybrowser.free" to listOf("url_edittext", "url_bar"),
    "br.marcelo.monumentbrowser" to listOf("url_bar", "address_bar"),
    "com.titanium.browser" to listOf("url_bar", "address_bar", "url_edit", "url"),
    "com.titanium.webbrowser" to listOf("url_bar", "address_bar", "url_edit", "url"),
    "acr.browser.lightning" to listOf("search", "url_bar"),
    "acr.browser.barebones" to listOf("search", "url_bar"),
    "de.baumann.browser" to listOf("main_omnibox_input", "url_bar"),
    "com.cookiegames.smartcookie" to listOf("search", "url_bar"),
    "org.lineageos.jelly" to listOf("url_bar"),
    "org.codeaurora.snap.browser" to listOf("url_bar", "url"),

    // Gecko / Firefox & forks (including Zen, Mull, Fennec, IronFox, Waterfox, IceRaven, Tor)
    "org.mozilla.firefox" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.firefox_beta" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.fenix" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.focus" to listOf("mozac_browser_toolbar_url_view", "display_url"),
    "org.mozilla.klar" to listOf("mozac_browser_toolbar_url_view", "display_url"),
    "app.zen_browser.zen" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "io.github.zen_browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "com.zen.browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title", "url_bar"),
    "us.spotco.fennec_dos" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.fennec_fdroid" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.ironfoxoss.ironfox" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "net.waterfox.android" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "io.github.forkmaintainers.iceraven" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.torproject.torbrowser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.torproject.torbrowser_alpha" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "io.gitlab.librewolf_community.browser" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),

    // Samsung, Opera, DuckDuckGo, Privacy, OEM, & Regional Browsers
    "com.sec.android.app.sbrowser" to listOf("location_bar_edit_text", "url_bar"),
    "com.sec.android.app.sbrowser.beta" to listOf("location_bar_edit_text", "url_bar"),
    "com.opera.browser" to listOf("url_field", "url_bar"),
    "com.opera.browser.beta" to listOf("url_field", "url_bar"),
    "com.opera.mini.native" to listOf("url_field", "url_bar"),
    "com.opera.mini.native.beta" to listOf("url_field", "url_bar"),
    "com.opera.gx" to listOf("url_field", "url_bar"),
    "com.opera.touch" to listOf("url_field", "url_bar"),
    "com.duckduckgo.mobile.android" to listOf("omnibarTextInput", "omnibartextinput"),
    "com.ecosia.android" to listOf("url_bar"),
    "com.startpage.mobile" to listOf("url_bar", "address_bar", "omnibar"),
    "com.UCMobile.intl" to listOf("url_bar", "address_bar"),
    "com.uc.browser.en" to listOf("url_bar", "address_bar"),
    "com.mi.globalbrowser" to listOf("url_bar", "search_hint"),
    "com.mi.globalbrowser.mini" to listOf("url_bar", "search_hint"),
    "com.android.browser" to listOf("url_bar", "url"),
    "com.huawei.browser" to listOf("url_bar", "search_box"),
    "com.heytap.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.coloros.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.oppo.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.vivo.browser" to listOf("url_bar", "address_bar", "search_box"),
    "com.asus.browser" to listOf("url_bar", "address_bar"),
    "com.lge.browser" to listOf("url_bar", "address_bar"),
    "com.yandex.browser" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.yandex.browser.lite" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.yandex.browser.beta" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.naver.whale" to listOf("url_bar", "address_bar"),
    "com.cloudmosa.puffinFree" to listOf("url_bar", "address_bar"),
    "com.cloudmosa.puffin" to listOf("url_bar", "address_bar"),
    "com.transsion.phoenix" to listOf("url_bar", "address_bar", "search_box"),
    "com.alohamobile.browser" to listOf("url_bar", "address_bar", "search_bar"),
    "com.cake.browser" to listOf("url_bar", "address_bar"),
    "com.chimbori.hermitcrab" to listOf("url_bar", "address_bar"),
    "arun.com.chromer" to listOf("url_bar", "address_bar"),
    "jp.co.fenrir.android.sleipnir" to listOf("url_bar", "address_bar"),
    "com.mx.browser" to listOf("url_bar", "address_bar"),
    "mobi.mgeek.TunnyBrowser" to listOf("url_bar", "address_bar"),
    "com.jio.web" to listOf("url_bar", "address_bar")
  )

  private val GENERIC_URL_ID_HINTS = listOf(
    "url_bar",
    "url_field",
    "url_edit",
    "url_edittext",
    "url_text",
    "url_input",
    "address_bar",
    "address_input",
    "location_bar_edit_text",
    "mozac_browser_toolbar_url_view",
    "url_bar_title",
    "display_url",
    "omnibartextinput",
    "omnibox",
    "main_omnibox_input",
    "bro_omnibar_address_title_text",
    "toolbar_url",
    "search_box_text",
    "et_url"
  )

  private val STRICT_URL_REGEX =
    Regex("^(https?://)?[a-z0-9-]+(\\.[a-z0-9-]+)+(:\\d+)?(/.*)?$")
  private val TLD_ONLY_REGEX = Regex("^[a-z]{2,12}$")

  @Volatile
  private var cachedDynamicBrowsers: Set<String> = emptySet()

  @Volatile
  private var cachedDynamicBrowsersAtMs: Long = 0L

  fun isKnownBrowserPackage(packageName: String): Boolean {
    return BROWSER_URL_BAR_IDS.containsKey(packageName)
  }

  fun isBrowserPackage(context: Context, packageName: String): Boolean {
    if (BROWSER_URL_BAR_IDS.containsKey(packageName)) return true
    val now = System.currentTimeMillis()
    if (now - cachedDynamicBrowsersAtMs > 60_000L) {
      cachedDynamicBrowsersAtMs = now
      cachedDynamicBrowsers = discoverInstalledBrowsers(context)
    }
    return packageName in cachedDynamicBrowsers
  }

  private fun discoverInstalledBrowsers(context: Context): Set<String> {
    return try {
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com"))
        .addCategory(Intent.CATEGORY_BROWSABLE)
      val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PackageManager.MATCH_ALL
      } else {
        0
      }
      val resolved = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(flags.toLong()))
      } else {
        @Suppress("DEPRECATION")
        pm.queryIntentActivities(intent, flags)
      }
      resolved.mapNotNull { it.activityInfo?.packageName }.toSet()
    } catch (_: Exception) {
      emptySet()
    }
  }

  /**
   * Extracts the currently loaded URL/domain from the browser's unfocused address bar
   * using breadth-first traversal so deep page content never starves toolbar lookup.
   * Falls back to top/bottom bar URL-shaped EditText/TextView inspection for obscure browsers.
   */
  fun extractAddressBarUrl(packageName: String, rootNode: AccessibilityNodeInfo?): String? {
    if (rootNode == null) return null
    val knownIds = BROWSER_URL_BAR_IDS[packageName] ?: GENERIC_URL_ID_HINTS

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topBarMaxY = rootRect.top + (screenHeight * 0.22f).toInt()
    val bottomBarMinY = rootRect.top + (screenHeight * 0.78f).toInt()
    val nodeRect = Rect()

    var fallbackCandidate: String? = null

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 260
    val maxDepth = 16

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        val matchesKnownId = knownIds.any { hint -> resId.endsWith(hint) || resId.contains(hint) }
        if (matchesKnownId) {
          // Do not block while user is actively typing in the address bar
          if (node.isFocused) return null
          val rawText = node.text?.toString()?.trim()
          if (!rawText.isNullOrBlank() && looksLikeUrlOrDomain(rawText)) {
            return rawText
          }
        }
      }

      // Generic fallback for niche/custom browsers (e.g. Zen, Helium, Titanium, Compose-based bars)
      if (fallbackCandidate == null && !node.isFocused) {
        val cls = node.className?.toString()?.lowercase() ?: ""
        if (cls.contains("edittext") || node.isClickable || cls.contains("textview")) {
          val rawText = node.text?.toString()?.trim()
          if (!rawText.isNullOrBlank() && looksLikeStrictWebUrl(rawText)) {
            node.getBoundsInScreen(nodeRect)
            if (nodeRect.top < topBarMaxY || nodeRect.top >= bottomBarMinY) {
              fallbackCandidate = rawText
            }
          }
        }
      }

      if (depth < maxDepth) {
        val count = node.childCount
        for (i in 0 until count) {
          val child = try {
            node.getChild(i)
          } catch (_: Exception) {
            null
          }
          if (child != null) {
            queue.addLast(child to (depth + 1))
          }
        }
      }
    }

    return fallbackCandidate
  }

  private fun looksLikeUrlOrDomain(text: String): Boolean {
    val lower = text.lowercase().trim()
    if (lower.contains(" ") || lower.length < 3) return false
    if (lower.startsWith("about:") || lower.startsWith("chrome://")) return false
    return lower.contains(".") || lower.startsWith("http://") || lower.startsWith("https://")
  }

  private fun looksLikeStrictWebUrl(text: String): Boolean {
    val lower = text.lowercase().trim()
    if (lower.length < 4 || lower.contains(" ")) return false
    if (lower.startsWith("about:") || lower.startsWith("chrome://")) return false
    if (!STRICT_URL_REGEX.matches(lower)) return false

    val (host, _) = normalizeHostAndPath(lower)
    val tld = host.substringAfterLast('.', "")
    return TLD_ONLY_REGEX.matches(tld)
  }

  /**
   * Normalizes a URL or pattern into (host, path) without scheme or "www."/"m." prefixes.
   */
  fun normalizeHostAndPath(rawUrlOrPattern: String): Pair<String, String> {
    var clean = rawUrlOrPattern.trim().lowercase()
    clean = clean.removePrefix("https://").removePrefix("http://")
    clean = clean.substringBefore("#").substringBefore("?")

    val slashIdx = clean.indexOf('/')
    val rawHost = if (slashIdx >= 0) clean.substring(0, slashIdx) else clean
    val rawPath = if (slashIdx >= 0) clean.substring(slashIdx) else ""

    val host = rawHost
      .substringBefore(":")
      .removePrefix("www.")
      .removePrefix("m.")
      .removePrefix("mobile.")
      .trimEnd('.')

    val path = rawPath.trimEnd('/')
    return host to path
  }

  fun matchesPattern(loadedUrl: String, rulePattern: String): Boolean {
    val (loadedHost, loadedPath) = normalizeHostAndPath(loadedUrl)
    val (ruleHost, rulePath) = normalizeHostAndPath(rulePattern)
    if (loadedHost.isEmpty() || ruleHost.isEmpty()) return false

    val hostMatches = loadedHost == ruleHost || loadedHost.endsWith(".$ruleHost")
    if (!hostMatches) return false

    if (rulePath.isEmpty()) return true
    return loadedPath == rulePath || loadedPath.startsWith("$rulePath/")
  }

  /**
   * Prevents users from bypassing native app Short-Feed shields via mobile browser URLs
   * when a Short-Feed platform is set to full block mode (or during Quick Focus / Schedule).
   */
  fun matchBrowserShortFeedPlatform(loadedUrl: String): String? {
    return when {
      matchesPattern(loadedUrl, "youtube.com/shorts") -> ShortFeedDetector.PLATFORM_YOUTUBE_SHORTS
      matchesPattern(loadedUrl, "instagram.com/reels") ||
        matchesPattern(loadedUrl, "instagram.com/reel") -> ShortFeedDetector.PLATFORM_INSTAGRAM_REELS
      matchesPattern(loadedUrl, "tiktok.com") -> ShortFeedDetector.PLATFORM_TIKTOK
      matchesPattern(loadedUrl, "douyin.com") -> ShortFeedDetector.PLATFORM_DOUYIN
      matchesPattern(loadedUrl, "facebook.com/reel") ||
        matchesPattern(loadedUrl, "facebook.com/reels") -> ShortFeedDetector.PLATFORM_FACEBOOK_REELS
      matchesPattern(loadedUrl, "x.com/i/videos") ||
        matchesPattern(loadedUrl, "x.com/explore/tabs/video") ||
        matchesPattern(loadedUrl, "twitter.com/i/videos") -> ShortFeedDetector.PLATFORM_X_REELS
      else -> null
    }
  }
}
