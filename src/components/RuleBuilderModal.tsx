import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { DAY_SHORT_LABELS } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  AppLimitRule,
  FocusSchedule,
  InstalledAppInfo,
  NewAppLimitRuleInput,
  NewFocusScheduleInput,
} from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatDurationMinutes, formatMinuteOfDay } from '../utils/timeFormat';
import { AppBadgeIcon } from './AppBadgeIcon';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';
import { MinuteSlider } from './MinuteSlider';

interface RuleBuilderModalProps {
  visible: boolean;
  nativeAvailable?: boolean;
  installedApps: InstalledAppInfo[];
  refreshingApps?: boolean;
  existingRules: AppLimitRule[];
  schedules?: FocusSchedule[];
  editingRule: AppLimitRule | null;
  onRefreshApps?: () => void;
  onSave: (
    input: NewAppLimitRuleInput,
    editingId?: string,
    afterSave?: () => void,
  ) => void;
  onSyncAppSchedules?: (
    packageName: string,
    selectedScheduleIds: string[],
    newSchedule?: NewFocusScheduleInput,
  ) => void;
  onDelete?: (rule: AppLimitRule) => void;
  onClose: () => void;
}

export function RuleBuilderModal({
  visible,
  nativeAvailable = true,
  installedApps,
  refreshingApps = false,
  existingRules,
  schedules = [],
  editingRule,
  onRefreshApps,
  onSave,
  onSyncAppSchedules,
  onDelete,
  onClose,
}: RuleBuilderModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [step, setStep] = useState<'app' | 'limits'>('app');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<InstalledAppInfo | null>(null);
  const [alwaysBlocked, setAlwaysBlocked] = useState(false);
  const [blockScope, setBlockScope] = useState<'always' | 'schedule'>('always');
  const [selectedScheduleIds, setSelectedScheduleIds] = useState<string[]>([]);
  const [createInlineSchedule, setCreateInlineSchedule] = useState(false);
  const [inlineDays, setInlineDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [inlineStartH, setInlineStartH] = useState('09');
  const [inlineStartM, setInlineStartM] = useState('00');
  const [inlineEndH, setInlineEndH] = useState('17');
  const [inlineEndM, setInlineEndM] = useState('00');
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [sessionLimitEnabled, setSessionLimitEnabled] = useState(false);
  const [sessionMinutes, setSessionMinutes] = useState(15);
  const [cooldownMinutes, setCooldownMinutes] = useState(15);
  const [openLimitEnabled, setOpenLimitEnabled] = useState(false);
  const [openLimitPerDay, setOpenLimitPerDay] = useState(5);
  const [promptOnOpen, setPromptOnOpen] = useState(false);

  const specificAppSchedules = useMemo(
    () => schedules.filter((s) => s.targetPackages.length > 0),
    [schedules],
  );

  const initScheduleLinkState = (pkg: string, rule?: AppLimitRule) => {
    const linkedIds = schedules
      .filter((s) => s.targetPackages.includes(pkg))
      .map((s) => s.id);
    setSelectedScheduleIds(linkedIds);
    const isScheduledRule = Boolean(
      rule && !rule.alwaysBlocked && rule.dailyLimitMinutes <= 0 && linkedIds.length > 0,
    );
    setAlwaysBlocked(Boolean(rule?.alwaysBlocked) || isScheduledRule);
    setBlockScope(isScheduledRule ? 'schedule' : 'always');
    setCreateInlineSchedule(linkedIds.length === 0);
    setInlineDays([0, 1, 2, 3, 4, 5, 6]);
    setInlineStartH('09');
    setInlineStartM('00');
    setInlineEndH('17');
    setInlineEndM('00');
    setScheduleError(null);
  };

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
      initScheduleLinkState(editingRule.packageName, editingRule);
      setDailyMinutes(editingRule.dailyLimitMinutes > 0 ? editingRule.dailyLimitMinutes : 30);
      setSessionLimitEnabled(editingRule.sessionLimitMinutes > 0);
      setSessionMinutes(
        editingRule.sessionLimitMinutes > 0 ? editingRule.sessionLimitMinutes : 15,
      );
      setCooldownMinutes(editingRule.cooldownMinutes > 0 ? editingRule.cooldownMinutes : 15);
      setOpenLimitEnabled(editingRule.openLimitPerDay > 0);
      setOpenLimitPerDay(editingRule.openLimitPerDay > 0 ? editingRule.openLimitPerDay : 5);
      setPromptOnOpen(Boolean(editingRule.promptOnOpen));
      setStep('limits');
      return;
    }

    setSelectedApp(null);
    setAlwaysBlocked(false);
    setBlockScope('always');
    setSelectedScheduleIds([]);
    setCreateInlineSchedule(true);
    setInlineDays([0, 1, 2, 3, 4, 5, 6]);
    setInlineStartH('09');
    setInlineStartM('00');
    setInlineEndH('17');
    setInlineEndM('00');
    setScheduleError(null);
    setDailyMinutes(30);
    setSessionLimitEnabled(false);
    setSessionMinutes(15);
    setCooldownMinutes(15);
    setOpenLimitEnabled(false);
    setOpenLimitPerDay(5);
    setPromptOnOpen(false);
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
    initScheduleLinkState(app.packageName, existing);
    if (existing) {
      setDailyMinutes(existing.dailyLimitMinutes > 0 ? existing.dailyLimitMinutes : 30);
      setSessionLimitEnabled(existing.sessionLimitMinutes > 0);
      setSessionMinutes(existing.sessionLimitMinutes > 0 ? existing.sessionLimitMinutes : 15);
      setCooldownMinutes(existing.cooldownMinutes > 0 ? existing.cooldownMinutes : 15);
      setOpenLimitEnabled(existing.openLimitPerDay > 0);
      setOpenLimitPerDay(existing.openLimitPerDay > 0 ? existing.openLimitPerDay : 5);
      setPromptOnOpen(Boolean(existing.promptOnOpen));
    } else {
      setDailyMinutes(30);
      setSessionLimitEnabled(false);
      setSessionMinutes(15);
      setCooldownMinutes(15);
      setOpenLimitEnabled(false);
      setOpenLimitPerDay(5);
      setPromptOnOpen(false);
    }
    setStep('limits');
  };

  const clampInt = (raw: string, max: number) => {
    const n = parseInt(raw.replace(/\D/g, ''), 10);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, Math.min(max, n));
  };

  const toggleScheduleId = (schedId: string) => {
    triggerSubtleFeedback(8);
    setScheduleError(null);
    setSelectedScheduleIds((prev) =>
      prev.includes(schedId) ? prev.filter((id) => id !== schedId) : [...prev, schedId],
    );
  };

  const toggleInlineDay = (dayIdx: number) => {
    triggerSubtleFeedback(8);
    setInlineDays((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b),
    );
  };

  const adjustDailyMinutes = (delta: number) => {
    triggerSubtleFeedback(8);
    setDailyMinutes((prev) => Math.max(5, Math.min(480, prev + delta)));
  };

  const handleConfirmSave = () => {
    if (!selectedApp) return;

    const isScheduledAbsolute = alwaysBlocked && blockScope === 'schedule';
    let newSchedulePayload: NewFocusScheduleInput | undefined;

    if (isScheduledAbsolute) {
      if (createInlineSchedule) {
        const sMin = clampInt(inlineStartH, 23) * 60 + clampInt(inlineStartM, 59);
        const eMin = clampInt(inlineEndH, 23) * 60 + clampInt(inlineEndM, 59);
        if (sMin === eMin) {
          setScheduleError('Jam mulai dan selesai jadwal tidak boleh sama.');
          return;
        }
        newSchedulePayload = {
          title: `Blokir ${selectedApp.appName}`,
          iconName: 'lock-closed-outline',
          daysOfWeek: inlineDays,
          startMinuteOfDay: sMin,
          endMinuteOfDay: eMin,
          blockShortFeeds: false,
          targetPackages: [selectedApp.packageName],
          isActive: true,
        };
      } else if (selectedScheduleIds.length === 0) {
        setScheduleError('Pilih minimal 1 jadwal atau buat rentang jam baru di bawah.');
        return;
      }
    }

    const isAlways24h = alwaysBlocked && blockScope === 'always';
    const commitSchedules = isScheduledAbsolute
      ? () => onSyncAppSchedules?.(selectedApp.packageName, selectedScheduleIds, newSchedulePayload)
      : undefined;

    const effectiveSessionMin =
      !alwaysBlocked && sessionLimitEnabled ? Math.max(5, sessionMinutes) : 0;
    const effectiveOpenLimit =
      !alwaysBlocked && openLimitEnabled ? Math.max(1, openLimitPerDay) : 0;

    onSave(
      {
        packageName: selectedApp.packageName,
        appName: selectedApp.appName,
        iconName: selectedApp.iconName || 'apps-outline',
        color: selectedApp.color || '#0F766E',
        iconUri: selectedApp.iconUri ?? null,
        alwaysBlocked: isAlways24h,
        promptOnOpen: alwaysBlocked ? false : promptOnOpen,
        dailyLimitMinutes: alwaysBlocked ? 0 : Math.max(5, dailyMinutes),
        sessionLimitMinutes: effectiveSessionMin,
        cooldownMinutes: effectiveSessionMin > 0 ? Math.max(5, cooldownMinutes) : 0,
        openLimitPerDay: effectiveOpenLimit,
        isActive: editingRule ? editingRule.isActive : true,
      },
      editingRule?.id,
      commitSchedules,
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
            label={
              editingRule
                ? 'Simpan Perubahan'
                : alwaysBlocked
                  ? blockScope === 'schedule'
                    ? 'Aktifkan Blokir Terjadwal'
                    : 'Aktifkan Blokir Mutlak'
                  : 'Aktifkan Batas Waktu'
            }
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
                          ? existing.alwaysBlocked
                            ? 'Sudah diatur: Blokir Mutlak'
                            : existing.dailyLimitMinutes <= 0
                              ? 'Sudah diatur: Blokir Terjadwal'
                              : `Sudah diatur: ${formatDurationMinutes(existing.dailyLimitMinutes)}/hari`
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

          {/* Mode Pembatasan: Batas Waktu vs Blokir Mutlak */}
          <View style={styles.sectionCard}>
            <View>
              <Text style={styles.sectionTitle}>Mode Pembatasan</Text>
              <Text style={styles.sectionSub}>
                Pilih apakah aplikasi diberi kuota harian atau dikunci total
              </Text>
            </View>

            <View style={styles.modeTabs}>
              <Pressable
                style={[styles.modeTab, !alwaysBlocked && styles.modeTabActive]}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  setAlwaysBlocked(false);
                }}
              >
                <Ionicons
                  name="timer-outline"
                  size={15}
                  color={!alwaysBlocked ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    !alwaysBlocked && styles.modeTabTextActive,
                  ]}
                >
                  Batas Waktu
                </Text>
              </Pressable>

              <Pressable
                style={[styles.modeTab, alwaysBlocked && styles.modeTabDangerActive]}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  setAlwaysBlocked(true);
                }}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={15}
                  color={alwaysBlocked ? colors.shield : colors.textMuted}
                />
                <Text
                  style={[
                    styles.modeTabText,
                    alwaysBlocked && styles.modeTabDangerTextActive,
                  ]}
                >
                  Blokir Mutlak
                </Text>
              </Pressable>
            </View>

            {alwaysBlocked ? (
              <View style={styles.scopeWrap}>
                <Text style={styles.subControlLabel}>Kapan Blokir Mutlak Berlaku?</Text>
                <View style={styles.modeTabs}>
                  <Pressable
                    style={[
                      styles.scopeChip,
                      blockScope === 'always' && styles.modeTabDangerActive,
                    ]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setScheduleError(null);
                      setBlockScope('always');
                    }}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        blockScope === 'always' && styles.modeTabDangerTextActive,
                      ]}
                    >
                      24 Jam (Setiap Saat)
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.scopeChip,
                      blockScope === 'schedule' && styles.modeTabDangerActive,
                    ]}
                    onPress={() => {
                      triggerSubtleFeedback(8);
                      setScheduleError(null);
                      setBlockScope('schedule');
                    }}
                  >
                    <Text
                      style={[
                        styles.modeTabText,
                        blockScope === 'schedule' && styles.modeTabDangerTextActive,
                      ]}
                    >
                      Jam Tertentu (Jadwal)
                    </Text>
                  </Pressable>
                </View>

                {blockScope === 'always' ? (
                  <View style={styles.alwaysBlockNotice}>
                    <Ionicons name="shield-outline" size={17} color={colors.shield} />
                    <Text style={styles.alwaysBlockNoticeText}>
                      Aplikasi ini akan langsung ditutup oleh Calm Shield setiap kali dibuka, tanpa jatah waktu harian maupun tombol +5 menit darurat.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.scheduleBlockBox}>
                    {specificAppSchedules.length > 0 ? (
                      <View style={styles.scheduleListGroup}>
                        <Text style={styles.subControlLabel}>Pilih Jadwal yang Sudah Ada:</Text>
                        {specificAppSchedules.map((sched) => {
                          const checked = selectedScheduleIds.includes(sched.id);
                          return (
                            <Pressable
                              key={sched.id}
                              style={[
                                styles.schedCheckRow,
                                checked && styles.schedCheckRowActive,
                              ]}
                              onPress={() => toggleScheduleId(sched.id)}
                            >
                              <View style={styles.schedCheckTextCol}>
                                <Text style={styles.schedCheckTitle} numberOfLines={1}>
                                  {sched.title}
                                </Text>
                                <Text style={styles.schedCheckTime}>
                                  {formatMinuteOfDay(sched.startMinuteOfDay)} –{' '}
                                  {formatMinuteOfDay(sched.endMinuteOfDay)}
                                </Text>
                              </View>
                              <Ionicons
                                name={checked ? 'checkbox' : 'square-outline'}
                                size={20}
                                color={checked ? colors.primary : colors.textMuted}
                              />
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}

                    <Pressable
                      style={styles.inlineNewToggle}
                      onPress={() => {
                        triggerSubtleFeedback(8);
                        setScheduleError(null);
                        setCreateInlineSchedule((prev) => !prev);
                      }}
                    >
                      <Ionicons
                        name={createInlineSchedule ? 'checkbox' : 'add-circle-outline'}
                        size={18}
                        color={colors.primary}
                      />
                      <Text style={styles.inlineNewToggleText}>
                        Buat Rentang Jam Baru untuk {selectedApp?.appName}
                      </Text>
                    </Pressable>

                    {createInlineSchedule ? (
                      <View style={styles.inlineTimeCard}>
                        <View style={styles.inlineDaysRow}>
                          {DAY_SHORT_LABELS.map((dayLabel, idx) => {
                            const active = inlineDays.includes(idx);
                            return (
                              <Pressable
                                key={dayLabel}
                                style={[
                                  styles.inlineDayBtn,
                                  active && styles.inlineDayBtnActive,
                                ]}
                                onPress={() => toggleInlineDay(idx)}
                              >
                                <Text
                                  style={[
                                    styles.inlineDayText,
                                    active && styles.inlineDayTextActive,
                                  ]}
                                >
                                  {dayLabel}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        <View style={styles.inlineTimeRow}>
                          <View style={styles.inlineTimeBox}>
                            <Text style={styles.inlineTimeLabel}>Mulai</Text>
                            <View style={styles.inlineDigitsRow}>
                              <TextInput
                                value={inlineStartH}
                                onChangeText={(t) =>
                                  setInlineStartH(t.replace(/\D/g, '').slice(0, 2))
                                }
                                keyboardType="number-pad"
                                maxLength={2}
                                style={styles.inlineDigitInput}
                              />
                              <Text style={styles.inlineColon}>:</Text>
                              <TextInput
                                value={inlineStartM}
                                onChangeText={(t) =>
                                  setInlineStartM(t.replace(/\D/g, '').slice(0, 2))
                                }
                                keyboardType="number-pad"
                                maxLength={2}
                                style={styles.inlineDigitInput}
                              />
                            </View>
                          </View>

                          <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />

                          <View style={styles.inlineTimeBox}>
                            <Text style={styles.inlineTimeLabel}>Selesai</Text>
                            <View style={styles.inlineDigitsRow}>
                              <TextInput
                                value={inlineEndH}
                                onChangeText={(t) =>
                                  setInlineEndH(t.replace(/\D/g, '').slice(0, 2))
                                }
                                keyboardType="number-pad"
                                maxLength={2}
                                style={styles.inlineDigitInput}
                              />
                              <Text style={styles.inlineColon}>:</Text>
                              <TextInput
                                value={inlineEndM}
                                onChangeText={(t) =>
                                  setInlineEndM(t.replace(/\D/g, '').slice(0, 2))
                                }
                                keyboardType="number-pad"
                                maxLength={2}
                                style={styles.inlineDigitInput}
                              />
                            </View>
                          </View>
                        </View>
                      </View>
                    ) : null}

                    {scheduleError ? (
                      <Text style={styles.scheduleErrorText}>{scheduleError}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            ) : null}
          </View>

          {!alwaysBlocked ? (
            <>
              {/* 0. Mindful Launch Prompt with Duration Slider */}
              <Pressable
                style={[styles.sectionCard, promptOnOpen && styles.promptCardActive]}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  setPromptOnOpen((prev) => !prev);
                }}
                accessibilityRole="switch"
                accessibilityState={{ checked: promptOnOpen }}
                accessibilityLabel="Tanya durasi sebelum masuk aplikasi"
              >
                <View style={styles.promptHeaderRow}>
                  <View style={styles.promptTextCol}>
                    <View style={styles.promptTitleLine}>
                      <Ionicons
                        name="hourglass-outline"
                        size={16}
                        color={promptOnOpen ? colors.primary : colors.textMuted}
                      />
                      <Text style={styles.sectionTitle}>Tanya Durasi Sebelum Masuk</Text>
                    </View>
                    <Text style={styles.sectionSub}>
                      Saat dibuka, tampilkan slider pilih berapa menit pakai. Jika habis, aplikasi otomatis keluar & kirim push notifikasi.
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.togglePill,
                      promptOnOpen ? styles.togglePillOn : styles.togglePillOff,
                    ]}
                  >
                    <View
                      style={[
                        styles.toggleKnob,
                        promptOnOpen ? styles.toggleKnobOn : styles.toggleKnobOff,
                      ]}
                    />
                  </View>
                </View>
              </Pressable>

              {/* 1. Daily Time Quota Stepper + Slider */}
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

            <MinuteSlider
              value={dailyMinutes}
              min={5}
              max={240}
              step={5}
              ticks={[5, 30, 60, 120, 240]}
              onChange={setDailyMinutes}
            />
          </View>

          {/* 2. Session Breaker + Cooldown (Toggle -> Sliders) */}
          <View style={[styles.sectionCard, sessionLimitEnabled && styles.cardToggleActive]}>
            <Pressable
              style={styles.promptHeaderRow}
              onPress={() => {
                triggerSubtleFeedback(8);
                try {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                } catch {
                  // Ignore if unsupported
                }
                setSessionLimitEnabled((prev) => !prev);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: sessionLimitEnabled }}
              accessibilityLabel="Pemutus sesi sekali buka"
            >
              <View style={styles.promptTextCol}>
                <Text style={styles.sectionTitle}>Pemutus Sesi Sekali Buka</Text>
                <Text style={styles.sectionSub}>
                  Cegah lupa waktu dengan membatasi durasi sekali buka lalu wajib jeda
                </Text>
              </View>
              <View
                style={[
                  styles.togglePill,
                  sessionLimitEnabled ? styles.togglePillOn : styles.togglePillOff,
                ]}
              >
                <View
                  style={[
                    styles.toggleKnob,
                    sessionLimitEnabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                  ]}
                />
              </View>
            </Pressable>

            {sessionLimitEnabled ? (
              <>
                <View style={styles.subControlBox}>
                  <View style={styles.sliderHeaderRow}>
                    <Text style={styles.subControlLabel}>
                      Durasi Maksimal Sekali Buka
                    </Text>
                    <View style={[styles.sliderValuePill, styles.sliderValuePillActive]}>
                      <Text style={[styles.sliderValuePillText, styles.sliderValuePillTextActive]}>
                        {formatDurationMinutes(sessionMinutes)}
                      </Text>
                    </View>
                  </View>

                  <MinuteSlider
                    value={sessionMinutes}
                    min={5}
                    max={60}
                    step={5}
                    ticks={[5, 15, 30, 45, 60]}
                    onChange={setSessionMinutes}
                  />
                </View>

                <View style={styles.subControlBox}>
                  <View style={styles.sliderHeaderRow}>
                    <Text style={styles.subControlLabel}>
                      Durasi Jeda Istirahat (Cooldown)
                    </Text>
                    <View style={[styles.sliderValuePill, styles.sliderValuePillActive]}>
                      <Text style={[styles.sliderValuePillText, styles.sliderValuePillTextActive]}>
                        Jeda {formatDurationMinutes(cooldownMinutes)}
                      </Text>
                    </View>
                  </View>

                  <MinuteSlider
                    value={cooldownMinutes}
                    min={5}
                    max={60}
                    step={5}
                    ticks={[5, 15, 30, 45, 60]}
                    onChange={setCooldownMinutes}
                  />
                </View>
              </>
            ) : null}
          </View>

          {/* 3. Open Frequency Limit (Toggle -> Slider) */}
          <View style={[styles.sectionCard, openLimitEnabled && styles.cardToggleActive]}>
            <Pressable
              style={styles.promptHeaderRow}
              onPress={() => {
                triggerSubtleFeedback(8);
                try {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                } catch {
                  // Ignore if unsupported
                }
                setOpenLimitEnabled((prev) => !prev);
              }}
              accessibilityRole="switch"
              accessibilityState={{ checked: openLimitEnabled }}
              accessibilityLabel="Batas frekuensi buka harian"
            >
              <View style={styles.promptTextCol}>
                <Text style={styles.sectionTitle}>Batas Frekuensi Buka</Text>
                <Text style={styles.sectionSub}>
                  Rem refleks membuka aplikasi berulang kali tanpa tujuan jelas
                </Text>
              </View>
              <View
                style={[
                  styles.togglePill,
                  openLimitEnabled ? styles.togglePillOn : styles.togglePillOff,
                ]}
              >
                <View
                  style={[
                    styles.toggleKnob,
                    openLimitEnabled ? styles.toggleKnobOn : styles.toggleKnobOff,
                  ]}
                />
              </View>
            </Pressable>

            {openLimitEnabled ? (
              <View style={styles.subControlBox}>
                <View style={styles.sliderHeaderRow}>
                  <Text style={styles.subControlLabel}>
                    Maksimal Buka per Hari
                  </Text>
                  <View style={[styles.sliderValuePill, styles.sliderValuePillActive]}>
                    <Text style={[styles.sliderValuePillText, styles.sliderValuePillTextActive]}>
                      Maks {openLimitPerDay}×
                    </Text>
                  </View>
                </View>

                <MinuteSlider
                  value={openLimitPerDay}
                  min={1}
                  max={30}
                  step={1}
                  ticks={[1, 5, 10, 20, 30]}
                  formatTick={(v) => `${v}×`}
                  onChange={setOpenLimitPerDay}
                />
              </View>
            ) : null}
          </View>
            </>
          ) : null}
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
    sliderHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    cardToggleActive: {
      borderColor: colors.primary,
    },
    sliderValuePill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sliderValuePillActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    sliderValuePillText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    sliderValuePillTextActive: {
      color: colors.primary,
    },
    subControlBox: {
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: 8,
    },
    subControlLabel: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: colors.text,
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
      paddingVertical: 10,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modeTabActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    modeTabDangerActive: {
      backgroundColor: colors.shieldBg,
      borderColor: colors.shield,
    },
    modeTabText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    modeTabTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    modeTabDangerTextActive: {
      color: colors.shield,
      fontWeight: '700',
    },
    alwaysBlockNotice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      backgroundColor: colors.shieldBg,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.shield,
      padding: 11,
    },
    alwaysBlockNoticeText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.text,
      fontWeight: '500',
    },
    scopeWrap: {
      gap: 10,
      paddingTop: 4,
    },
    scopeChip: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 9,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    scheduleBlockBox: {
      gap: 10,
    },
    scheduleListGroup: {
      gap: 7,
    },
    schedCheckRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 8,
    },
    schedCheckRowActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    schedCheckTextCol: {
      flex: 1,
      gap: 1,
    },
    schedCheckTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    schedCheckTime: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    inlineNewToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingVertical: 4,
    },
    inlineNewToggleText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.primary,
    },
    inlineTimeCard: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 12,
      gap: 10,
    },
    inlineDaysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 4,
    },
    inlineDayBtn: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 8,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    inlineDayBtnActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    inlineDayText: {
      fontSize: 10.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    inlineDayTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    inlineTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    inlineTimeBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 8,
      alignItems: 'center',
      gap: 4,
    },
    inlineTimeLabel: {
      fontSize: 10.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    inlineDigitsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    inlineDigitInput: {
      width: 40,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      textAlign: 'center',
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    inlineColon: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textMuted,
    },
    scheduleErrorText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.shield,
    },
    promptCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    promptHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    promptTextCol: {
      flex: 1,
      gap: 4,
    },
    promptTitleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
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
  });
