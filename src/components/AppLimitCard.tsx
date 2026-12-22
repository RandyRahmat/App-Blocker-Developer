import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { AppLimitRule } from '../types/blocker';
import { formatDurationMinutes } from '../utils/timeFormat';
import { AppBadgeIcon } from './AppBadgeIcon';

interface AppLimitCardProps {
  rule: AppLimitRule;
  usedSecondsToday: number;
  opensToday: number;
  cooldownUntilMs?: number;
  groupNames?: string[];
  scheduleNames?: string[];
  isScheduledNow?: boolean;
  onPressEdit: (rule: AppLimitRule) => void;
  onToggleActive: (rule: AppLimitRule) => void;
}

export function AppLimitCard({
  rule,
  usedSecondsToday,
  opensToday,
  cooldownUntilMs = 0,
  groupNames = [],
  scheduleNames = [],
  isScheduledNow = false,
  onPressEdit,
  onToggleActive,
}: AppLimitCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const isAlwaysBlocked = Boolean(rule.alwaysBlocked);
  const isScheduleOnly = !isAlwaysBlocked && rule.dailyLimitMinutes <= 0 && scheduleNames.length > 0;
  const usedMinutes = Math.floor(usedSecondsToday / 60);
  const ratio =
    !isAlwaysBlocked && rule.dailyLimitMinutes > 0
      ? Math.min(1, usedSecondsToday / (rule.dailyLimitMinutes * 60))
      : 0;

  const now = Date.now();
  const inCooldown = cooldownUntilMs > now;
  const cooldownRemMin = inCooldown ? Math.max(1, Math.ceil((cooldownUntilMs - now) / 60000)) : 0;

  const barColor = !rule.isActive
    ? colors.neutral
    : isAlwaysBlocked || isScheduledNow || ratio >= 1
      ? colors.shield
      : ratio >= 0.8 || inCooldown
        ? colors.warning
        : colors.primary;

  const metaParts: string[] = [];
  if (isAlwaysBlocked) {
    metaParts.push('Blokir Mutlak • Terkunci setiap saat');
  } else if (isScheduleOnly) {
    metaParts.push('Blokir Mutlak Terjadwal');
  } else {
    if (rule.sessionLimitMinutes > 0) {
      metaParts.push(
        `Sesi ${rule.sessionLimitMinutes}m • Jeda ${rule.cooldownMinutes > 0 ? rule.cooldownMinutes : 10}m`,
      );
    }
    if (rule.openLimitPerDay > 0) {
      metaParts.push(`Maks ${rule.openLimitPerDay}× buka`);
    }
    if (rule.promptOnOpen) {
      metaParts.push('Tanya durasi');
    }
  }
  if (groupNames.length > 0) {
    metaParts.push(`Grup: ${groupNames.join(', ')}`);
  }
  if (scheduleNames.length > 0) {
    metaParts.push(`Jadwal: ${scheduleNames.join(', ')}`);
  }
  if (metaParts.length === 0) {
    metaParts.push('Batas kuota harian');
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        !rule.isActive && styles.cardInactive,
        pressed && styles.cardPressed,
      ]}
      onPress={() => onPressEdit(rule)}
      accessibilityRole="button"
      accessibilityLabel={`Ubah batas aplikasi ${rule.appName}`}
    >
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <AppBadgeIcon
            iconName={rule.iconName}
            color={rule.color}
            iconUri={rule.iconUri}
            size={40}
            iconSize={20}
            borderRadius={11}
          />

          <View style={styles.titleCol}>
            <View style={styles.nameRow}>
              <Text style={styles.appName} numberOfLines={1}>
                {rule.appName}
              </Text>
              {isAlwaysBlocked && rule.isActive ? (
                <View style={styles.lockedBadge}>
                  <Ionicons name="lock-closed" size={10} color={colors.shield} />
                  <Text style={styles.lockedText}>Mutlak</Text>
                </View>
              ) : isScheduledNow && rule.isActive ? (
                <View style={styles.lockedBadge}>
                  <Ionicons name="time" size={10} color={colors.shield} />
                  <Text style={styles.lockedText}>Jadwal Aktif</Text>
                </View>
              ) : inCooldown && rule.isActive ? (
                <View style={styles.cooldownBadge}>
                  <Ionicons name="hourglass-outline" size={10} color={colors.warning} />
                  <Text style={styles.cooldownText}>Jeda {cooldownRemMin}m</Text>
                </View>
              ) : ratio >= 1 && rule.isActive ? (
                <View style={styles.lockedBadge}>
                  <Ionicons name="lock-closed" size={10} color={colors.shield} />
                  <Text style={styles.lockedText}>Terkunci</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.metaText} numberOfLines={1}>
              {metaParts.join('  •  ')}
            </Text>
          </View>
        </View>

        <Pressable
          style={[
            styles.togglePill,
            rule.isActive ? styles.togglePillOn : styles.togglePillOff,
          ]}
          onPress={(e) => {
            e.stopPropagation();
            onToggleActive(rule);
          }}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: rule.isActive }}
          accessibilityLabel={`Aktifkan batas ${rule.appName}`}
        >
          <View
            style={[
              styles.toggleKnob,
              rule.isActive ? styles.toggleKnobOn : styles.toggleKnobOff,
            ]}
          />
        </Pressable>
      </View>

      {isAlwaysBlocked || isScheduleOnly ? (
        <View style={styles.alwaysBlockedBar}>
          <View style={styles.alwaysBlockedLeft}>
            <Ionicons
              name={isAlwaysBlocked ? 'ban-outline' : 'calendar-outline'}
              size={14}
              color={
                !rule.isActive
                  ? colors.textMuted
                  : isAlwaysBlocked || isScheduledNow
                    ? colors.shield
                    : colors.primary
              }
            />
            <Text
              style={[
                styles.alwaysBlockedText,
                !rule.isActive
                  ? { color: colors.textMuted }
                  : !isAlwaysBlocked && !isScheduledNow
                    ? { color: colors.primary }
                    : undefined,
              ]}
            >
              {!rule.isActive
                ? 'Aturan dijeda'
                : isAlwaysBlocked
                  ? 'Diblokir penuh tanpa kuota harian'
                  : isScheduledNow
                    ? 'Sedang dikunci mutlak oleh jadwal'
                    : 'Aktif otomatis saat jam jadwal'}
            </Text>
          </View>
          <Text style={styles.opensText}>{opensToday}× dibuka</Text>
        </View>
      ) : (
        <View style={styles.progressSection}>
          <View style={styles.progressLabels}>
            <Text style={styles.usageLabel}>
              <Text style={[styles.usageStrong, { color: barColor }]}>
                {formatDurationMinutes(usedMinutes)}
              </Text>{' '}
              / {formatDurationMinutes(rule.dailyLimitMinutes)}
            </Text>
            <Text style={styles.opensText}>
              {opensToday}× dibuka{rule.openLimitPerDay > 0 ? ` / ${rule.openLimitPerDay}×` : ''}
            </Text>
          </View>

          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${Math.max(ratio > 0 ? 4 : 0, Math.round(ratio * 100))}%`,
                  backgroundColor: barColor,
                },
              ]}
            />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    cardInactive: {
      opacity: 0.68,
    },
    cardPressed: {
      borderColor: colors.primary,
      opacity: 0.85,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    leftRow: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    appIconImage: {
      width: 40,
      height: 40,
      borderRadius: 11,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleCol: {
      flex: 1,
      gap: 2,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    appName: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    cooldownBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.warningBg,
    },
    cooldownText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.warning,
      fontVariant: ['tabular-nums'],
    },
    lockedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.shieldBg,
    },
    lockedText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.shield,
    },
    metaText: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    togglePill: {
      width: 44,
      height: 25,
      borderRadius: 999,
      padding: 3,
      justifyContent: 'center',
    },
    togglePillOn: {
      backgroundColor: colors.primary,
      alignItems: 'flex-end',
    },
    togglePillOff: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'flex-start',
    },
    toggleKnob: {
      width: 19,
      height: 19,
      borderRadius: 10,
    },
    toggleKnobOn: {
      backgroundColor: '#FFFFFF',
    },
    toggleKnobOff: {
      backgroundColor: colors.textMuted,
    },
    progressSection: {
      gap: 6,
    },
    progressLabels: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    usageLabel: {
      fontSize: 12,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    usageStrong: {
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    opensText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    barTrack: {
      height: 6,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      overflow: 'hidden',
    },
    barFill: {
      height: '100%',
      borderRadius: 999,
    },
    alwaysBlockedBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    alwaysBlockedLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    alwaysBlockedText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.shield,
    },
  });
