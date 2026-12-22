import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { StrictnessLevel } from '../services/commitmentLock';
import { QuickFocusSession } from '../types/blocker';
import {
  formatCountdownMs,
  formatDurationMinutes,
  formatMinuteOfDay,
} from '../utils/timeFormat';

export interface ActiveScheduleHeroInfo {
  title: string;
  endMinuteOfDay: number;
  remainingMinutes: number;
  totalMinutes: number;
}

export interface TierSecondsBreakdown {
  productiveSeconds: number;
  neutralSeconds: number;
  distractingSeconds: number;
}

interface FocusBudgetDialProps {
  masterEnabled: boolean;
  isShieldPaused?: boolean;
  pauseRemainingMs?: number;
  pauseDurationMinutes?: number;
  needsPermissionSetup?: boolean;
  tierBreakdown: TierSecondsBreakdown;
  activeSchedule: ActiveScheduleHeroInfo | null;
  appsBlockedToday: number;
  websitesBlockedToday: number;
  shortsBlockedToday: number;
  streakDays: number;
  strictnessLevel: StrictnessLevel;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  onToggleMaster: () => void;
  onOpenPermissions?: () => void;
  onPressAppsMetric: () => void;
  onPressWebsitesMetric: () => void;
  onPressShortsMetric: () => void;
  onPressSavedMetric: () => void;
  onPressQuickFocus: () => void;
  onPressActiveSchedule: () => void;
}

export function FocusBudgetDial({
  masterEnabled,
  isShieldPaused: isShieldPausedProp,
  pauseRemainingMs = 0,
  pauseDurationMinutes = 0,
  needsPermissionSetup = false,
  tierBreakdown,
  activeSchedule,
  appsBlockedToday,
  websitesBlockedToday,
  shortsBlockedToday,
  streakDays,
  strictnessLevel,
  quickFocus,
  quickFocusRemainingMs,
  onToggleMaster,
  onOpenPermissions,
  onPressAppsMetric,
  onPressWebsitesMetric,
  onPressShortsMetric,
  onPressSavedMetric,
  onPressQuickFocus,
  onPressActiveSchedule,
}: FocusBudgetDialProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isPaused = isShieldPausedProp ?? (!masterEnabled || pauseRemainingMs > 0);
  const isWaitingPerms = !isPaused && needsPermissionSetup;
  const isQuickFocusLive = !isPaused && quickFocus.active && quickFocusRemainingMs > 0;
  const isScheduleLive = !isPaused && !isQuickFocusLive && activeSchedule !== null;
  const effectiveActive = !isPaused && !isWaitingPerms;

  const size = 166;
  const strokeWidth = 13;
  const center = size / 2;
  const radius = (size - strokeWidth - 6) / 2;
  const circumference = 2 * Math.PI * radius;

  // Screen time balance metrics (Standby Money-Manager Donut)
  const totalTierSec =
    tierBreakdown.productiveSeconds +
    tierBreakdown.neutralSeconds +
    tierBreakdown.distractingSeconds;
  const totalScreenMinutes = Math.floor(totalTierSec / 60);
  const productiveMinutes = Math.floor(tierBreakdown.productiveSeconds / 60);
  const neutralMinutes = Math.floor(tierBreakdown.neutralSeconds / 60);
  const distractingMinutes = Math.floor(tierBreakdown.distractingSeconds / 60);

  const balanceSegments = useMemo(() => {
    const raw = [
      { key: 'productive', label: 'Produktif', sec: tierBreakdown.productiveSeconds, min: productiveMinutes, color: colors.safe },
      { key: 'neutral', label: 'Netral', sec: tierBreakdown.neutralSeconds, min: neutralMinutes, color: colors.neutral },
      { key: 'distracting', label: 'Mengganggu', sec: tierBreakdown.distractingSeconds, min: distractingMinutes, color: colors.shield },
    ].filter((s) => s.sec > 0);

    if (totalTierSec <= 0 || raw.length === 0) return [];

    // Leave crisp visual separation when rendering multiple segments
    const gapDeg = raw.length > 1 ? 5 : 0;
    const totalGapDeg = gapDeg * raw.length;
    const usableDeg = 360 - totalGapDeg;

    let cursorDeg = -90;
    return raw.map((seg) => {
      const share = seg.sec / totalTierSec;
      const sweepDeg = Math.max(4, share * usableDeg);
      const arcLen = (sweepDeg / 360) * circumference;
      const rotation = cursorDeg;
      cursorDeg += sweepDeg + gapDeg;
      return {
        ...seg,
        arcLen,
        rotation,
      };
    });
  }, [
    tierBreakdown.productiveSeconds,
    tierBreakdown.neutralSeconds,
    tierBreakdown.distractingSeconds,
    productiveMinutes,
    neutralMinutes,
    distractingMinutes,
    totalTierSec,
    circumference,
    colors.safe,
    colors.neutral,
    colors.shield,
  ]);

  // Contextual clockwise countdown ring for Pause / Quick Focus / Active Schedule
  const contextualRing = useMemo(() => {
    const buildClockwiseRing = (color: string, ratio: number) => {
      const clamped = Math.max(0.03, Math.min(1, ratio));
      return {
        color,
        dash: clamped * circumference,
        // Advance start angle clockwise as time elapses so the arc shrinks clockwise (12 -> 3 -> 6 -> 9 -> 12)
        rotation: -90 + (1 - clamped) * 360,
      };
    };

    if (isPaused) {
      if (pauseRemainingMs > 0) {
        const totalMs =
          pauseDurationMinutes > 0
            ? pauseDurationMinutes * 60_000
            : Math.max(60_000, pauseRemainingMs);
        return buildClockwiseRing(colors.warning, pauseRemainingMs / totalMs);
      }
      return {
        color: colors.neutral,
        dash: circumference,
        rotation: -90,
      };
    }
    if (isQuickFocusLive) {
      const totalMs = Math.max(60_000, quickFocus.durationMinutes * 60_000);
      return buildClockwiseRing(colors.primary, quickFocusRemainingMs / totalMs);
    }
    if (isScheduleLive && activeSchedule) {
      return buildClockwiseRing(
        colors.primary,
        activeSchedule.remainingMinutes / Math.max(1, activeSchedule.totalMinutes),
      );
    }
    return null;
  }, [
    isPaused,
    pauseRemainingMs,
    pauseDurationMinutes,
    isQuickFocusLive,
    quickFocus.durationMinutes,
    quickFocusRemainingMs,
    isScheduleLive,
    activeSchedule,
    circumference,
    colors.warning,
    colors.neutral,
    colors.primary,
  ]);

  const strictLabel =
    strictnessLevel === 'strict'
      ? 'Mode Terkunci'
      : strictnessLevel === 'friction'
        ? 'Mode Tegas'
        : 'Mode Sadar';

  const strictIcon: keyof typeof Ionicons.glyphMap =
    strictnessLevel === 'strict'
      ? 'lock-closed'
      : strictnessLevel === 'friction'
        ? 'shield-half-outline'
        : 'leaf-outline';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Pressable
          style={({ pressed }) => [
            styles.statusPill,
            effectiveActive ? styles.statusPillActive : styles.statusPillPaused,
            pressed && styles.pressed,
          ]}
          onPress={isWaitingPerms && onOpenPermissions ? onOpenPermissions : onToggleMaster}
          accessibilityRole="button"
          accessibilityLabel={
            isWaitingPerms
              ? 'Aktifkan izin sistem agar perisai bekerja'
              : effectiveActive
                ? 'Buka Pause perisai fokus'
                : 'Aktifkan kembali perisai fokus'
          }
        >
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: effectiveActive
                  ? colors.safe
                  : isWaitingPerms || pauseRemainingMs > 0
                    ? colors.warning
                    : colors.neutral,
              },
            ]}
          />
          <Text
            style={[
              styles.statusPillText,
              { color: effectiveActive ? colors.text : colors.warning },
            ]}
          >
            {isWaitingPerms
              ? 'Perisai Belum Siap'
              : effectiveActive
                ? 'Perisai Aktif'
                : pauseRemainingMs > 0
                  ? 'Pause Aktif'
                  : 'Perisai Dijeda'}
          </Text>
          <Ionicons
            name={
              isWaitingPerms
                ? 'alert-circle-outline'
                : effectiveActive
                  ? 'pause-outline'
                  : 'play'
            }
            size={13}
            color={effectiveActive ? colors.textMuted : colors.warning}
          />
        </Pressable>

        <View style={styles.topRightBadges}>
          {streakDays > 0 ? (
            <Pressable
              style={({ pressed }) => [styles.streakBadge, pressed && styles.pressed]}
              onPress={onPressSavedMetric}
              accessibilityRole="button"
              accessibilityLabel={`Streak ${streakDays} hari`}
            >
              <Ionicons name="flame-outline" size={12} color={colors.primary} />
              <Text style={styles.streakBadgeText}>{streakDays}h</Text>
            </Pressable>
          ) : null}

          <View style={styles.strictBadge}>
            <Ionicons name={strictIcon} size={12} color={colors.primary} />
            <Text style={styles.strictBadgeText}>{strictLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.dialRow}>
        <View style={[styles.dialWrap, { width: size, height: size }]}>
          <Svg width={size} height={size}>
            <Circle
              cx={center}
              cy={center}
              r={radius}
              stroke={colors.surfaceElevated}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {contextualRing ? (
              <G origin={`${center}, ${center}`} rotation={contextualRing.rotation}>
                <Circle
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={contextualRing.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${contextualRing.dash} ${circumference}`}
                  strokeLinecap="round"
                  fill="none"
                />
              </G>
            ) : (
              balanceSegments.map((seg) => (
                <G key={seg.key} origin={`${center}, ${center}`} rotation={seg.rotation}>
                  <Circle
                    cx={center}
                    cy={center}
                    r={radius}
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${seg.arcLen} ${circumference}`}
                    strokeLinecap={balanceSegments.length === 1 ? 'round' : 'butt'}
                    fill="none"
                  />
                </G>
              ))
            )}
          </Svg>

          <View style={styles.dialCenter}>
            {isPaused ? (
              <>
                <Text style={[styles.dialCaption, { color: colors.warning }]}>PAUSE</Text>
                <Text
                  style={[
                    styles.dialPrimaryValue,
                    { color: pauseRemainingMs > 0 ? colors.warning : colors.textMuted },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {pauseRemainingMs > 0 ? formatCountdownMs(pauseRemainingMs) : 'Dijeda'}
                </Text>
                <Text style={styles.dialSubtext} numberOfLines={2}>
                  Seluruh blokiran dibuka sementara
                </Text>
              </>
            ) : isQuickFocusLive ? (
              <>
                <Text style={[styles.dialCaption, { color: colors.primary }]}>FOKUS INSTAN</Text>
                <Text style={[styles.dialPrimaryValue, { color: colors.primary }]}>
                  {formatCountdownMs(quickFocusRemainingMs)}
                </Text>
                <Text style={styles.dialSubtext} numberOfLines={1}>
                  {quickFocus.title}
                </Text>
              </>
            ) : isScheduleLive && activeSchedule ? (
              <>
                <Text style={[styles.dialCaption, { color: colors.primary }]}>JADWAL AKTIF</Text>
                <Text
                  style={[styles.dialPrimaryValue, { color: colors.primary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatDurationMinutes(activeSchedule.remainingMinutes)}
                </Text>
                <Text style={styles.dialSubtext} numberOfLines={1}>
                  {activeSchedule.title} • s/d {formatMinuteOfDay(activeSchedule.endMinuteOfDay)}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.dialCaption}>LAYAR HARI INI</Text>
                <Text style={styles.dialPrimaryValue} numberOfLines={1} adjustsFontSizeToFit>
                  {totalTierSec === 0
                    ? '0 mnt'
                    : totalScreenMinutes > 0
                      ? formatDurationMinutes(totalScreenMinutes)
                      : '< 1 mnt'}
                </Text>
                <Text style={styles.dialSubtext} numberOfLines={1}>
                  {totalTierSec === 0
                    ? 'Belum ada aktivitas tercatat'
                    : tierBreakdown.distractingSeconds > 0
                      ? `${Math.max(1, Math.round(tierBreakdown.distractingSeconds / 60))} mnt mengganggu`
                      : '100% bebas distraksi'}
                </Text>
              </>
            )}
          </View>
        </View>
      </View>

      {isPaused ? (
        <Pressable
          style={({ pressed }) => [styles.pausedBanner, pressed && styles.pressed]}
          onPress={onToggleMaster}
        >
          <View style={styles.activeFocusLeft}>
            <Ionicons name="lock-open-outline" size={16} color={colors.warning} />
            <Text style={styles.activeFocusText} numberOfLines={1}>
              Semua aturan, short, website, & jadwal dijeda
            </Text>
          </View>
          <Text style={styles.pausedBannerLink}>Aktifkan</Text>
        </Pressable>
      ) : isQuickFocusLive ? (
        <Pressable
          style={({ pressed }) => [styles.activeFocusBanner, pressed && styles.pressed]}
          onPress={onPressQuickFocus}
        >
          <View style={styles.activeFocusLeft}>
            <Ionicons name="flame" size={16} color={colors.primary} />
            <Text style={styles.activeFocusText} numberOfLines={1}>
              {quickFocus.title} sedang berjalan
            </Text>
          </View>
          <Text style={styles.activeFocusLink}>Kelola</Text>
        </Pressable>
      ) : isScheduleLive && activeSchedule ? (
        <Pressable
          style={({ pressed }) => [styles.activeFocusBanner, pressed && styles.pressed]}
          onPress={onPressActiveSchedule}
        >
          <View style={styles.activeFocusLeft}>
            <Ionicons name="calendar" size={15} color={colors.primary} />
            <Text style={styles.activeFocusText} numberOfLines={1}>
              Jadwal {activeSchedule.title} aktif hingga {formatMinuteOfDay(activeSchedule.endMinuteOfDay)}
            </Text>
          </View>
          <Text style={styles.activeFocusLink}>Atur</Text>
        </Pressable>
      ) : balanceSegments.length > 0 ? (
        <Pressable
          style={({ pressed }) => [styles.tierLegendRow, pressed && styles.pressed]}
          onPress={onPressSavedMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat rincian keseimbangan layar di Statistik"
        >
          {balanceSegments.map((seg) => (
            <View key={`leg-${seg.key}`} style={styles.tierLegendItem}>
              <View style={[styles.tierLegendDot, { backgroundColor: seg.color }]} />
              <Text style={styles.tierLegendText}>
                {seg.label} {seg.min > 0 ? `${seg.min}m` : '<1m'}
              </Text>
            </View>
          ))}
        </Pressable>
      ) : null}

      {/* Clean 3-column hairline summary strip: App | Website | Short */}
      <View style={styles.summaryStrip}>
        <Pressable
          style={({ pressed }) => [styles.summaryCell, pressed && styles.pressed]}
          onPress={onPressAppsMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat aturan pembatasan aplikasi"
        >
          <Text style={styles.summaryLabel}>App Ditahan</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {appsBlockedToday}×
          </Text>
        </Pressable>

        <View style={styles.summaryDivider} />

        <Pressable
          style={({ pressed }) => [styles.summaryCell, pressed && styles.pressed]}
          onPress={onPressWebsitesMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat aturan blokir website"
        >
          <Text style={styles.summaryLabel}>Web Ditahan</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>
            {websitesBlockedToday}×
          </Text>
        </Pressable>

        <View style={styles.summaryDivider} />

        <Pressable
          style={({ pressed }) => [styles.summaryCell, pressed && styles.pressed]}
          onPress={onPressShortsMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat pengaturan Short-Feed Shield"
        >
          <Text style={styles.summaryLabel}>Short Ditahan</Text>
          <Text style={[styles.summaryValue, { color: colors.primary }]}>
            {shortsBlockedToday}×
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 12,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
    },
    statusPillActive: {
      backgroundColor: colors.surfaceElevated,
      borderColor: colors.border,
    },
    statusPillPaused: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warning,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: '700',
    },
    topRightBadges: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    streakBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    streakBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    strictBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    strictBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
    },
    dialRow: {
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: 2,
    },
    dialWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    dialCenter: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 22,
    },
    dialCaption: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.6,
      color: colors.textMuted,
      textAlign: 'center',
    },
    dialPrimaryValue: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.text,
      marginTop: 3,
      fontVariant: ['tabular-nums'],
      textAlign: 'center',
    },
    dialSubtext: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.textMuted,
      marginTop: 4,
      fontVariant: ['tabular-nums'],
      textAlign: 'center',
    },
    activeFocusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.primaryLight,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.primary,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 8,
    },
    activeFocusLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    activeFocusText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    activeFocusLink: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    pausedBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.warningBg,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.warning,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 8,
    },
    pausedBannerLink: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.warning,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    metricBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 8,
    },
    pressed: {
      opacity: 0.78,
    },
    tierLegendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: 12,
      paddingTop: 2,
    },
    tierLegendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    tierLegendDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    tierLegendText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    summaryCell: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
    },
    summaryDivider: {
      width: 1,
      height: 24,
      backgroundColor: colors.border,
    },
    summaryLabel: {
      fontSize: 11,
      color: colors.textMuted,
      fontWeight: '500',
    },
    summaryValue: {
      fontSize: 14.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
  });
