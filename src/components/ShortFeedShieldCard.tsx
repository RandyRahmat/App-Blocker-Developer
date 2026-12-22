import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { ShortFeedMode, ShortFeedRule } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { AppBadgeIcon } from './AppBadgeIcon';

export interface ExtraSurfaceFeature {
  key: string;
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  enabled: boolean;
  blockedToday: number;
  onToggle: () => void;
}

interface ShortFeedShieldCardProps {
  meta: ShortFeedPlatformMeta;
  rule: ShortFeedRule;
  blockedToday: number;
  watchedSecondsToday: number;
  extraFeatures?: ExtraSurfaceFeature[];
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
  extraFeatures = [],
  onToggle,
  onChangeMode,
  onChangeAllowance,
}: ShortFeedShieldCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);

  const watchedMinutes = Math.floor(watchedSecondsToday / 60);
  const totalControls = 1 + extraFeatures.length;
  const activeCount =
    (rule.enabled ? 1 : 0) + extraFeatures.filter((feat) => feat.enabled).length;
  const totalBlockedToday =
    blockedToday + extraFeatures.reduce((sum, feat) => sum + feat.blockedToday, 0);

  const activeSummaryParts = [
    ...(rule.enabled ? [extraFeatures.length > 0 ? meta.name.replace(`${meta.appName} `, '') : meta.name] : []),
    ...extraFeatures.filter((feat) => feat.enabled).map((feat) => feat.label),
  ];

  const handleToggleExpand = () => {
    triggerSubtleFeedback(8);
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    } catch {
      // Ignore if layout animation is unsupported
    }
    setExpanded((prev) => !prev);
  };

  return (
    <View style={[styles.card, activeCount === 0 && styles.cardDisabled]}>
      <Pressable
        style={styles.headerRow}
        onPress={handleToggleExpand}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`Buka kontrol ${meta.appName}`}
      >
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
                {meta.appName}
              </Text>
              <View
                style={[
                  styles.countPill,
                  activeCount > 0 ? styles.countPillActive : styles.countPillIdle,
                ]}
              >
                <Text
                  style={[
                    styles.countPillText,
                    activeCount > 0 ? styles.countPillTextActive : styles.countPillTextIdle,
                  ]}
                >
                  {activeCount}/{totalControls} aktif
                </Text>
              </View>
              {totalBlockedToday > 0 ? (
                <View style={styles.blockedPill}>
                  <Text style={styles.blockedPillText}>{totalBlockedToday}× ditahan</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {activeCount > 0
                ? extraFeatures.length > 0
                  ? `Aktif: ${activeSummaryParts.join(' • ')}`
                  : rule.mode === 'block'
                    ? `Aktif: ${meta.name} (Blokir Total)`
                    : `Aktif: ${meta.name} (${watchedMinutes}/${rule.allowanceMinutes} mnt)`
                : extraFeatures.length > 0
                  ? `Ketuk untuk atur fitur ${meta.appName}`
                  : `Ketuk untuk atur ${meta.name}`}
            </Text>
          </View>
        </View>

        <View style={styles.chevronBtn}>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.featuresWrap}>
          <View style={styles.featureBlock}>
            <View style={styles.featureRow}>
              <View style={styles.featureLeft}>
                <View style={styles.featureIconBox}>
                  <Ionicons
                    name="flash-off-outline"
                    size={16}
                    color={rule.enabled ? colors.primary : colors.textMuted}
                  />
                </View>
                <View style={styles.featureTextCol}>
                  <View style={styles.featureTitleLine}>
                    <Text style={styles.featureTitle}>{meta.name}</Text>
                    {blockedToday > 0 ? (
                      <View style={styles.blockedPill}>
                        <Text style={styles.blockedPillText}>{blockedToday}×</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.featureDesc}>
                    {rule.enabled
                      ? rule.mode === 'block'
                        ? 'Zero-Scroll • Tertutup otomatis saat dibuka'
                        : `Kuota Mikro • ${watchedMinutes}/${rule.allowanceMinutes} mnt hari ini`
                      : 'Tidak dibatasi'}
                  </Text>
                </View>
              </View>

              <Pressable
                style={[
                  styles.togglePill,
                  rule.enabled ? styles.togglePillOn : styles.togglePillOff,
                ]}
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
                      size={13}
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
                      size={13}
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
          </View>

          {extraFeatures.map((feat) => (
            <View key={feat.key} style={styles.featureBlock}>
              <View style={styles.featureRow}>
                <View style={styles.featureLeft}>
                  <View style={styles.featureIconBox}>
                    <Ionicons
                      name={feat.icon}
                      size={16}
                      color={feat.enabled ? colors.primary : colors.textMuted}
                    />
                  </View>
                  <View style={styles.featureTextCol}>
                    <View style={styles.featureTitleLine}>
                      <Text style={styles.featureTitle}>{feat.label}</Text>
                      {feat.blockedToday > 0 ? (
                        <View style={styles.blockedPill}>
                          <Text style={styles.blockedPillText}>{feat.blockedToday}×</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.featureDesc}>{feat.description}</Text>
                  </View>
                </View>

                <Pressable
                  style={[
                    styles.togglePill,
                    feat.enabled ? styles.togglePillOn : styles.togglePillOff,
                  ]}
                  onPress={feat.onToggle}
                  hitSlop={8}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: feat.enabled }}
                  accessibilityLabel={feat.label}
                >
                  <View
                    style={[
                      styles.toggleKnob,
                      feat.enabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                    ]}
                  />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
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
      opacity: 0.78,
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
    titleWrap: {
      flex: 1,
      gap: 3,
    },
    titleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    title: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    countPill: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 999,
    },
    countPillActive: {
      backgroundColor: colors.primaryLight,
    },
    countPillIdle: {
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    countPillText: {
      fontSize: 10,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    countPillTextActive: {
      color: colors.primary,
    },
    countPillTextIdle: {
      color: colors.textMuted,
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
    chevronBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    featuresWrap: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 10,
      gap: 8,
    },
    featureBlock: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
      gap: 9,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    featureLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    featureIconBox: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    featureTextCol: {
      flex: 1,
      gap: 2,
    },
    featureTitleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    featureTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    featureDesc: {
      fontSize: 11.5,
      color: colors.textMuted,
      lineHeight: 15,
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
      backgroundColor: colors.surface,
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
    modeSection: {
      gap: 8,
      paddingTop: 2,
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
      gap: 5,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modeTabActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    modeTabText: {
      fontSize: 11.5,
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
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    allowanceChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 5,
    },
    allowanceChip: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.surface,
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
