package expo.modules.blockerengine

import android.view.accessibility.AccessibilityNodeInfo

/**
 * Lightweight browser address-bar inspector for offline website/URL blocking via AccessibilityService.
 * Requires no VpnService (never conflicts with user VPNs) and supports both domain-level and
 * path-level rules (e.g., blocking "youtube.com/shorts" while keeping "youtube.com" usable).
 */
object WebsiteBlockerDetector {
  private val BROWSER_URL_BAR_IDS = mapOf(
    "com.android.chrome" to listOf("url_bar", "search_box_text"),
    "com.chrome.beta" to listOf("url_bar"),
    "com.chrome.dev" to listOf("url_bar"),
    "com.chrome.canary" to listOf("url_bar"),
    "com.brave.browser" to listOf("url_bar"),
    "com.microsoft.emmx" to listOf("url_bar"),
    "com.sec.android.app.sbrowser" to listOf("location_bar_edit_text", "url_bar"),
    "com.opera.browser" to listOf("url_field", "url_bar"),
    "com.opera.mini.native" to listOf("url_field", "url_bar"),
    "com.opera.gx" to listOf("url_field", "url_bar"),
    "org.mozilla.firefox" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.firefox_beta" to listOf("mozac_browser_toolbar_url_view", "url_bar_title"),
    "org.mozilla.focus" to listOf("mozac_browser_toolbar_url_view", "display_url"),
    "com.duckduckgo.mobile.android" to listOf("omnibarTextInput"),
    "com.kiwibrowser.browser" to listOf("url_bar"),
    "com.vivaldi.browser" to listOf("url_bar"),
    "com.UCMobile.intl" to listOf("url_bar", "address_bar"),
    "com.mi.globalbrowser" to listOf("url_bar", "search_hint"),
    "com.android.browser" to listOf("url_bar", "url"),
    "com.huawei.browser" to listOf("url_bar", "search_box"),
    "com.yandex.browser" to listOf("url_bar", "bro_omnibar_address_title_text"),
    "com.ecosia.android" to listOf("url_bar"),
    "app.vanadium.browser" to listOf("url_bar"),
    "org.cromite.cromite" to listOf("url_bar"),
    "com.opera.touch" to listOf("url_field", "url_bar")
  )

  private val GENERIC_URL_ID_HINTS = listOf(
    "url_bar",
    "url_field",
    "location_bar_edit_text",
    "mozac_browser_toolbar_url_view",
    "omnibartextinput"
  )

  fun isKnownBrowserPackage(packageName: String): Boolean {
    return BROWSER_URL_BAR_IDS.containsKey(packageName)
  }

  /**
   * Extracts the currently loaded URL/domain from the browser's unfocused address bar
   * using breadth-first traversal so deep page content never starves toolbar lookup.
   * Skipping focused address bars prevents interrupting the user mid-typing.
   */
  fun extractAddressBarUrl(packageName: String, rootNode: AccessibilityNodeInfo?): String? {
    if (rootNode == null) return null
    val knownIds = BROWSER_URL_BAR_IDS[packageName] ?: GENERIC_URL_ID_HINTS

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 260
    val maxDepth = 16

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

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

    return null
  }

  private fun looksLikeUrlOrDomain(text: String): Boolean {
    val lower = text.lowercase().trim()
    if (lower.contains(" ") || lower.length < 3) return false
    if (lower.startsWith("about:") || lower.startsWith("chrome://")) return false
    return lower.contains(".") || lower.startsWith("http://") || lower.startsWith("https://")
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
      matchesPattern(loadedUrl, "facebook.com/reel") ||
        matchesPattern(loadedUrl, "facebook.com/reels") -> ShortFeedDetector.PLATFORM_FACEBOOK_REELS
      else -> null
    }
  }
}
