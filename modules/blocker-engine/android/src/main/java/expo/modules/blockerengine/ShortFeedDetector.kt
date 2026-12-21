package expo.modules.blockerengine

import android.graphics.Rect
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Breadth-first, depth-bounded AccessibilityNodeInfo detector for social media short-form video feeds.
 * Only inspects known target packages so CPU overhead on other apps is strictly zero.
 */
object ShortFeedDetector {
  const val PLATFORM_INSTAGRAM_REELS = "instagram_reels"
  const val PLATFORM_YOUTUBE_SHORTS = "youtube_shorts"
  const val PLATFORM_TIKTOK = "tiktok"
  const val PLATFORM_FACEBOOK_REELS = "facebook_reels"

  private val INSTAGRAM_PACKAGES = setOf(
    "com.instagram.android",
    "com.instagram.lite"
  )

  private val YOUTUBE_PACKAGES = setOf(
    "com.google.android.youtube",
    "app.revanced.android.youtube"
  )

  private val TIKTOK_PACKAGES = setOf(
    "com.ss.android.ugc.trill",
    "com.zhiliaoapp.musically",
    "com.zhiliaoapp.musically.go",
    "com.ss.android.ugc.aweme"
  )

  private val FACEBOOK_PACKAGES = setOf(
    "com.facebook.katana",
    "com.facebook.lite"
  )

  // Keep strictly to "clips_*" identifiers so Instagram Stories ("reel_viewer_*") remain safe.
  private val INSTAGRAM_REELS_VIEW_FRAGMENTS = listOf(
    "clips_viewer_view_pager",
    "clips_viewer_root",
    "clips_viewer_recycler_view",
    "clips_viewer",
    "clips_video_container",
    "clips_swipe_refresh_container",
    "clips_media_container",
    "clips_item_container",
    "clips_ufi",
    "clips_controls",
    "clips_player",
    "clips_action_bar",
    "clips_scrubber",
    "clips_seekbar",
    "clips_seek_bar",
    "clips_overlay",
    "clips_header",
    "clips_title_bar",
    "clips_camera_button",
    "clips_view_pager",
    "clips_recycler_view",
    "clips_audio_attribution",
    "clips_music_attribution",
    "clips_root",
    "clips_video_layout",
    "clips_touch_container",
    "clips_interactive_container"
  )

  private val YOUTUBE_SHORTS_VIEW_FRAGMENTS = listOf(
    "reel_recycler",
    "reel_player_page_container",
    "reel_watch_fragment_root",
    "shorts_player_container",
    "reel_progress_bar",
    "reel_dyn_player",
    "shorts_pivot_button",
    "reel_watch_player",
    "reel_vod_player",
    "reel_player_overlay",
    "reel_main_container",
    "shorts_video_container"
  )

  private val FACEBOOK_REELS_VIEW_FRAGMENTS = listOf(
    "fb_shorts_viewer",
    "reels_viewer_container",
    "fb_shorts_video_player",
    "reels_player",
    "fb_shorts_player",
    "reels_root",
    "reels_ufi",
    "reels_overlay",
    "reels_video_container"
  )

  fun resolveTargetPlatformForPackage(packageName: String): String? {
    return when {
      packageName in INSTAGRAM_PACKAGES -> PLATFORM_INSTAGRAM_REELS
      packageName in YOUTUBE_PACKAGES -> PLATFORM_YOUTUBE_SHORTS
      packageName in TIKTOK_PACKAGES -> PLATFORM_TIKTOK
      packageName in FACEBOOK_PACKAGES -> PLATFORM_FACEBOOK_REELS
      else -> null
    }
  }

  /**
   * Returns the detected Short-Feed platform ID if the user is currently inside a Reels/Shorts/TikTok feed,
   * or null if they are safely using regular features (DM, Search, Long-form video, Story, Profile, etc.).
   */
  fun detectActiveShortFeed(
    packageName: String,
    rootNode: AccessibilityNodeInfo?,
    fallbackSource: AccessibilityNodeInfo? = null
  ): String? {
    if (packageName in TIKTOK_PACKAGES) {
      return PLATFORM_TIKTOK
    }

    val targets = listOfNotNull(rootNode, fallbackSource)
    if (targets.isEmpty()) return null

    for (target in targets) {
      val hit = when {
        packageName in INSTAGRAM_PACKAGES -> detectInstagramReels(target)
        packageName in YOUTUBE_PACKAGES -> detectYouTubeShorts(target)
        packageName in FACEBOOK_PACKAGES -> detectFacebookReels(target)
        else -> false
      }
      if (hit) {
        return resolveTargetPlatformForPackage(packageName)
      }
    }
    return null
  }

  /**
   * Finds a safe non-short-feed tab (e.g. Home / Feed) to tap if GLOBAL_ACTION_BACK fails to exit.
   */
  fun findSafeHomeTabNode(
    packageName: String,
    rootNode: AccessibilityNodeInfo?
  ): AccessibilityNodeInfo? {
    if (rootNode == null) return null

    val targetIds = when {
      packageName in INSTAGRAM_PACKAGES -> listOf("feed_tab", "home_tab")
      packageName in YOUTUBE_PACKAGES -> listOf("pivot_bar_home", "home_tab")
      packageName in FACEBOOK_PACKAGES -> listOf("feed_tab", "home_tab")
      else -> emptyList()
    }
    val targetDescs = setOf("home", "beranda", "feed", "home tab", "tab home", "tab beranda")

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(rootNode to 0)
    var visited = 0
    val maxNodes = 500
    val maxDepth = 16

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty() && targetIds.any { resId.contains(it) }) {
        val clickable = findClickableSelfOrAncestor(node)
        if (clickable != null) return clickable
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      if (desc.isNotEmpty() && (desc in targetDescs || desc.startsWith("home,") || desc.startsWith("beranda,"))) {
        val clickable = findClickableSelfOrAncestor(node)
        if (clickable != null) return clickable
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

  private fun hasSelectedMarkerText(raw: CharSequence?): Boolean {
    val text = raw?.toString()?.trim()?.lowercase() ?: return false
    if (text.isEmpty()) return false
    return text.contains("selected") ||
      text.contains("dipilih") ||
      text.contains("terpilih") ||
      text.contains("active") ||
      text.contains("aktif")
  }

  private fun isNodeSelfSelected(node: AccessibilityNodeInfo): Boolean {
    if (node.isSelected || node.isChecked) return true
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      if (hasSelectedMarkerText(node.stateDescription)) return true
    }
    if (hasSelectedMarkerText(node.contentDescription)) return true
    return false
  }

  private fun isTabNodeActive(node: AccessibilityNodeInfo): Boolean {
    if (isNodeSelfSelected(node)) return true

    // Check ancestors (e.g., TabLayout / Compose tab wrapper holds selected state)
    var parent = try {
      node.parent
    } catch (_: Exception) {
      null
    }
    var upSteps = 0
    while (parent != null && upSteps < 4) {
      if (isNodeSelfSelected(parent)) return true
      parent = try {
        parent.parent
      } catch (_: Exception) {
        null
      }
      upSteps++
    }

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
      text.startsWith("reels ") ||
      text.startsWith("tab reels") ||
      text.startsWith("watch reels") ||
      text.startsWith("tonton reels")
  }

  private fun isShortsTabLabel(text: String): Boolean {
    if (text.isEmpty()) return false
    return text == "shorts" ||
      text.startsWith("shorts,") ||
      text.startsWith("shorts ") ||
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

    var isDmOrStoriesOrSearch = false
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

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        // Never block Instagram Stories ("reel_viewer_*") or DM threads
        if (
          resId.contains("direct_thread") ||
          resId.contains("row_thread_composer") ||
          resId.contains("reel_viewer") ||
          resId.contains("action_bar_search_edit_text")
        ) {
          isDmOrStoriesOrSearch = true
        }

        for (frag in INSTAGRAM_REELS_VIEW_FRAGMENTS) {
          if (resId.contains(frag)) {
            return true
          }
        }

        if (
          (resId.contains("clips_tab") || resId.contains("reels_tab") || resId.contains("tab_clips")) &&
          isTabNodeActive(node)
        ) {
          return true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (isReelsTabLabel(desc) && isTabNodeActive(node)) {
        return true
      }

      // Heuristic signals for Litho/Compose Reels Viewer when resource IDs are absent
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

      if (!isDmOrStoriesOrSearch && hasReelsCameraAction) {
        return true
      }
      if (!isDmOrStoriesOrSearch && hasTopReelsHeader && (hasReelVideoCue || hasLikeOrCommentCue)) {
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

    return !isDmOrStoriesOrSearch && hasTopReelsHeader && (hasReelVideoCue || hasLikeOrCommentCue)
  }

  private fun detectYouTubeShorts(root: AccessibilityNodeInfo): Boolean {
    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1200
    val maxDepth = 26

    var hasRemix = false
    var hasDislike = false
    var hasComments = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        for (frag in YOUTUBE_SHORTS_VIEW_FRAGMENTS) {
          if (resId.contains(frag)) {
            return true
          }
        }
        if (
          (resId.contains("pivot_bar_shorts") || resId.contains("shorts_tab")) &&
          isTabNodeActive(node)
        ) {
          return true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      if (isShortsTabLabel(desc) && isTabNodeActive(node)) {
        return true
      }

      if (desc == "remix" || desc.contains("remix this short") || desc.contains("remix video ini")) {
        hasRemix = true
      } else if (desc.contains("dislike this video") || desc.contains("tidak suka video ini")) {
        hasDislike = true
      } else if (desc.startsWith("view ") && desc.contains("comment") || desc == "comments" || desc == "komentar") {
        hasComments = true
      }

      if (hasRemix && hasDislike && hasComments) {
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
    return false
  }

  private fun detectFacebookReels(root: AccessibilityNodeInfo): Boolean {
    val rootRect = Rect()
    root.getBoundsInScreen(rootRect)
    val screenHeight = rootRect.height().coerceAtLeast(1)
    val topHeaderCutoffY = rootRect.top + (screenHeight * 0.22f).toInt()
    val nodeRect = Rect()

    val queue = ArrayDeque<Pair<AccessibilityNodeInfo, Int>>()
    queue.addLast(root to 0)
    var visited = 0
    val maxNodes = 1200
    val maxDepth = 26

    var hasTopReelsHeader = false
    var hasCreateReel = false
    var hasReelsInteraction = false

    while (queue.isNotEmpty() && visited < maxNodes) {
      val (node, depth) = queue.removeFirst()
      visited++

      val resId = node.viewIdResourceName?.lowercase() ?: ""
      if (resId.isNotEmpty()) {
        for (frag in FACEBOOK_REELS_VIEW_FRAGMENTS) {
          if (resId.contains(frag)) {
            return true
          }
        }
        if (resId.contains("reels_tab") && isTabNodeActive(node)) {
          return true
        }
      }

      val desc = node.contentDescription?.toString()?.trim()?.lowercase() ?: ""
      val text = node.text?.toString()?.trim()?.lowercase() ?: ""

      if (isReelsTabLabel(desc) && isTabNodeActive(node)) {
        return true
      }

      if (desc.contains("create reel") || desc.contains("buat reel")) {
        hasCreateReel = true
      }
      if (desc == "reels" || text == "reels") {
        node.getBoundsInScreen(nodeRect)
        if (nodeRect.top in rootRect.top until topHeaderCutoffY) {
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

      if (hasCreateReel && (hasTopReelsHeader || hasReelsInteraction)) {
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
    return false
  }
}
