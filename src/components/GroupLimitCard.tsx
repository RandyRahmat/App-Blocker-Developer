import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { lookupCatalogAppMeta } from '../services/storage';
import { AppLimitGroup, InstalledAppInfo } from '../types/blocker';
import { formatDurationMinutes } from '../utils/timeFormat';
import { AppBadgeIcon } from './AppBadgeIcon';

interface GroupLimitCardProps {
  group: AppLimitGroup;
  usageSecondsByPkg: Record<string, number>;
  installedApps: InstalledAppInfo[];
  onPressEdit: (group: AppLimitGroup) => void;
  onToggleActive: (group: AppLimitGroup) => void;
}

export function GroupLimitCard({
  group,
  usageSecondsByPkg,
  installedApps,
  onPressEdit,
  onToggleActive,
}: GroupLimitCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const installedMap = useMemo(
    () => new Map(installedApps.map((a) => [a.packageName, a])),
    [installedApps],
  );

  const memberApps = useMemo(() => {
    return group.packageNames.map((pkg) => {
      const installed = installedMap.get(pkg);
      const fallback = lookupCatalogAppMeta(pkg, installed?.appName);
      return {
        packageName: pkg,
        iconName: installed?.iconName || fallback.iconName,
        color: installed?.color || fallback.color,
        iconUri: installed?.iconUri ?? null,
      };
    });
  }, [group.packageNames, installedMap]);

  const visibleMemberApps = memberApps.slice(0, 7);
  const extraMemberCount = Math.max(0, memberApps.length - visibleMemberApps.length);

  const totalUsedSec = useMemo(
    () =>
      group.packageNames.reduce(
        (sum, pkg) => sum + (usageSecondsByPkg[pkg] ?? 0),
        0,
      ),
    [group.packageNames, usageSecondsByPkg],
  );

  const totalUsedMin = Math.floor(totalUsedSec / 60);
  const ratio =
    group.dailyLimitMinutes > 0
      ? Math.min(1, totalUsedSec / (group.dailyLimitMinutes * 60))
      : 0;

  const barColor = !group.isActive
    ? colors.neutral
    : ratio >= 1
      ? colors.shield
      : ratio >= 0.8
        ? colors.warning
        : colors.primary;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        !group.isActive && styles.cardInactive,
        pressed && styles.cardPressed,
      ]}
      onPress={() => onPressEdit(group)}
      accessibilityRole="button"
      accessibilityLabel={`Ubah grup kuota ${group.name}`}
    >
      <View style={styles.topRow}>
        <View style={styles.leftRow}>
          <View style={styles.iconBadge}>
            <Ionicons
              name={(group.iconName as keyof typeof Ionicons.glyphMap) || 'layers-outline'}
              size={20}
              color={colors.primary}
            />
          </View>
          <View style={styles.titleCol}>
            <View style={styles.nameRow}>
              <Text style={styles.groupName} numberOfLines={1}>
                {group.name}
              </Text>
              {ratio >= 1 && group.isActive ? (
                <View style={styles.lockedBadge}>
                  <Ionicons name="lock-closed" size={10} color={colors.shield} />
                  <Text style={styles.lockedText}>Terkunci</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.metaText}>
              Kuota gabungan {group.packageNames.length} aplikasi
            </Text>
          </View>
        </View>

        <Pressable
          style={[
            styles.togglePill,
            group.isActive ? styles.togglePillOn : styles.togglePillOff,
          ]}
          onPress={(e) => {
            e.stopPropagation();
            onToggleActive(group);
          }}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: group.isActive }}
        >
          <View
            style={[
              styles.toggleKnob,
              group.isActive ? styles.toggleKnobOn : styles.toggleKnobOff,
            ]}
          />
        </Pressable>
      </View>

      <View style={styles.progressSection}>
        <View style={styles.progressLabels}>
          <Text style={styles.usageLabel}>
            <Text style={[styles.usageStrong, { color: barColor }]}>
              {formatDurationMinutes(totalUsedMin)}
            </Text>{' '}
            / {formatDurationMinutes(group.dailyLimitMinutes)}
          </Text>
          <Text style={styles.remainingText}>
            Sisa {formatDurationMinutes(Math.max(0, group.dailyLimitMinutes - totalUsedMin))}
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

      <View style={styles.membersWrap}>
        {visibleMemberApps.map((app) => (
          <AppBadgeIcon
            key={app.packageName}
            iconName={app.iconName}
            color={app.color}
            iconUri={app.iconUri}
            size={24}
            iconSize={13}
            borderRadius={7}
          />
        ))}
        {extraMemberCount > 0 ? (
          <Text style={styles.extraMembersText}>+{extraMemberCount}</Text>
        ) : null}
      </View>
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
      gap: 11,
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
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 11,
      backgroundColor: colors.primaryLight,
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
    groupName: {
      flexShrink: 1,
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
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
    remainingText: {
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
    membersWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    extraMembersText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
  });
