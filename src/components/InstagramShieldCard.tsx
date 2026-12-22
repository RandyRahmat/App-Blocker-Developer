import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  InstagramFeatureShields,
  ShortFeedMode,
  ShortFeedRule,
} from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { AppBadgeIcon } from './AppBadgeIcon';

interface InstagramShieldCardProps {
  meta: ShortFeedPlatformMeta;
  reelsRule: ShortFeedRule;
  reelsBlockedToday: number;
  reelsWatchedSecondsToday: number;
  instagramFeatures: InstagramFeatureShields;
  featureBlockedById?: Record<string, number>;
  onToggleReels: () => void;
  onChangeReelsMode: (mode: ShortFeedMode) => void;
  onChangeReelsAllowance: (minutes: number) => void;
  onToggleFeature: (key: keyof InstagramFeatureShields) => void;
}

const ALLOWANCE_CHOICES = [5, 10, 15, 20, 30];

export function InstagramShieldCard({
  meta,
  reelsRule,
  reelsBlockedToday,
  reelsWatchedSecondsToday,
  instagramFeatures,
  featureBlockedById = {},
  onToggleReels,
  onChangeReelsMode,
  onChangeReelsAllowance,
  onToggleFeature,
}: InstagramShieldCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);

  const watchedMinutes = Math.floor(reelsWatchedSecondsToday / 60);

  const activeNames: string[] = [];
  if (reelsRule.enabled) activeNames.push('Reels');
  if (instagramFeatures.blockExplore) activeNames.push('Explore');
  if (instagramFeatures.blockStories) activeNames.push('Stories');
  if (instagramFeatures.blockSuggestions) activeNames.push('Saran Feed');

  const activeCount = activeNames.length;
  const exploreBlocked = featureBlockedById.instagram_explore ?? 0;
  const storiesBlocked = featureBlockedById.instagram_stories ?? 0;
  const suggestionsBlocked = featureBlockedById.instagram_suggestions ?? 0;
  const totalBlockedToday =
    reelsBlockedToday + exploreBlocked + storiesBlocked + suggestionsBlocked;

  const featureItems: {
    key: keyof InstagramFeatureShields;
    title: string;
    desc: string;
    icon: keyof typeof Ionicons.glyphMap;
    blocked: number;
  }[] = [
    {
      key: 'blockExplore',
      title: 'Explore & Search',
      desc: 'Menutup tab Explore/Pencarian acak & kembali ke Beranda',
      icon: 'compass-outline',
      blocked: exploreBlocked,
    },
    {
      key: 'blockStories',
      title: 'Instagram Stories',
      desc: 'Menutup pemutar Story layar penuh (DM & Profil tetap aman)',
      icon: 'albums-outline',
      blocked: storiesBlocked,
    },
    {
      key: 'blockSuggestions',
      title: 'Saran Feed Baru',
      desc: 'Menahan scroll saat masuk ke "Suggested for you"',
      icon: 'sparkles-outline',
      blocked: suggestionsBlocked,
    },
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
        accessibilityLabel="Buka kontrol fitur Instagram"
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
                Instagram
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
                  {activeCount}/4 aktif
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
                ? `Aktif: ${activeNames.join(', ')}`
                : 'Ketuk untuk atur Reels, Explore, Stories, & Saran Feed'}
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
          {/* 1. Instagram Reels */}
          <View style={styles.featureBlock}>
            <View style={styles.featureRow}>
              <View style={styles.featureLeft}>
                <View style={styles.featureIconBox}>
                  <Ionicons
                    name="flash-off-outline"
                    size={16}
                    color={reelsRule.enabled ? colors.primary : colors.textMuted}
                  />
                </View>
                <View style={styles.featureTextCol}>
                  <View style={styles.featureTitleLine}>
                    <Text style={styles.featureTitle}>Instagram Reels</Text>
                    {reelsBlockedToday > 0 ? (
                      <View style={styles.blockedPill}>
                        <Text style={styles.blockedPillText}>{reelsBlockedToday}×</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.featureDesc}>
                    {reelsRule.enabled
                      ? reelsRule.mode === 'block'
                        ? 'Zero-Scroll • Tertutup otomatis saat dibuka'
                        : `Kuota Mikro • ${watchedMinutes}/${reelsRule.allowanceMinutes} mnt hari ini`
                      : 'Tab & pemutar Reels dibebaskan'}
                  </Text>
                </View>
              </View>

              <Pressable
                style={[
                  styles.togglePill,
                  reelsRule.enabled ? styles.togglePillOn : styles.togglePillOff,
                ]}
                onPress={onToggleReels}
                hitSlop={8}
                accessibilityRole="switch"
                accessibilityState={{ checked: reelsRule.enabled }}
                accessibilityLabel="Blokir Instagram Reels"
              >
                <View
                  style={[
                    styles.toggleKnob,
                    reelsRule.enabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                  ]}
                />
              </Pressable>
            </View>

            {reelsRule.enabled ? (
              <View style={styles.reelsModeWrap}>
                <View style={styles.modeTabs}>
                  <Pressable
                    style={[
                      styles.modeTab,
                      reelsRule.mode === 'block' && styles.modeTabActive,
                    ]}
                    onPress={() => onChangeReelsMode('block')}
                  >
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={13}
                      color={reelsRule.mode === 'block' ? colors.primary : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.modeTabText,
                        reelsRule.mode === 'block' && styles.modeTabTextActive,
                      ]}
                    >
                      Blokir Total
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.modeTab,
                      reelsRule.mode === 'allowance' && styles.modeTabActive,
                    ]}
                    onPress={() => onChangeReelsMode('allowance')}
                  >
                    <Ionicons
                      name="timer-outline"
                      size={13}
                      color={reelsRule.mode === 'allowance' ? colors.primary : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.modeTabText,
                        reelsRule.mode === 'allowance' && styles.modeTabTextActive,
                      ]}
                    >
                      Kuota Mikro
                    </Text>
                  </Pressable>
                </View>

                {reelsRule.mode === 'allowance' ? (
                  <View style={styles.allowanceRow}>
                    <Text style={styles.allowanceLabel}>Jatah/hari:</Text>
                    <View style={styles.allowanceChips}>
                      {ALLOWANCE_CHOICES.map((min) => {
                        const active = reelsRule.allowanceMinutes === min;
                        return (
                          <Pressable
                            key={min}
                            style={[
                              styles.allowanceChip,
                              active && styles.allowanceChipActive,
                            ]}
                            onPress={() => onChangeReelsAllowance(min)}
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

          {/* 2..4. Explore, Stories, Saran Feed */}
          {featureItems.map((item) => {
            const enabled = Boolean(instagramFeatures[item.key]);
            return (
              <View key={item.key} style={styles.featureBlock}>
                <View style={styles.featureRow}>
                  <View style={styles.featureLeft}>
                    <View style={styles.featureIconBox}>
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={enabled ? colors.primary : colors.textMuted}
                      />
                    </View>
                    <View style={styles.featureTextCol}>
                      <View style={styles.featureTitleLine}>
                        <Text style={styles.featureTitle}>{item.title}</Text>
                        {item.blocked > 0 ? (
                          <View style={styles.blockedPill}>
                            <Text style={styles.blockedPillText}>{item.blocked}×</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.featureDesc}>{item.desc}</Text>
                    </View>
                  </View>

                  <Pressable
                    style={[
                      styles.togglePill,
                      enabled ? styles.togglePillOn : styles.togglePillOff,
                    ]}
                    onPress={() => onToggleFeature(item.key)}
                    hitSlop={8}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: enabled }}
                    accessibilityLabel={`Blokir ${item.title}`}
                  >
                    <View
                      style={[
                        styles.toggleKnob,
                        enabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                      ]}
                    />
                  </Pressable>
                </View>
              </View>
            );
          })}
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
    reelsModeWrap: {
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
