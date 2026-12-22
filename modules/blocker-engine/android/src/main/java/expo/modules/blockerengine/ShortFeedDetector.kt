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
  const val PLATFORM_SHOPEE_VIDEO = "shopee_video"

  const val FEATURE_INSTAGRAM_EXPLORE = "instagram_explore"
  const val FEATURE_INSTAGRAM_STORIES = "instagram_stories"
  const val FEATURE_INSTAGRAM_SUGGESTIONS = "instagram_suggestions"
  const val FEATURE_FACEBOOK_STORIES = "facebook_stories"
  const val FEATURE_TIKTOK_STORIES = "tiktok_stories"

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

  private val SHOPEE_PACKAGES = setOf(
    "com.shopee.id",
    "com.shopee.app",
    "com.shopee.my",
    "com.shopee.ph",
    "com.shopee.sg",
    "com.shopee.th",
    "com.shopee.vn",
    "com.shopee.br",
    "com.shopee.tw"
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

  private val SHOPEE_VIDEO_VIEWER_IDS = listOf(
    "shopee_video",
    "short_video",
    "sv_player",
    "sv_container",
    "video_feed_pager",
    "video_pager"
  )

  fun resolveTargetPlatformForPackage(packageName: String): String? {
    return when {
      packageName in INSTAGRAM_PACKAGES -> PLATFORM_INSTAGRAM_REELS
      packageName in YOUTUBE_PACKAGES -> PLATFORM_YOUTUBE_SHORTS
      packageName in TIKTOK_PACKAGES -> PLATFORM_TIKTOK
      packageName in DOUYIN_PACKAGES -> PLATFORM_DOUYIN
      packageName in FACEBOOK_PACKAGES -> PLATFORM_FACEBOOK_REELS
      packageName in X_PACKAGES -> PLATFORM_X_REELS
      packageName in SHOPEE_PACKAGES -> PLATFORM_SHOPEE_VIDEO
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
        packageName in SHOPEE_PACKAGES -> detectShopeeVideo(target)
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
      packageName in SHOPEE_PACKAGES -> listOf("home_tab", "tab_home", "beranda")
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
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""
      val label = desc.ifEmpty { text }
      if (
        label.isNotEmpty() &&
        (label in targetDescs || label.startsWith("home,") || label.startsWith("beranda,"))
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

  private fun isBottomTabWrapperActive(node: AccessibilityNodeInfo, screenWidth: Int): Boolean {
    if (isTabNodeActive(node)) return true
    val rect = Rect()
    var cur = try {
      node.parent
    } catch (_: Exception) {
      null
    }
    var steps = 0
    while (cur != null && steps < 2) {
      cur.getBoundsInScreen(rect)
      if (rect.width() in 1..(screenWidth * 0.35f).toInt() && isNodeSelfSelected(cur)) {
        return true
      }
      cur = try {
        cur.parent
      } catch (_: Exception) {
        null
      }
      steps++
    }
    return false
  }

  /**
   * Detects Shopee "Live & Video" / "Video" continuous swipe vertical feed while preserving
   * Beranda, Search, Product Detail, Cart, Checkout, Seller Chat, ShopeePay, and Profile.
   */
  private fun detectShopeeVideo(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenWidth = rootRect.width().coerceAtLeast(1)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.22f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val fullScreenMinH = (screenHeight * 0.65f).toInt()
    val nodeRect = Rect()

    val safeBottomTabs = setOf(
      "beranda", "home", "mall", "shopee mall", "notifikasi", "notifications",
      "saya", "me", "trending", "shopeevip"
    )
    val videoBottomTabLabels = setOf(
      "live & video", "live&video", "video", "shopee video"
    )
    val safePageHeaders = setOf(
      "keranjang saya", "checkout", "buat pesanan", "pesanan saya",
      "pengiriman", "metode pembayaran", "shopeepay", "chat", "pencarian"
    )

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1100
    val maxDepth = 24

    var hasSafeSurfaceGuard = false
    var hasSelectedVideoTab = false
    var hasViewerId = false
    var hasTopFeedSubTab = false
    var hasFullScreenVerticalPager = false
    var cueCount = 0

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (SHOPEE_VIDEO_VIEWER_IDS.any { resId.contains(it) }) {
          hasViewerId = true
        }
        if (
          (resId.contains("tab_video") || resId.contains("video_tab") || resId.contains("live_video_tab")) &&
          isBottomTabWrapperActive(node, screenWidth)
        ) {
          hasSelectedVideoTab = true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""
      val label = desc.ifEmpty { text }

      if (label.isNotEmpty()) {
        val baseLabel = label.substringBefore(",").trim()
        node.getBoundsInScreen(nodeRect)

        if (nodeRect.top >= bottomBarStartY) {
          if (baseLabel in videoBottomTabLabels && isBottomTabWrapperActive(node, screenWidth)) {
            hasSelectedVideoTab = true
          } else if (baseLabel in safeBottomTabs && isBottomTabWrapperActive(node, screenWidth)) {
            hasSafeSurfaceGuard = true
          }
        } else if (nodeRect.top in rootRect.top until topHeaderCutoffY) {
          if (baseLabel in safePageHeaders) {
            hasSafeSurfaceGuard = true
          }
          if (baseLabel == "untuk anda" || baseLabel == "for you" || baseLabel == "mengikuti" || baseLabel == "shopee video") {
            hasTopFeedSubTab = true
          }
        }

        if (
          baseLabel == "suka" ||
          baseLabel == "like" ||
          baseLabel == "komentar" ||
          baseLabel == "bagikan" ||
          baseLabel == "share" ||
          baseLabel == "ikuti" ||
          baseLabel == "follow"
        ) {
          cueCount++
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
    if (hasViewerId) return true
    return hasTopFeedSubTab && hasFullScreenVerticalPager && cueCount >= 2
  }

  fun isInstagramPackage(packageName: String): Boolean = packageName in INSTAGRAM_PACKAGES

  fun isFacebookPackage(packageName: String): Boolean = packageName in FACEBOOK_PACKAGES

  fun isTikTokPackage(packageName: String): Boolean = packageName in TIKTOK_PACKAGES

  /**
   * Detects full-screen TikTok Stories Viewer (strictly avoiding Inbox lists, DM threads, FYP home tabs, and avatar rings).
   */
  fun detectTikTokStory(
    packageName: String,
    rootNode: AccessibilityNodeInfo?
  ): Boolean {
    if (packageName !in TIKTOK_PACKAGES || rootNode == null) return false

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.24f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val storyMinH = (screenHeight * 0.55f).toInt()
    val nodeRect = Rect()

    val safeMainTabLabels = setOf(
      "home", "beranda", "friends", "teman", "inbox", "kotak masuk",
      "profile", "profil", "shop", "toko", "create", "buat"
    )
    val safeChatIds = listOf(
      "im_chat", "chat_input", "conversation", "message_list", "inbox_fragment"
    )
    val storyViewerIds = listOf(
      "story_viewer", "story_progress", "story_container", "story_player",
      "story_header", "story_feed", "story_overlay", "story_page",
      "immersive_story", "tt_story"
    )

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 900
    val maxDepth = 22

    var hasSafeMainOrChat = false
    var hasStoryViewerId = false
    var hasStoryBadge = false
    var hasReplyOrReactionCue = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (safeChatIds.any { resId.contains(it) }) {
          hasSafeMainOrChat = true
        }
        if (
          !resId.contains("ring") &&
          !resId.contains("avatar") &&
          !resId.contains("tray") &&
          !resId.contains("bubble") &&
          !resId.contains("badge") &&
          storyViewerIds.any { resId.contains(it) }
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= storyMinH || resId.contains("progress")) {
            hasStoryViewerId = true
          }
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (desc.isNotEmpty()) {
        val baseTab = desc.substringBefore(",").trim()
        if (baseTab in safeMainTabLabels) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top >= bottomBarStartY) {
            hasSafeMainOrChat = true
          }
        }
      }

      val cue = if (text.isNotEmpty()) text else desc
      if (cue.isNotEmpty()) {
        if (
          cue == "story" ||
          cue == "cerita" ||
          cue.endsWith("• story") ||
          cue.endsWith("• cerita") ||
          cue.startsWith("story by ") ||
          cue.startsWith("cerita dari ")
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top in rootRect.top until topHeaderCutoffY || nodeRect.height() >= storyMinH) {
            hasStoryBadge = true
          }
        }

        if (
          cue.startsWith("send message") ||
          cue.startsWith("kirim pesan") ||
          cue.startsWith("reply to ") ||
          cue.startsWith("balas ")
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top >= bottomBarStartY) {
            hasReplyOrReactionCue = true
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

    if (hasSafeMainOrChat) return false
    return hasStoryViewerId || (hasStoryBadge && hasReplyOrReactionCue)
  }

  /**
   * Detects full-screen Facebook Stories Viewer (strictly avoiding Home Feed Stories tray, Reels, Photos, and main tabs).
   */
  fun detectFacebookStory(
    packageName: String,
    rootNode: AccessibilityNodeInfo?
  ): Boolean {
    if (packageName !in FACEBOOK_PACKAGES || rootNode == null) return false

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.24f).toInt()
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val storyMinH = (screenHeight * 0.55f).toInt()
    val nodeRect = Rect()

    val safeMainTabIds = listOf(
      "feed_tab", "home_tab", "reels_tab", "watch_tab",
      "marketplace_tab", "notifications_tab", "profile_tab"
    )
    val safeMainTabLabels = setOf(
      "home", "beranda", "friends", "teman", "watch", "video", "reels",
      "marketplace", "notifications", "notifikasi", "menu"
    )
    val storyViewerIds = listOf(
      "story_viewer", "stories_viewer", "fb_story_viewer", "unified_story_viewer",
      "story_progress_bar", "stories_progress_bar", "story_card_container",
      "story_media_container", "story_playback"
    )

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 900
    val maxDepth = 22

    var hasSafeMainTab = false
    var hasHomeTray = false
    var hasStoryViewerId = false
    var hasStoryMediaDesc = false
    var hasTopCloseBtn = false
    var hasStoryReplyBox = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (safeMainTabIds.any { resId.contains(it) } && isTabNodeActive(node)) {
          hasSafeMainTab = true
        }
        if (resId.contains("story_tray") || resId.contains("stories_tray") || resId.contains("create_story")) {
          hasHomeTray = true
        }
        if (
          !resId.contains("tray") &&
          !resId.contains("pog") &&
          !resId.contains("tile") &&
          storyViewerIds.any { resId.contains(it) }
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= storyMinH || resId.contains("progress_bar")) {
            hasStoryViewerId = true
          }
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (
        desc == "create story" || desc == "buat cerita" ||
        text == "create story" || text == "buat cerita" ||
        desc.startsWith("create story,") || desc.startsWith("buat cerita,")
      ) {
        hasHomeTray = true
      }

      if (desc.isNotEmpty()) {
        val baseTab = desc.substringBefore(",").trim()
        if (baseTab in safeMainTabLabels) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
            hasSafeMainTab = true
          }
        }
        if (desc.startsWith("story by ") || desc.startsWith("cerita dari ")) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= storyMinH) {
            hasStoryMediaDesc = true
          }
        }
        if (desc == "close" || desc == "tutup" || desc == "close story" || desc == "tutup cerita") {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top in rootRect.top until topHeaderCutoffY) {
            hasTopCloseBtn = true
          }
        }
      }

      val cue = if (text.isNotEmpty()) text else desc
      if (
        cue.startsWith("send message") ||
        cue.startsWith("kirim pesan") ||
        cue.startsWith("reply to ") ||
        cue.startsWith("balas ke ") ||
        cue.startsWith("balas ")
      ) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top >= bottomBarStartY) {
          hasStoryReplyBox = true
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

    if (hasSafeMainTab || hasHomeTray) return false
    return hasStoryViewerId || hasStoryMediaDesc || (hasTopCloseBtn && hasStoryReplyBox)
  }

  /**
   * Detects granular Instagram distraction surfaces (Stories, Explore/Search, Suggested Feed)
   * strictly based on user-enabled toggles.
   */
  fun detectInstagramFeature(
    packageName: String,
    rootNode: AccessibilityNodeInfo?,
    blockExplore: Boolean,
    blockStories: Boolean,
    blockSuggestions: Boolean
  ): String? {
    if (packageName !in INSTAGRAM_PACKAGES || rootNode == null) return null
    if (!blockExplore && !blockStories && !blockSuggestions) return null

    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val bottomBarStartY = rootRect.top + (screenHeight * 0.78f).toInt()
    val storyMinH = (screenHeight * 0.55f).toInt()
    val nodeRect = Rect()

    val exploreTabLabels = setOf(
      "search", "search and explore", "explore",
      "cari", "cari dan jelajahi", "jelajahi", "telusuri"
    )
    val suggestionMarkers = listOf(
      "suggested for you",
      "disarankan untuk anda",
      "suggested posts",
      "postingan yang disarankan",
      "suggested reels",
      "reels yang disarankan",
      "new suggestions",
      "saran baru",
      "you're all caught up",
      "anda sudah melihat semuanya",
      "because you watched",
      "karena anda menonton"
    )

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 900
    val maxDepth = 22

    var inDmOrProfileOrHome = false
    var inHomeFeed = false
    var inStoriesViewer = false
    var inExplore = false
    var hasSuggestionFeed = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      if (depth > 0 && !node.isVisibleToUser) continue

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        if (
          resId.contains("direct_thread") ||
          resId.contains("direct_inbox") ||
          resId.contains("row_thread_composer") ||
          resId.contains("profile_header") ||
          ((resId.contains("feed_tab") || resId.contains("profile_tab")) && isTabNodeActive(node))
        ) {
          inDmOrProfileOrHome = true
        }

        if (
          resId.contains("story_tray") ||
          resId.contains("reel_tray") ||
          (resId.contains("feed_tab") && isTabNodeActive(node))
        ) {
          inHomeFeed = true
        }

        // Stories Viewer (strictly full-screen reel_viewer_*, never story_tray)
        if (
          blockStories &&
          !resId.contains("tray") &&
          (resId.contains("reel_viewer_root") ||
            resId.contains("reel_viewer_texture_view") ||
            resId.contains("reel_viewer_progress_bar") ||
            resId.contains("reel_viewer_media_container") ||
            resId.contains("reel_viewer_page_container"))
        ) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= storyMinH || resId.contains("reel_viewer_progress_bar")) {
            inStoriesViewer = true
          }
        }

        // Explore / Search tab & feed (never DM inbox search)
        if (blockExplore) {
          if (
            (resId.contains("search_tab") || resId.contains("explore_tab")) &&
            isTabNodeActive(node)
          ) {
            inExplore = true
          } else if (
            !resId.contains("direct") &&
            (resId.contains("action_bar_search_edit_text") ||
              resId.contains("explore_recycler_view") ||
              resId.contains("discovery_feed"))
          ) {
            inExplore = true
          }
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (blockStories && (desc.startsWith("story by ") || desc.startsWith("cerita dari "))) {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.height() >= storyMinH) {
          inStoriesViewer = true
        }
      }

      if (blockExplore && desc.isNotEmpty()) {
        val baseTab = desc.substringBefore(",").trim()
        if (baseTab in exploreTabLabels) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.top >= bottomBarStartY && isTabNodeActive(node)) {
            inExplore = true
          }
        }
      }

      if (blockSuggestions && !hasSuggestionFeed) {
        val combined = if (text.isNotEmpty()) text else desc
        if (combined.isNotEmpty() && suggestionMarkers.any { combined == it || combined.startsWith(it) }) {
          hasSuggestionFeed = true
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

    if (blockStories && inStoriesViewer && !inHomeFeed) {
      return FEATURE_INSTAGRAM_STORIES
    }
    if (blockExplore && inExplore && !inDmOrProfileOrHome) {
      return FEATURE_INSTAGRAM_EXPLORE
    }
    if (blockSuggestions && hasSuggestionFeed && inHomeFeed && !inStoriesViewer && !inExplore) {
      return FEATURE_INSTAGRAM_SUGGESTIONS
    }
    return null
  }

  /**
   * Finds the main scrollable feed container to gently bounce back up when hitting Suggested Posts.
   */
  fun findScrollableFeedNode(rootNode: AccessibilityNodeInfo?): AccessibilityNodeInfo? {
    if (rootNode == null) return null
    val rootRect = Rect()
    rootNode.getBoundsInScreen(rootRect)
    val minHeight = (rootRect.height() * 0.45f).toInt()
    val nodeRect = Rect()

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 250
    val maxDepth = 12

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++
      if (depth > 0 && !node.isVisibleToUser) continue

      if (node.isScrollable) {
        val cls = node.className?.toString()?.lowercase() ?: ""
        if (cls.contains("recyclerview") || cls.contains("listview")) {
          node.getBoundsInScreen(nodeRect)
          if (nodeRect.height() >= minHeight) {
            return node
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
}
