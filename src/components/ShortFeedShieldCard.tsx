import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { ShortFeedMode, ShortFeedRule } from '../types/blocker';
import { AppBadgeIcon } from './AppBadgeIcon';

interface ShortFeedShieldCardProps {
  meta: ShortFeedPlatformMeta;
  rule: ShortFeedRule;
  blockedToday: number;
  watchedSecondsToday: number;
  compact?: boolean;
  onToggle: () => void;
  onChangeMode?: (mode: ShortFeedMode) => void;
  onChangeAllowance?: (minutes: number) => void;
}

const ALLOWANCE_CHOICES = [5, 10, 15, 20, 30];

export function ShortFeedShieldCard({
  meta,
  rule,
  blockedToday,
  watchedSecondsToday,
  compact = false,
  onToggle,
  onChangeMode,
  onChangeAllowance,
}: ShortFeedShieldCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const watchedMinutes = Math.floor(watchedSecondsToday / 60);

  return (
    <View style={[styles.card, !rule.enabled && styles.cardDisabled]}>
      <View style={styles.headerRow}>
        <View style={styles.leftRow}>
          <AppBadgeIcon
            iconName={meta.iconName}
            color={meta.color}
            iconUri={meta.iconUri}
            size={40}
            iconSize={20}
            borderRadius={11}
          />
          <View style={styles.titleWrap}>
            <View style={styles.titleLine}>
              <Text style={styles.title} numberOfLines={1}>
                {meta.name}
              </Text>
              {blockedToday > 0 ? (
                <View style={styles.blockedPill}>
                  <Text style={styles.blockedPillText}>{blockedToday}× ditahan</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.subtitle} numberOfLines={compact ? 1 : 2}>
              {rule.enabled
                ? rule.mode === 'block'
                  ? 'Zero-Scroll • Tertutup otomatis saat dibuka'
                  : `Kuota Mikro • ${watchedMinutes}/${rule.allowanceMinutes} mnt hari ini`
                : 'Tidak dibatasi'}
            </Text>
          </View>
        </View>

        <Pressable
          style={[styles.togglePill, rule.enabled ? styles.togglePillOn : styles.togglePillOff]}
          onPress={onToggle}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: rule.enabled }}
          accessibilityLabel={`Blokir ${meta.name}`}
        >
          <View
            style={[
              styles.toggleKnob,
              rule.enabled ? styles.toggleKnobOn : styles.toggleKnobOff,
            ]}
          />
        </Pressable>
      </View>

      {!compact ? (
        <>
          <View style={styles.surfaceSplit}>
            <View style={styles.surfaceLine}>
              <Ionicons name="close-circle-outline" size={14} color={colors.shield} />
              <Text style={styles.surfaceText}>{meta.blockedSurface}</Text>
            </View>
            <View style={styles.surfaceLine}>
              <Ionicons name="checkmark-circle-outline" size={14} color={colors.safe} />
              <Text style={styles.surfaceText}>{meta.safeSurface}</Text>
            </View>
          </View>

          {rule.enabled && onChangeMode ? (
            <View style={styles.modeSection}>
              <View style={styles.modeTabs}>
                <Pressable
                  style={[
                    styles.modeTab,
                    rule.mode === 'block' && styles.modeTabActive,
                  ]}
                  onPress={() => onChangeMode('block')}
                >
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={14}
                    color={rule.mode === 'block' ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.modeTabText,
                      rule.mode === 'block' && styles.modeTabTextActive,
                    ]}
                  >
                    Blokir Total
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.modeTab,
                    rule.mode === 'allowance' && styles.modeTabActive,
                  ]}
                  onPress={() => onChangeMode('allowance')}
                >
                  <Ionicons
                    name="timer-outline"
                    size={14}
                    color={rule.mode === 'allowance' ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.modeTabText,
                      rule.mode === 'allowance' && styles.modeTabTextActive,
                    ]}
                  >
                    Kuota Mikro
                  </Text>
                </Pressable>
              </View>

              {rule.mode === 'allowance' && onChangeAllowance ? (
                <View style={styles.allowanceRow}>
                  <Text style={styles.allowanceLabel}>Jatah/hari:</Text>
                  <View style={styles.allowanceChips}>
                    {ALLOWANCE_CHOICES.map((min) => {
                      const active = rule.allowanceMinutes === min;
                      return (
                        <Pressable
                          key={min}
                          style={[
                            styles.allowanceChip,
                            active && styles.allowanceChipActive,
                          ]}
                          onPress={() => onChangeAllowance(min)}
                        >
                          <Text
                            style={[
                              styles.allowanceChipText,
                              active && styles.allowanceChipTextActive,
                            ]}
                          >
                            {min}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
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
    cardDisabled: {
      opacity: 0.72,
    },
    headerRow: {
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
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleWrap: {
      flex: 1,
      gap: 2,
    },
    titleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    title: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    blockedPill: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    blockedPillText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    subtitle: {
      fontSize: 12,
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
    surfaceSplit: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 9,
      gap: 6,
    },
    surfaceLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    surfaceText: {
      flex: 1,
      fontSize: 11.5,
      color: colors.textMuted,
      lineHeight: 16,
    },
    modeSection: {
      gap: 10,
    },
    modeTabs: {
      flexDirection: 'row',
      gap: 8,
    },
    modeTab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modeTabActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    modeTabText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    modeTabTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    allowanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    allowanceLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    allowanceChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    allowanceChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    allowanceChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    allowanceChipText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    allowanceChipTextActive: {
      color: colors.primary,
    },
  });
