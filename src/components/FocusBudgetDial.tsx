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
} from '../utils/timeFormat';

interface FocusBudgetDialProps {
  masterEnabled: boolean;
  isShieldPaused?: boolean;
  pauseRemainingMs?: number;
  totalBudgetMinutes: number;
  usedMinutesToday: number;
  remainingBudgetMinutes: number;
  shortsBlockedToday: number;
  savedMinutesToday: number;
  streakDays: number;
  strictnessLevel: StrictnessLevel;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  onToggleMaster: () => void;
  onPressShortsMetric: () => void;
  onPressSavedMetric: () => void;
  onPressQuickFocus: () => void;
}

export function FocusBudgetDial({
  masterEnabled,
  isShieldPaused: isShieldPausedProp,
  pauseRemainingMs = 0,
  totalBudgetMinutes,
  usedMinutesToday,
  remainingBudgetMinutes,
  shortsBlockedToday,
  savedMinutesToday,
  streakDays,
  strictnessLevel,
  quickFocus,
  quickFocusRemainingMs,
  onToggleMaster,
  onPressShortsMetric,
  onPressSavedMetric,
  onPressQuickFocus,
}: FocusBudgetDialProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isPaused = isShieldPausedProp ?? (!masterEnabled || pauseRemainingMs > 0);
  const effectiveActive = !isPaused;

  const size = 188;
  const strokeWidth = 16;
  const center = size / 2;
  const radius = (size - strokeWidth - 8) / 2;
  const circumference = 2 * Math.PI * radius;

  const usageRatio =
    totalBudgetMinutes > 0 ? Math.min(1, usedMinutesToday / totalBudgetMinutes) : 0;
  const remainingRatio = totalBudgetMinutes > 0 ? Math.max(0, 1 - usageRatio) : 1;

  const dialColor = isPaused
    ? pauseRemainingMs > 0
      ? colors.warning
      : colors.neutral
    : quickFocus.active
      ? colors.primary
      : usageRatio >= 1
        ? colors.shield
        : usageRatio >= 0.8
          ? colors.warning
          : colors.primary;

  const activeDash = isPaused
    ? circumference
    : Math.max(
        effectiveActive && remainingRatio > 0 ? 4 : 0,
        remainingRatio * circumference,
      );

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
          onPress={onToggleMaster}
          accessibilityRole="button"
          accessibilityLabel={effectiveActive ? 'Buka Mode Pause perisai fokus' : 'Aktifkan kembali perisai fokus'}
        >
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: effectiveActive
                  ? colors.safe
                  : pauseRemainingMs > 0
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
            {effectiveActive
              ? 'Perisai Aktif'
              : pauseRemainingMs > 0
                ? 'Mode Pause Aktif'
                : 'Perisai Dijeda'}
          </Text>
          <Ionicons
            name={effectiveActive ? 'pause-outline' : 'play'}
            size={13}
            color={effectiveActive ? colors.textMuted : colors.warning}
          />
        </Pressable>

        <View style={styles.strictBadge}>
          <Ionicons name={strictIcon} size={12} color={colors.primary} />
          <Text style={styles.strictBadgeText}>{strictLabel}</Text>
        </View>
      </View>

      <View style={styles.dialRow}>
        <View style={[styles.dialWrap, { width: size, height: size }]}>
          <Svg width={size} height={size}>
            <G origin={`${center}, ${center}`} rotation={-90}>
              <Circle
                cx={center}
                cy={center}
                r={radius}
                stroke={colors.surfaceElevated}
                strokeWidth={strokeWidth}
                fill="none"
              />
              {activeDash > 0 ? (
                <Circle
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={dialColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${activeDash} ${circumference}`}
                  strokeLinecap="round"
                  fill="none"
                />
              ) : null}
            </G>
          </Svg>

          <View style={styles.dialCenter}>
            {isPaused ? (
              <>
                <Text style={[styles.dialCaption, { color: colors.warning }]}>MODE PAUSE</Text>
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
            ) : quickFocus.active && quickFocusRemainingMs > 0 ? (
              <>
                <Text style={styles.dialCaption}>FOKUS INSTAN</Text>
                <Text style={[styles.dialPrimaryValue, { color: colors.primary }]}>
                  {formatCountdownMs(quickFocusRemainingMs)}
                </Text>
                <Text style={styles.dialSubtext} numberOfLines={1}>
                  {quickFocus.title}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.dialCaption}>SISA KUOTA HARI INI</Text>
                <Text
                  style={[
                    styles.dialPrimaryValue,
                    usageRatio >= 1 && { color: colors.shield },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {totalBudgetMinutes > 0
                    ? formatDurationMinutes(remainingBudgetMinutes)
                    : 'Bebas'}
                </Text>
                <Text style={styles.dialSubtext}>
                  {totalBudgetMinutes > 0
                    ? `Terpakai ${formatDurationMinutes(usedMinutesToday)} / ${formatDurationMinutes(totalBudgetMinutes)}`
                    : 'Belum ada kuota aktif'}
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
      ) : quickFocus.active && quickFocusRemainingMs > 0 ? (
        <Pressable
          style={({ pressed }) => [styles.activeFocusBanner, pressed && styles.pressed]}
          onPress={onPressQuickFocus}
        >
          <View style={styles.activeFocusLeft}>
            <Ionicons name="flame" size={16} color={colors.primary} />
            <Text style={styles.activeFocusText} numberOfLines={1}>
              {quickFocus.title} sedang berjalan {quickFocus.strict ? '(Terkunci)' : ''}
            </Text>
          </View>
          <Text style={styles.activeFocusLink}>Kelola</Text>
        </Pressable>
      ) : null}

      <View style={styles.metricsRow}>
        <Pressable
          style={({ pressed }) => [styles.metricBox, pressed && styles.metricBoxPressed]}
          onPress={onPressShortsMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat pengaturan Short-Feed Shield"
        >
          <View style={[styles.metricIconBadge, { backgroundColor: colors.primaryLight }]}>
            <Ionicons name="flash-off-outline" size={16} color={colors.primary} />
          </View>
          <View style={styles.metricTextCol}>
            <Text style={styles.metricLabel}>Short Feed Ditahan</Text>
            <Text style={[styles.metricValue, { color: colors.primary }]}>
              {shortsBlockedToday}× hari ini
            </Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.metricBox, pressed && styles.metricBoxPressed]}
          onPress={onPressSavedMetric}
          accessibilityRole="button"
          accessibilityLabel="Lihat statistik waktu terselamatkan"
        >
          <View style={[styles.metricIconBadge, { backgroundColor: colors.safeBg }]}>
            <Ionicons name="hourglass-outline" size={16} color={colors.safe} />
          </View>
          <View style={styles.metricTextCol}>
            <Text style={styles.metricLabel}>Waktu Terselamatkan</Text>
            <Text style={[styles.metricValue, { color: colors.safe }]}>
              +{formatDurationMinutes(savedMinutesToday)}
            </Text>
          </View>
        </Pressable>
      </View>

      <Pressable
        style={({ pressed }) => [styles.streakStrip, pressed && styles.metricBoxPressed]}
        onPress={onPressSavedMetric}
      >
        <View style={styles.streakLeft}>
          <Ionicons
            name={streakDays > 0 ? 'sparkles' : 'calendar-clear-outline'}
            size={14}
            color={streakDays > 0 ? colors.primary : colors.textMuted}
          />
          <Text style={styles.streakLabel}>Disiplin Sesuai Anggaran Waktu</Text>
        </View>
        <Text
          style={[
            styles.streakValue,
            { color: streakDays > 0 ? colors.primary : colors.textMuted },
          ]}
        >
          {streakDays > 0 ? `${streakDays} hari berturut` : 'Mulai hari ini'}
        </Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 14,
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
      fontSize: 27,
      fontWeight: '700',
      color: colors.text,
      marginTop: 4,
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
    metricBoxPressed: {
      opacity: 0.78,
      borderColor: colors.primary,
    },
    pressed: {
      opacity: 0.8,
    },
    metricIconBadge: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metricTextCol: {
      flex: 1,
    },
    metricLabel: {
      fontSize: 11,
      color: colors.textMuted,
    },
    metricValue: {
      fontSize: 13,
      fontWeight: '700',
      marginTop: 2,
      fontVariant: ['tabular-nums'],
    },
    streakStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    streakLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    streakLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    streakValue: {
      fontSize: 12,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
  });
