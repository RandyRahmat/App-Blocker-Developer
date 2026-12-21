import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  COOLDOWN_MINUTE_PRESETS,
  QUICK_MINUTE_PRESETS,
  SESSION_MINUTE_PRESETS,
} from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  AppLimitRule,
  InstalledAppInfo,
  NewAppLimitRuleInput,
} from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatDurationMinutes } from '../utils/timeFormat';
import { AppBadgeIcon } from './AppBadgeIcon';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';

interface RuleBuilderModalProps {
  visible: boolean;
  nativeAvailable?: boolean;
  installedApps: InstalledAppInfo[];
  refreshingApps?: boolean;
  existingRules: AppLimitRule[];
  editingRule: AppLimitRule | null;
  onRefreshApps?: () => void;
  onSave: (input: NewAppLimitRuleInput, editingId?: string) => void;
  onDelete?: (rule: AppLimitRule) => void;
  onClose: () => void;
}

const OPEN_LIMIT_CHOICES = [0, 3, 5, 8, 12, 20];

export function RuleBuilderModal({
  visible,
  nativeAvailable = true,
  installedApps,
  refreshingApps = false,
  existingRules,
  editingRule,
  onRefreshApps,
  onSave,
  onDelete,
  onClose,
}: RuleBuilderModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [step, setStep] = useState<'app' | 'limits'>('app');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<InstalledAppInfo | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [sessionMinutes, setSessionMinutes] = useState(10);
  const [cooldownMinutes, setCooldownMinutes] = useState(15);
  const [openLimitPerDay, setOpenLimitPerDay] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setSearchQuery('');
    if (editingRule) {
      setSelectedApp({
        packageName: editingRule.packageName,
        appName: editingRule.appName,
        iconName: editingRule.iconName,
        color: editingRule.color,
        iconUri: editingRule.iconUri,
      });
      setDailyMinutes(editingRule.dailyLimitMinutes);
      setSessionMinutes(editingRule.sessionLimitMinutes);
      setCooldownMinutes(editingRule.cooldownMinutes > 0 ? editingRule.cooldownMinutes : 15);
      setOpenLimitPerDay(editingRule.openLimitPerDay);
      setStep('limits');
      return;
    }

    setSelectedApp(null);
    setDailyMinutes(30);
    setSessionMinutes(10);
    setCooldownMinutes(15);
    setOpenLimitPerDay(0);
    setStep('app');
  }, [visible, editingRule]);

  const existingPkgMap = useMemo(
    () => new Map(existingRules.map((r) => [r.packageName, r])),
    [existingRules],
  );

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return installedApps;
    return installedApps.filter(
      (item) =>
        item.appName.toLowerCase().includes(q) ||
        item.packageName.toLowerCase().includes(q) ||
        (item.categoryLabel && item.categoryLabel.toLowerCase().includes(q)),
    );
  }, [installedApps, searchQuery]);

  const handlePickApp = (app: InstalledAppInfo) => {
    triggerSubtleFeedback(10);
    setSelectedApp(app);
    const existing = existingPkgMap.get(app.packageName);
    if (existing) {
      setDailyMinutes(existing.dailyLimitMinutes);
      setSessionMinutes(existing.sessionLimitMinutes);
      setCooldownMinutes(existing.cooldownMinutes > 0 ? existing.cooldownMinutes : 15);
      setOpenLimitPerDay(existing.openLimitPerDay);
    }
    setStep('limits');
  };

  const adjustDailyMinutes = (delta: number) => {
    triggerSubtleFeedback(8);
    setDailyMinutes((prev) => Math.max(5, Math.min(480, prev + delta)));
  };

  const handleConfirmSave = () => {
    if (!selectedApp) return;
    onSave(
      {
        packageName: selectedApp.packageName,
        appName: selectedApp.appName,
        iconName: selectedApp.iconName || 'apps-outline',
        color: selectedApp.color || '#0F766E',
        iconUri: selectedApp.iconUri ?? null,
        dailyLimitMinutes: Math.max(5, dailyMinutes),
        sessionLimitMinutes: sessionMinutes,
        cooldownMinutes: sessionMinutes > 0 ? cooldownMinutes : 0,
        openLimitPerDay,
        isActive: editingRule ? editingRule.isActive : true,
      },
      editingRule?.id,
    );
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      onBack={!editingRule && step === 'limits' ? () => setStep('app') : undefined}
      title={
        editingRule
          ? `Atur Batas ${editingRule.appName}`
          : step === 'app'
            ? 'Pilih Aplikasi (1/2)'
            : `Kuota & Sesi ${selectedApp?.appName ?? ''} (2/2)`
      }
      subtitle={
        step === 'app'
          ? 'Pilih aplikasi yang ingin dibatasi durasi bukanya'
          : 'Tentukan kuota harian, pemutus sesi, dan jeda istirahat'
      }
      icon="timer-outline"
      headerRight={
        editingRule && onDelete ? (
          <Pressable
            style={styles.deleteIconBtn}
            onPress={() => {
              onClose();
              onDelete(editingRule);
            }}
            hitSlop={8}
            accessibilityLabel="Hapus aturan aplikasi"
          >
            <Ionicons name="trash-outline" size={18} color={colors.shield} />
          </Pressable>
        ) : undefined
      }
      footer={
        step === 'limits' && selectedApp ? (
          <BottomSheetSaveButton
            label={editingRule ? 'Simpan Perubahan' : 'Aktifkan Batas Waktu'}
            onPress={handleConfirmSave}
          />
        ) : undefined
      }
    >
      {step === 'app' ? (
        <BottomSheetScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Cari aplikasi terinstal (mis. Mobile Legends)..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
              />
              {searchQuery.length > 0 ? (
                <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            {onRefreshApps && nativeAvailable ? (
              <Pressable
                style={styles.refreshBtn}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  onRefreshApps();
                }}
                disabled={refreshingApps}
                accessibilityLabel="Muat ulang daftar aplikasi terinstal"
              >
                <Ionicons
                  name="refresh-outline"
                  size={18}
                  color={refreshingApps ? colors.textMuted : colors.primary}
                />
              </Pressable>
            ) : null}
          </View>

          {!nativeAvailable ? (
            <View style={styles.previewNotice}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
              <Text style={styles.previewNoticeText}>
                Menampilkan katalog contoh. Daftar lengkap aplikasi di HP (seperti game & aplikasi lain) muncul otomatis saat menjalankan APK / Development Build Android.
              </Text>
            </View>
          ) : null}

          <View style={styles.appList}>
            {filteredApps.map((app) => {
              const existing = existingPkgMap.get(app.packageName);
              return (
                <Pressable
                  key={app.packageName}
                  style={({ pressed }) => [
                    styles.appOptionRow,
                    existing && styles.appOptionExisting,
                    pressed && styles.appOptionPressed,
                  ]}
                  onPress={() => handlePickApp(app)}
                >
                  <View style={styles.appOptionLeft}>
                    <AppBadgeIcon
                      iconName={app.iconName}
                      color={app.color}
                      iconUri={app.iconUri}
                      size={38}
                      iconSize={19}
                      borderRadius={10}
                    />
                    <View style={styles.appOptionTextCol}>
                      <Text style={styles.appOptionName} numberOfLines={1}>
                        {app.appName}
                      </Text>
                      <Text style={styles.appOptionMeta} numberOfLines={1}>
                        {existing
                          ? `Sudah diatur: ${formatDurationMinutes(existing.dailyLimitMinutes)}/hari`
                          : app.categoryLabel || app.packageName}
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </BottomSheetScrollView>
      ) : (
        <BottomSheetScrollView contentContainerStyle={styles.body}>
          {selectedApp ? (
            <View style={styles.selectedHeaderCard}>
              <View style={styles.appOptionLeft}>
                <AppBadgeIcon
                  iconName={selectedApp.iconName}
                  color={selectedApp.color}
                  iconUri={selectedApp.iconUri}
                  size={38}
                  iconSize={20}
                  borderRadius={10}
                />
                <View style={styles.appOptionTextCol}>
                  <Text style={styles.appOptionName}>{selectedApp.appName}</Text>
                  <Text style={styles.appOptionMeta} numberOfLines={1}>
                    {selectedApp.packageName}
                  </Text>
                </View>
              </View>
              {!editingRule ? (
                <Pressable
                  style={styles.changeAppChip}
                  onPress={() => setStep('app')}
                >
                  <Text style={styles.changeAppChipText}>Ganti</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* 1. Daily Time Quota Stepper + Presets */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionTopRow}>
              <View>
                <Text style={styles.sectionTitle}>Kuota Waktu Harian</Text>
                <Text style={styles.sectionSub}>
                  Total maksimal aplikasi boleh dibuka per hari
                </Text>
              </View>
            </View>

            <View style={styles.stepperRow}>
              <Pressable
                style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
                onPress={() => adjustDailyMinutes(-5)}
              >
                <Text style={styles.stepBtnText}>-5m</Text>
              </Pressable>

              <View style={styles.minuteDisplayBox}>
                <Text style={styles.minuteDisplayValue}>
                  {formatDurationMinutes(dailyMinutes)}
                </Text>
                <Text style={styles.minuteDisplaySub}>{dailyMinutes} menit / hari</Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
                onPress={() => adjustDailyMinutes(5)}
              >
                <Text style={styles.stepBtnText}>+5m</Text>
              </Pressable>
            </View>

            <View style={styles.chipsWrap}>
              {QUICK_MINUTE_PRESETS.map((min) => {
                const selected = dailyMinutes === min;
                return (
                  <Pressable
                    key={min}
                    style={[styles.presetChip, selected && styles.presetChipSelected]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setDailyMinutes(min);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        selected && styles.presetChipTextSelected,
                      ]}
                    >
                      {formatDurationMinutes(min)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 2. Session Breaker + Cooldown */}
          <View style={styles.sectionCard}>
            <View>
              <Text style={styles.sectionTitle}>Pemutus Sesi Sekali Buka</Text>
              <Text style={styles.sectionSub}>
                Cegah lupa waktu dengan membatasi durasi sekali buka lalu wajib jeda
              </Text>
            </View>

            <View style={styles.chipsWrap}>
              {SESSION_MINUTE_PRESETS.map((min) => {
                const selected = sessionMinutes === min;
                return (
                  <Pressable
                    key={min}
                    style={[styles.presetChip, selected && styles.presetChipSelected]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setSessionMinutes(min);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        selected && styles.presetChipTextSelected,
                      ]}
                    >
                      {min === 0 ? 'Tanpa Batas Sesi' : `${min} mnt`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {sessionMinutes > 0 ? (
              <View style={styles.subControlBox}>
                <Text style={styles.subControlLabel}>
                  Durasi Jeda Istirahat (Cooldown):
                </Text>
                <View style={styles.chipsWrap}>
                  {COOLDOWN_MINUTE_PRESETS.map((cd) => {
                    const selected = cooldownMinutes === cd;
                    return (
                      <Pressable
                        key={cd}
                        style={[styles.presetChip, selected && styles.presetChipSelected]}
                        onPress={() => {
                          triggerSubtleFeedback(8);
                          setCooldownMinutes(cd);
                        }}
                      >
                        <Text
                          style={[
                            styles.presetChipText,
                            selected && styles.presetChipTextSelected,
                          ]}
                        >
                          Jeda {cd}m
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          {/* 3. Open Frequency Limit */}
          <View style={styles.sectionCard}>
            <View>
              <Text style={styles.sectionTitle}>Batas Frekuensi Buka (Opsional)</Text>
              <Text style={styles.sectionSub}>
                Rem refleks membuka aplikasi berulang kali tanpa tujuan jelas
              </Text>
            </View>

            <View style={styles.chipsWrap}>
              {OPEN_LIMIT_CHOICES.map((count) => {
                const selected = openLimitPerDay === count;
                return (
                  <Pressable
                    key={count}
                    style={[styles.presetChip, selected && styles.presetChipSelected]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setOpenLimitPerDay(count);
                    }}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        selected && styles.presetChipTextSelected,
                      ]}
                    >
                      {count === 0 ? 'Bebas' : `Maks ${count}×`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </BottomSheetScrollView>
      )}
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 20,
      gap: 14,
    },
    deleteIconBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.shieldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    searchBox: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    refreshBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewNotice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: colors.primaryLight,
      borderRadius: 11,
      padding: 10,
    },
    previewNoticeText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.text,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
      paddingVertical: 2,
    },
    appList: {
      gap: 8,
    },
    appOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 11,
      gap: 10,
    },
    appOptionExisting: {
      borderColor: colors.primary,
    },
    appOptionPressed: {
      opacity: 0.8,
    },
    appOptionLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    appIconImg: {
      width: 38,
      height: 38,
      borderRadius: 10,
    },
    appIconBadge: {
      width: 38,
      height: 38,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appOptionTextCol: {
      flex: 1,
      gap: 2,
    },
    appOptionName: {
      fontSize: 14.5,
      fontWeight: '700',
      color: colors.text,
    },
    appOptionMeta: {
      fontSize: 11.5,
      color: colors.textMuted,
    },
    selectedHeaderCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 10,
    },
    changeAppChip: {
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    changeAppChipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    sectionCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    sectionTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    sectionSub: {
      fontSize: 11.5,
      color: colors.textMuted,
      marginTop: 2,
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    stepBtn: {
      width: 56,
      height: 50,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnPressed: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    stepBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplayBox: {
      flex: 1,
      height: 56,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    minuteDisplayValue: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplaySub: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    presetChip: {
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetChipSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    presetChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    presetChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    subControlBox: {
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 8,
    },
    subControlLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
    },
  });
