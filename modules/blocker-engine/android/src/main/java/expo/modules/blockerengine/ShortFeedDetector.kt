package expo.modules.blockerengine

import android.graphics.Rect
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Breadth-first, visibility-aware AccessibilityNodeInfo detector for social media short-form video feeds.
 * Strictly separates Reels/Shorts full-screen viewers & selected tabs from Home Feeds, Stories, DM, and Profiles.
 */
object ShortFeedDetector {
  const val PLATFORM_INSTAGRAM_REELS = "instagram_reels"
  const val PLATFORM_YOUTUBE_SHORTS = "youtube_shorts"
  const val PLATFORM_TIKTOK = "tiktok"
  const val PLATFORM_DOUYIN = "douyin"
  const val PLATFORM_FACEBOOK_REELS = "facebook_reels"
  const val PLATFORM_X_REELS = "x_reels"

  private val INSTAGRAM_PACKAGES = setOf(
    "com.instagram.android",
    "com.instagram.lite"
  )

  private val YOUTUBE_PACKAGES = setOf(
    "com.google.android.youtube",
    "app.revanced.android.youtube",
    "app.rvx.android.youtube",
    "com.vanced.android.youtube"
  )

  private val TIKTOK_PACKAGES = setOf(
    "com.ss.android.ugc.trill",
    "com.zhiliaoapp.musically",
    "com.zhiliaoapp.musically.go"
  )

  private val DOUYIN_PACKAGES = setOf(
    "com.ss.android.ugc.aweme",
    "com.ss.android.ugc.aweme.lite"
  )

  private val FACEBOOK_PACKAGES = setOf(
    "com.facebook.katana",
    "com.facebook.lite"
  )

  private val X_PACKAGES = setOf(
    "com.twitter.android",
    "com.twitter.android.lite"
  )

  // Strictly full-screen Reels Viewer containers only (never inline feed clips_* or Stories reel_viewer_*).
  private val INSTAGRAM_REELS_VIEWER_IDS = listOf(
    "clips_viewer_view_pager",
    "clips_viewer_root",
    "clips_viewer_recycler_view",
    "clips_viewer_fragment",
    "clips_swipe_refresh_container",
    "clips_scrubber",
    "clips_seekbar",
    "clips_seek_bar",
    "clips_action_bar"
  )

  // Strictly full-screen YouTube Shorts player IDs (never Home feed shorts_shelf or pivot tab buttons).
  private val YOUTUBE_SHORTS_VIEWER_IDS = listOf(
    "reel_recycler",
    "reel_player_page_container",
    "reel_watch_fragment_root",
    "shorts_player_container",
    "reel_progress_bar",
    "reel_dyn_player",
    "reel_watch_player",
    "reel_vod_player",
    "reel_player_overlay",
    "reel_main_container",
    "shorts_video_container"
  )

  private val FACEBOOK_REELS_VIEWER_IDS = listOf(
    "fb_shorts_viewer",
    "reels_viewer_container",
    "fb_shorts_video_player",
    "reels_player",
    "fb_shorts_player",
    "reels_root"
  )

  private val X_REELS_VIEWER_IDS = listOf(
    "immersive_video",
    "immersive_player",
    "immersive_media",
    "immersive_action_bar",
    "immersive_feed",
    "vertical_video",
    "explore_video"
  )

  fun resolveTargetPlatformForPackage(packageName: String): String? {
    return when {
      packageName in INSTAGRAM_PACKAGES -> PLATFORM_INSTAGRAM_REELS
      packageName in YOUTUBE_PACKAGES -> PLATFORM_YOUTUBE_SHORTS
      packageName in TIKTOK_PACKAGES -> PLATFORM_TIKTOK
      packageName in DOUYIN_PACKAGES -> PLATFORM_DOUYIN
      packageName in FACEBOOK_PACKAGES -> PLATFORM_FACEBOOK_REELS
      packageName in X_PACKAGES -> PLATFORM_X_REELS
      else -> null
    }
  }

  /**
   * Returns the detected Short-Feed platform ID if the user is currently inside a Reels/Shorts/TikTok/Douyin/X Video feed,
   * or null if they are safely using regular features (Home feed, DM, Search, Long-form video, Story, Profile).
   */
  fun detectActiveShortFeed(
    packageName: String,
    rootNode: AccessibilityNodeInfo?,
    fallbackSource: AccessibilityNodeInfo? = null
  ): String? {
    if (packageName in TIKTOK_PACKAGES) {
      return PLATFORM_TIKTOK
    }
    if (packageName in DOUYIN_PACKAGES) {
      return PLATFORM_DOUYIN
    }

    val targets = listOfNotNull(rootNode, fallbackSource)
    if (targets.isEmpty()) return null

    for (target in targets) {
      val hit = when {
        packageName in INSTAGRAM_PACKAGES -> detectInstagramReels(target)
        packageName in YOUTUBE_PACKAGES -> detectYouTubeShorts(target)
        packageName in FACEBOOK_PACKAGES -> detectFacebookReels(target)
        packageName in X_PACKAGES -> detectXReels(target)
        else -> false
      }
      if (hit) {
        return resolveTargetPlatformForPackage(packageName)
      }
    }
    return null
  }

  /**
   * Finds a visible, safe non-short-feed tab (e.g. Home / Feed) to tap so exiting Reels/Shorts tabs
   * keeps the user inside the app (Home) instead of accidentally closing the app with BACK.
   */
  fun findSafeHomeTabNode(
    packageName: String,
    rootNode: AccessibilityNodeInfo?
  ): AccessibilityNodeInfo? {
    if (rootNode == null) return null

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val bottomBarStartY = rootRect.top + (screenHeight * 0.72f).toInt()

    val targetIds = when {
      packageName in INSTAGRAM_PACKAGES -> listOf("feed_tab", "home_tab")
      packageName in YOUTUBE_PACKAGES -> listOf("pivot_bar_home", "home_tab")
      packageName in FACEBOOK_PACKAGES -> listOf("feed_tab", "home_tab")
      packageName in X_PACKAGES -> listOf("home_tab", "channels")
      else -> emptyList()
    }
    val targetDescs = setOf("home", "beranda", "feed", "home tab", "tab home", "tab beranda")

    val nodeRect = Rect()
    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 600
    val maxDepth = 16

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty() && targetIds.any { resId.contains(it) }) {
        val clickable = findClickableSelfOrAncestor(node)
        if (clickable != null && clickable.isVisibleToUser) return clickable
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      if (
        desc.isNotEmpty() &&
        (desc in targetDescs || desc.startsWith("home,") || desc.startsWith("beranda,"))
      ) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY) {
          val clickable = findClickableSelfOrAncestor(node)
          if (clickable != null && clickable.isVisibleToUser) return clickable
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

  private fun findClickableSelfOrAncestor(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
    if (node.isClickable) return node
    var parent = try {
      node.parent
    } catch (_: Exception) {
      null
    }
    var steps = 0
    while (parent != null && steps < 3) {
      if (parent.isClickable) return parent
      parent = try {
        parent.parent
      } catch (_: Exception) {
        null
      }
      steps++
    }
    return null
  }

  private fun hasSelectedStateDescription(raw: CharSequence?): Boolean {
    val text = raw?.toString()?.trim()?.lowercase() ?: return false
    if (text.isEmpty()) return false
    return text.contains("selected") ||
      text.contains("dipilih") ||
      text.contains("terpilih")
  }

  private fun isNodeSelfSelected(node: AccessibilityNodeInfo): Boolean {
    if (node.isSelected || node.isChecked) return true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      if (hasSelectedStateDescription(node.stateDescription)) return true
    }
    return false
  }

  private fun isTabNodeActive(node: AccessibilityNodeInfo): Boolean {
    if (isNodeSelfSelected(node)) return true

    // Check immediate parent (1 level only, e.g., Compose tab wrapper; never walk up to tab_bar/root)
    val parent = try {
      node.parent
    } catch (_: Exception) {
      null
    }
    if (parent != null && isNodeSelfSelected(parent)) return true

    // Check direct children up to 2 levels (e.g., clips_tab wrapper with selected child ImageView)
    val childCount = node.childCount
    for (i in 0 until childCount) {
      val child = try {
        node.getChild(i)
      } catch (_: Exception) {
        null
      } ?: continue
      if (isNodeSelfSelected(child)) return true
      val grandCount = child.childCount
      for (j in 0 until grandCount) {
        val grand = try {
          child.getChild(j)
        } catch (_: Exception) {
          null
        } ?: continue
        if (isNodeSelfSelected(grand)) return true
      }
    }

    return false
  }

  private fun isReelsTabLabel(text: String): Boolean {
    if (text.isEmpty()) return false
    return text == "reels" ||
      text.startsWith("reels,") ||
      text.startsWith("reels tab") ||
      text.startsWith("tab reels")
  }

  private fun isShortsTabLabel(text: String): Boolean {
    if (text.isEmpty()) return false
    return text == "shorts" ||
      text.startsWith("shorts,") ||
      text.startsWith("shorts tab") ||
      text.startsWith("tab shorts")
  }

  private fun detectInstagramReels(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenWidth = rootRect.width().coerceAtLeast(1)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.22f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val leftHeaderCutoffX = rootRect.left + (screenWidth * 0.45f).toInt()

    var hasSafeSurfaceGuard = false
    var hasFullScreenViewerId = false
    var hasSelectedReelsTab = false
    var hasTopReelsHeader = false
    var hasReelsCameraAction = false
    var hasReelVideoCue = false
    var hasLikeOrCommentCue = false

    val nodeRect = Rect()
    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1200
    val maxDepth = 26

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      // Skip off-screen cached fragments/ViewPager pages (e.g., preloaded Camera/Reels when on Home)
      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        // Explicit safe-surface guards: Home, Profile, Explore search, Stories, DM
        if (
          resId.contains("direct_thread") ||
          resId.contains("row_thread_composer") ||
          resId.contains("reel_viewer") ||
          resId.contains("story_tray") ||
          resId.contains("reel_tray") ||
          resId.contains("action_bar_search_edit_text") ||
          resId.contains("action_bar_inbox_button") ||
          resId.contains("profile_header") ||
          ((resId.contains("feed_tab") || resId.contains("profile_tab") || resId.contains("search_tab")) &&
            isTabNodeActive(node))
        ) {
          hasSafeSurfaceGuard = true
        }

        if (
          (resId.contains("clips_tab") || resId.contains("reels_tab") || resId.contains("tab_clips")) &&
          isTabNodeActive(node)
        ) {
          hasSelectedReelsTab = true
        }

        if (
          !resId.contains("thumbnail") &&
          !resId.contains("preview") &&
          INSTAGRAM_REELS_VIEWER_IDS.any { resId.contains(it) }
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= (screenHeight * 0.45f).toInt() || resId.contains("clips_action_bar") || resId.contains("clips_scrubber")) {
            hasFullScreenViewerId = true
          }
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (isReelsTabLabel(desc)) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
          hasSelectedReelsTab = true
        }
      }

      if (desc == "reels" || text == "reels") {
        node.getBoundsInScreen(nodeRect)
        if (
          nodeRect.top in rootRect.top until topHeaderCutoffY &&
          nodeRect.left < leftHeaderCutoffX &&
          nodeRect.bottom < bottomBarStartY
        ) {
          hasTopReelsHeader = true
        }
      }

      if (
        desc.contains("create a reel") ||
        desc.contains("buat reel") ||
        desc.contains("kamera reels") ||
        desc.contains("reels camera") ||
        desc.contains("remix this reel") ||
        desc.contains("remix reel ini")
      ) {
        hasReelsCameraAction = true
      }

      if (
        desc.startsWith("reel by ") ||
        desc.startsWith("reel dari ") ||
        desc.contains("original audio") ||
        desc.contains("audio asli")
      ) {
        hasReelVideoCue = true
      }

      if (
        desc == "like" ||
        desc == "suka" ||
        desc.startsWith("like,") ||
        desc == "comment" ||
        desc == "komentar" ||
        desc.startsWith("comment,")
      ) {
        hasLikeOrCommentCue = true
      }

      // Fast-exit if Reels tab is explicitly selected
      if (hasSelectedReelsTab) {
        return true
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

    // Never block when Home / Profile / Search / Stories / DM is clearly active
    if (hasSafeSurfaceGuard) return false

    if (hasFullScreenViewerId) return true
    if (hasTopReelsHeader && (hasReelsCameraAction || (hasReelVideoCue && hasLikeOrCommentCue))) {
      return true
    }

    return false
  }

  private fun detectYouTubeShorts(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val nodeRect = Rect()

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1200
    val maxDepth = 26

    var hasSafeHomeTab = false
    var hasSelectedShortsTab = false
    var hasShortsViewerId = false
    var hasRemix = false
    var hasDislike = false
    var hasComments = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (resId.contains("pivot_bar_home") && isTabNodeActive(node)) {
          hasSafeHomeTab = true
        }

        if (
          (resId.contains("pivot_bar_shorts") || resId.contains("shorts_pivot_button") || resId.contains("shorts_tab")) &&
          isTabNodeActive(node)
        ) {
          hasSelectedShortsTab = true
        }

        if (YOUTUBE_SHORTS_VIEWER_IDS.any { resId.contains(it) }) {
          hasShortsViewerId = true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      if (isShortsTabLabel(desc)) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
          hasSelectedShortsTab = true
        }
      }

      if (desc == "remix" || desc.contains("remix this short") || desc.contains("remix video ini")) {
        hasRemix = true
      } else if (desc.contains("dislike this video") || desc.contains("tidak suka video ini")) {
        hasDislike = true
      } else if ((desc.startsWith("view ") && desc.contains("comment")) || desc == "comments" || desc == "komentar") {
        hasComments = true
      }

      if (hasSelectedShortsTab) {
        return true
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

    if (hasSafeHomeTab) return false
    return hasShortsViewerId || (hasRemix && hasDislike && hasComments)
  }

  private fun detectFacebookReels(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.22f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val nodeRect = Rect()

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1200
    val maxDepth = 26

    var hasSafeHomeTab = false
    var hasSelectedReelsTab = false
    var hasViewerId = false
    var hasTopReelsHeader = false
    var hasCreateReel = false
    var hasReelsInteraction = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if ((resId.contains("feed_tab") || resId.contains("home_tab")) && isTabNodeActive(node)) {
          hasSafeHomeTab = true
        }
        if (resId.contains("reels_tab") && isTabNodeActive(node)) {
          hasSelectedReelsTab = true
        }
        if (FACEBOOK_REELS_VIEWER_IDS.any { resId.contains(it) }) {
          hasViewerId = true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (isReelsTabLabel(desc)) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
          hasSelectedReelsTab = true
        }
      }

      if (desc.contains("create reel") || desc.contains("buat reel")) {
        hasCreateReel = true
      }
      if (desc == "reels" || text == "reels") {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top in rootRect.top until topHeaderCutoffY && nodeRect.bottom < bottomBarStartY) {
          hasTopReelsHeader = true
        }
      }
      if (
        desc.contains("original audio") ||
        desc.contains("audio asli") ||
        desc == "like" ||
        desc == "suka" ||
        desc == "comment" ||
        desc == "komentar"
      ) {
        hasReelsInteraction = true
      }

      if (hasSelectedReelsTab) {
        return true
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

    if (hasSafeHomeTab) return false
    return hasViewerId || (hasCreateReel && hasTopReelsHeader && hasReelsInteraction)
  }

  private fun isXVideoTabLabel(text: String): Boolean {
    if (text.isEmpty()) return false
    return text == "video" ||
      text == "videos" ||
      text == "reels" ||
      text.startsWith("video,") ||
      text.startsWith("videos,") ||
      text.startsWith("video tab") ||
      text.startsWith("videos tab") ||
      text.startsWith("tab video")
  }

  private fun detectXReels(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.20f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val fullScreenMinH = (screenHeight * 0.68f).toInt()
    val nodeRect = Rect()

    val safeBottomTabs = setOf(
      "home", "beranda", "search", "cari", "explore", "jelajahi",
      "notifications", "notifikasi", "messages", "pesan", "grok", "communities", "komunitas"
    )
    val safeTopHeaders = setOf(
      "post", "postingan", "tweet", "thread", "utasan",
      "messages", "pesan", "notifications", "notifikasi"
    )

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1100
    val maxDepth = 24

    var hasSafeSurfaceGuard = false
    var hasSelectedVideoTab = false
    var hasImmersiveViewerId = false
    var hasFullScreenVerticalPager = false
    var hasVideoControl = false
    var hasLikeCue = false
    var hasRepostCue = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (
          resId.contains("composer") ||
          resId.contains("dm_inbox") ||
          resId.contains("direct_message") ||
          resId.contains("conversation_list") ||
          resId.contains("tweet_detail") ||
          ((resId.contains("home_tab") || resId.contains("search_tab") ||
            resId.contains("notifications_tab") || resId.contains("messages_tab")) &&
            isTabNodeActive(node))
        ) {
          hasSafeSurfaceGuard = true
        }

        if (
          (resId.contains("video_tab") || resId.contains("immersive_video_tab") || resId.contains("reels_tab")) &&
          isTabNodeActive(node)
        ) {
          hasSelectedVideoTab = true
        }

        if (X_REELS_VIEWER_IDS.any { resId.contains(it) }) {
          hasImmersiveViewerId = true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (isXVideoTabLabel(desc)) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
          hasSelectedVideoTab = true
        }
      } else if (desc.isNotEmpty()) {
        val baseTab = desc.substringBefore(",").trim()
        if (baseTab in safeBottomTabs) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
            hasSafeSurfaceGuard = true
          }
        }
      }

      if ((text in safeTopHeaders || desc in safeTopHeaders)) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top in rootRect.top until topHeaderCutoffY) {
          hasSafeSurfaceGuard = true
        }
      }

      if (node.isScrollable) {
        val cls = node.className?.toString()?.lowercase() ?: ""
        if (cls.contains("viewpager") || cls.contains("recyclerview")) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= fullScreenMinH) {
            hasFullScreenVerticalPager = true
          }
        }
      }

      if (
        desc.contains("playback speed") ||
        desc.contains("kecepatan pemutaran") ||
        desc == "mute" ||
        desc == "unmute" ||
        desc == "bisukan" ||
        desc == "bunyikan" ||
        desc.contains("video settings") ||
        desc.contains("setelan video")
      ) {
        hasVideoControl = true
      }

      if (desc == "like" || desc == "suka" || desc.startsWith("like,") || desc.startsWith("suka,")) {
        hasLikeCue = true
      }
      if (
        desc == "repost" ||
        desc == "retweet" ||
        desc == "posting ulang" ||
        desc.startsWith("repost,") ||
        desc.startsWith("posting ulang,")
      ) {
        hasRepostCue = true
      }

      if (hasSelectedVideoTab) {
        return true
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

    if (hasSafeSurfaceGuard) return false
    if (hasImmersiveViewerId) return true
    return hasFullScreenVerticalPager && hasVideoControl && hasLikeCue && hasRepostCue
  }
}
