package expo.modules.blockerengine

import android.animation.ValueAnimator
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Full-screen "Calm Friction" blocking overlay activity crafted in WaferDev's OLED/Dark aesthetic.
 * Replaces jarring red error popups with a mindful breathing ring, clear usage metrics, and a
 * deliberate return-to-focus action.
 */
class CalmShieldActivity : Activity() {
  private var breathAnimator: ValueAnimator? = null
  private val handler = Handler(Looper.getMainLooper())
  private var countdownRunnable: Runnable? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
    }

    renderShieldUi(intent)
  }

  override fun onNewIntent(intent: Intent?) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (intent != null) {
      renderShieldUi(intent)
    }
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics
    ).toInt()

  private fun parseSafeColor(hex: String?, fallback: String): Int {
    return try {
      if (!hex.isNullOrBlank()) Color.parseColor(hex) else Color.parseColor(fallback)
    } catch (_: Exception) {
      Color.parseColor(fallback)
    }
  }

  private fun withAlpha(color: Int, alphaFraction: Float): Int {
    val a = (alphaFraction.coerceIn(0f, 1f) * 255).toInt()
    return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
  }

  private fun renderShieldUi(srcIntent: Intent) {
    breathAnimator?.cancel()
    countdownRunnable?.let { handler.removeCallbacks(it) }

    val cfg = BlockerConfigStore.getConfig(this)
    val packageNameBlocked = srcIntent.getStringExtra(EXTRA_PACKAGE_NAME) ?: ""
    val appName = srcIntent.getStringExtra(EXTRA_APP_NAME) ?: "Aplikasi"
    val reasonTitle = srcIntent.getStringExtra(EXTRA_REASON_TITLE) ?: "Kuota Waktu Tercapai"
    val reasonSubtitle = srcIntent.getStringExtra(EXTRA_REASON_SUBTITLE)
      ?: "Waktunya memberi jeda untuk menjaga fokusmu hari ini."
    val statsBadgeText = srcIntent.getStringExtra(EXTRA_STATS_TEXT) ?: ""
    val allowEmergencyExtension =
      srcIntent.getBooleanExtra(EXTRA_ALLOW_EXTENSION, true) &&
        cfg.strictnessLevel != "strict" &&
        !cfg.quickFocusStrict

    val isLight = cfg.themeMode == "light"
    val isOled = cfg.themeMode == "oled"
    val bgColor = when {
      isOled -> Color.parseColor("#000000")
      isLight -> Color.parseColor("#F4F7F6")
      else -> Color.parseColor("#0A121E")
    }
    val surfaceColor = when {
      isOled -> Color.parseColor("#0A0B0D")
      isLight -> Color.parseColor("#FFFFFF")
      else -> Color.parseColor("#131F31")
    }
    val elevatedColor = when {
      isOled -> Color.parseColor("#131519")
      isLight -> Color.parseColor("#F8FAFC")
      else -> Color.parseColor("#1B2A40")
    }
    val borderColor = when {
      isOled -> Color.parseColor("#22252B")
      isLight -> Color.parseColor("#E2E8F0")
      else -> Color.parseColor("#25354B")
    }
    val textColor = if (isLight) Color.parseColor("#0F172A") else Color.parseColor("#F8FAFC")
    val mutedColor = if (isLight) Color.parseColor("#64748B") else Color.parseColor("#94A3B8")
    val accentColor = parseSafeColor(cfg.accentColor, "#14B8A6")

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      window.statusBarColor = bgColor
      window.navigationBarColor = bgColor
    }

    val root = FrameLayout(this).apply {
      setBackgroundColor(bgColor)
      setPadding(dp(24), dp(32), dp(24), dp(32))
    }

    val cardBg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(22).toFloat()
      setColor(surfaceColor)
      setStroke(dp(1), borderColor)
    }

    val card = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = cardBg
      setPadding(dp(24), dp(28), dp(24), dp(24))
    }

    // Breathing Ring Container
    val ringFrame = FrameLayout(this)
    val outerHalo = View(this).apply {
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(withAlpha(accentColor, if (isLight) 0.16f else 0.20f))
        setStroke(dp(1), withAlpha(accentColor, 0.42f))
      }
    }
    val innerCore = TextView(this).apply {
      gravity = Gravity.CENTER
      text = "●"
      setTextColor(accentColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
      background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(withAlpha(accentColor, if (isLight) 0.22f else 0.28f))
      }
    }

    ringFrame.addView(
      outerHalo,
      FrameLayout.LayoutParams(dp(92), dp(92), Gravity.CENTER)
    )
    ringFrame.addView(
      innerCore,
      FrameLayout.LayoutParams(dp(52), dp(52), Gravity.CENTER)
    )
    card.addView(
      ringFrame,
      LinearLayout.LayoutParams(dp(104), dp(104)).apply {
        bottomMargin = dp(18)
      }
    )

    // App Pill Tag
    val appPill = TextView(this).apply {
      text = appName
      setTextColor(accentColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
      setPadding(dp(12), dp(5), dp(12), dp(5))
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(999).toFloat()
        setColor(withAlpha(accentColor, if (isLight) 0.14f else 0.20f))
      }
    }
    card.addView(
      appPill,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(12)
      }
    )

    // Title
    val titleTv = TextView(this).apply {
      text = reasonTitle
      setTextColor(textColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
      typeface = Typeface.create("sans-serif", Typeface.BOLD)
      gravity = Gravity.CENTER
    }
    card.addView(
      titleTv,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(8)
      }
    )

    // Subtitle
    val subTv = TextView(this).apply {
      text = reasonSubtitle
      setTextColor(mutedColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
      gravity = Gravity.CENTER
      setLineSpacing(dp(3).toFloat(), 1f)
    }
    card.addView(
      subTv,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        bottomMargin = dp(18)
      }
    )

    // Stats Box (Tabular Metrics)
    if (statsBadgeText.isNotBlank()) {
      val statsTv = TextView(this).apply {
        text = statsBadgeText
        setTextColor(textColor)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
          fontFeatureSettings = "tnum"
        }
        gravity = Gravity.CENTER
        setPadding(dp(14), dp(10), dp(14), dp(10))
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(12).toFloat()
          setColor(elevatedColor)
          setStroke(dp(1), borderColor)
        }
      }
      card.addView(
        statsTv,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
          bottomMargin = dp(20)
        }
      )
    }

    // Primary CTA: Kembali Fokus (Home)
    val primaryBtn = TextView(this).apply {
      text = "Kembali Fokus"
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
      typeface = Typeface.create("sans-serif", Typeface.BOLD)
      gravity = Gravity.CENTER
      setPadding(dp(16), dp(14), dp(16), dp(14))
      background = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = dp(13).toFloat()
        setColor(accentColor)
      }
      setOnClickListener {
        navigateToHomeScreen()
      }
    }
    card.addView(
      primaryBtn,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      )
    )

    // Optional Secondary Mindful Extension (+5 Menit; immediate in mindful mode, 5s breathing delay in friction mode)
    if (allowEmergencyExtension && packageNameBlocked.isNotBlank()) {
      val delaySeconds = if (cfg.strictnessLevel == "friction") 5 else 0
      var remaining = delaySeconds
      val readyNow = delaySeconds <= 0

      val extBtn = TextView(this).apply {
        isEnabled = readyNow
        alpha = if (readyNow) 1f else 0.55f
        text = if (readyNow) "+5 Menit Darurat (Sadar)" else "Tarik napas sejenak... (${remaining}d)"
        setTextColor(if (readyNow) textColor else mutedColor)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
          fontFeatureSettings = "tnum"
        }
        gravity = Gravity.CENTER
        setPadding(dp(14), dp(12), dp(14), dp(12))
        background = GradientDrawable().apply {
          shape = GradientDrawable.RECTANGLE
          cornerRadius = dp(12).toFloat()
          setColor(elevatedColor)
          setStroke(dp(1), borderColor)
        }
        setOnClickListener {
          BlockerConfigStore.grantEmergencyExtensionMinutes(
            this@CalmShieldActivity,
            packageNameBlocked,
            5
          )
          finish()
        }
      }

      card.addView(
        extBtn,
        LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.MATCH_PARENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
          topMargin = dp(10)
        }
      )

      if (!readyNow) {
        val tick = object : Runnable {
          override fun run() {
            remaining -= 1
            if (remaining <= 0) {
              extBtn.isEnabled = true
              extBtn.alpha = 1f
              extBtn.text = "+5 Menit Darurat (Sadar)"
              extBtn.setTextColor(textColor)
            } else {
              extBtn.text = "Tarik napas sejenak... (${remaining}d)"
              handler.postDelayed(this, 1000L)
            }
          }
        }
        countdownRunnable = tick
        handler.postDelayed(tick, 1000L)
      }
    }

    val cardParams = FrameLayout.LayoutParams(
      FrameLayout.LayoutParams.MATCH_PARENT,
      FrameLayout.LayoutParams.WRAP_CONTENT,
      Gravity.CENTER
    )
    root.addView(card, cardParams)
    setContentView(root)

    // Smooth 4-second breathing cycle animation
    breathAnimator = ValueAnimator.ofFloat(0.86f, 1.14f).apply {
      duration = 3200L
      repeatCount = ValueAnimator.INFINITE
      repeatMode = ValueAnimator.REVERSE
      interpolator = AccelerateDecelerateInterpolator()
      addUpdateListener { anim ->
        val scale = anim.animatedValue as Float
        outerHalo.scaleX = scale
        outerHalo.scaleY = scale
        outerHalo.alpha = 0.55f + (scale - 0.86f) * 1.4f
      }
      start()
    }
  }

  private fun navigateToHomeScreen() {
    val homeIntent = Intent(Intent.ACTION_MAIN).apply {
      addCategory(Intent.CATEGORY_HOME)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
    startActivity(homeIntent)
    finish()
  }

  @Suppress("DEPRECATION")
  override fun onBackPressed() {
    navigateToHomeScreen()
  }

  override fun onDestroy() {
    breathAnimator?.cancel()
    countdownRunnable?.let { handler.removeCallbacks(it) }
    super.onDestroy()
  }

  companion object {
    const val EXTRA_PACKAGE_NAME = "extra_package_name"
    const val EXTRA_APP_NAME = "extra_app_name"
    const val EXTRA_REASON_TITLE = "extra_reason_title"
    const val EXTRA_REASON_SUBTITLE = "extra_reason_subtitle"
    const val EXTRA_STATS_TEXT = "extra_stats_text"
    const val EXTRA_ALLOW_EXTENSION = "extra_allow_extension"

    fun launch(
      context: Context,
      packageName: String,
      appName: String,
      reasonTitle: String,
      reasonSubtitle: String,
      statsText: String,
      allowExtension: Boolean
    ) {
      val intent = Intent(context, CalmShieldActivity::class.java).apply {
        addFlags(
          Intent.FLAG_ACTIVITY_NEW_TASK or
            Intent.FLAG_ACTIVITY_CLEAR_TOP or
            Intent.FLAG_ACTIVITY_SINGLE_TOP
        )
        putExtra(EXTRA_PACKAGE_NAME, packageName)
        putExtra(EXTRA_APP_NAME, appName)
        putExtra(EXTRA_REASON_TITLE, reasonTitle)
        putExtra(EXTRA_REASON_SUBTITLE, reasonSubtitle)
        putExtra(EXTRA_STATS_TEXT, statsText)
        putExtra(EXTRA_ALLOW_EXTENSION, allowExtension)
      }
      context.startActivity(intent)
    }
  }
}
