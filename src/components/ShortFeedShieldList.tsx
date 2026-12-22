import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ShortFeedPlatformMeta } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  DailyFocusLog,
  FacebookFeatureShields,
  InstagramFeatureShields,
  ShortFeedMode,
  ShortFeedPlatformId,
  ShortFeedRule,
  TikTokFeatureShields,
} from '../types/blocker';
import { InstagramShieldCard } from './InstagramShieldCard';
import { ExtraSurfaceFeature, ShortFeedShieldCard } from './ShortFeedShieldCard';

interface ShortFeedShieldListProps {
  platforms: ShortFeedPlatformMeta[];
  shortFeedRules: ShortFeedRule[];
  instagramFeatures: InstagramFeatureShields;
  facebookFeatures: FacebookFeatureShields;
  tiktokFeatures: TikTokFeatureShields;
  todayLog: DailyFocusLog;
  onToggleShortFeed: (platformId: ShortFeedPlatformId) => void;
  onChangeShortFeedMode: (platformId: ShortFeedPlatformId, mode: ShortFeedMode) => void;
  onChangeShortFeedAllowance: (platformId: ShortFeedPlatformId, minutes: number) => void;
  onToggleInstagramFeature: (key: keyof InstagramFeatureShields) => void;
  onToggleFacebookFeature: (key: keyof FacebookFeatureShields) => void;
  onToggleTikTokFeature: (key: keyof TikTokFeatureShields) => void;
}

export function ShortFeedShieldList({
  platforms,
  shortFeedRules,
  instagramFeatures,
  facebookFeatures,
  tiktokFeatures,
  todayLog,
  onToggleShortFeed,
  onChangeShortFeedMode,
  onChangeShortFeedAllowance,
  onToggleInstagramFeature,
  onToggleFacebookFeature,
  onToggleTikTokFeature,
}: ShortFeedShieldListProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const shortMap = useMemo(
    () => new Map(shortFeedRules.map((r) => [r.platformId, r])),
    [shortFeedRules],
  );

  if (platforms.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Ionicons name="flash-off-outline" size={26} color={colors.primary} />
        <Text style={styles.emptyTitle}>Belum ada aplikasi Short-Feed terinstal</Text>
        <Text style={styles.emptySub}>
          Platform seperti Instagram, YouTube, TikTok, Douyin, Facebook, atau X akan tampil otomatis jika terpasang di HP-mu.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {platforms.map((meta) => {
        const rule = shortMap.get(meta.id) ?? {
          platformId: meta.id,
          enabled: false,
          mode: 'block' as const,
          allowanceMinutes: 10,
        };
        if (meta.id === 'instagram_reels') {
          return (
            <InstagramShieldCard
              key={meta.id}
              meta={meta}
              reelsRule={rule}
              reelsBlockedToday={todayLog.shortBlockedByPlatform[meta.id] ?? 0}
              reelsWatchedSecondsToday={todayLog.shortSecondsByPlatform[meta.id] ?? 0}
              instagramFeatures={instagramFeatures}
              featureBlockedById={todayLog.featureBlockedById}
              onToggleReels={() => onToggleShortFeed(meta.id)}
              onChangeReelsMode={(mode) => onChangeShortFeedMode(meta.id, mode)}
              onChangeReelsAllowance={(min) => onChangeShortFeedAllowance(meta.id, min)}
              onToggleFeature={onToggleInstagramFeature}
            />
          );
        }
        const extraFeatures: ExtraSurfaceFeature[] =
          meta.id === 'facebook_reels'
            ? [
                {
                  key: 'facebook_stories',
                  label: 'Facebook Stories',
                  description:
                    'Menutup layar pemutar Story full-screen saat dibuka tanpa mengganggu Beranda',
                  icon: 'albums-outline',
                  enabled: facebookFeatures.blockStories,
                  blockedToday: todayLog.featureBlockedById?.facebook_stories ?? 0,
                  onToggle: () => onToggleFacebookFeature('blockStories'),
                },
              ]
            : meta.id === 'tiktok'
              ? [
                  {
                    key: 'tiktok_stories',
                    label: 'TikTok Stories',
                    description:
                      'Menutup pemutar Story TikTok saat dibuka (berlaku saat kuota mikro aktif atau FYP tidak diblokir)',
                    icon: 'albums-outline',
                    enabled: tiktokFeatures.blockStories,
                    blockedToday: todayLog.featureBlockedById?.tiktok_stories ?? 0,
                    onToggle: () => onToggleTikTokFeature('blockStories'),
                  },
                ]
              : [];

        return (
          <ShortFeedShieldCard
            key={meta.id}
            meta={meta}
            rule={rule}
            blockedToday={todayLog.shortBlockedByPlatform[meta.id] ?? 0}
            watchedSecondsToday={todayLog.shortSecondsByPlatform[meta.id] ?? 0}
            extraFeatures={extraFeatures}
            onToggle={() => onToggleShortFeed(meta.id)}
            onChangeMode={(mode) => onChangeShortFeedMode(meta.id, mode)}
            onChangeAllowance={(min) => onChangeShortFeedAllowance(meta.id, min)}
          />
        );
      })}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: {
      gap: 10,
    },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      alignItems: 'center',
      gap: 6,
    },
    emptyTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    emptySub: {
      fontSize: 11.5,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 16,
    },
  });
