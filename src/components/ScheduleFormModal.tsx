import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DAY_SHORT_LABELS } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { FocusSchedule, InstalledAppInfo, NewFocusScheduleInput, WebsiteRule } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { AppBadgeIcon } from './AppBadgeIcon';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';

interface ScheduleFormModalProps {
  visible: boolean;
  installedApps: InstalledAppInfo[];
  websiteRules?: WebsiteRule[];
  editingSchedule: FocusSchedule | null;
  onSave: (input: NewFocusScheduleInput, editingId?: string) => void;
  onDelete?: (schedule: FocusSchedule) => void;
  onClose: () => void;
}

const TIME_PRESETS = [
  { label: 'Pagi (08:30–12:00)', startH: '08', startM: '30', endH: '12', endM: '00' },
  { label: 'Jam Kerja (09:00–17:00)', startH: '09', startM: '00', endH: '17', endM: '00' },
  { label: 'Belajar Malam (19:30–21:30)', startH: '19', startM: '30', endH: '21', endM: '30' },
  { label: 'Detoks Tidur (22:30–06:00)', startH: '22', startM: '30', endH: '06', endM: '00' },
];

export function ScheduleFormModal({
  visible,
  installedApps,
  websiteRules = [],
  editingSchedule,
  onSave,
  onDelete,
  onClose,
}: ScheduleFormModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [title, setTitle] = useState('Jam Fokus Kerja');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startHour, setStartHour] = useState('09');
  const [startMin, setStartMin] = useState('00');
  const [endHour, setEndHour] = useState('17');
  const [endMin, setEndMin] = useState('00');
  const [blockShortFeeds, setBlockShortFeeds] = useState(true);
  const [targetMode, setTargetMode] = useState<'selected' | 'all'>('selected');
  const [targetPackages, setTargetPackages] = useState<string[]>([]);
  const [targetWebsites, setTargetWebsites] = useState<string[]>([]);
  const [appSearch, setAppSearch] = useState('');
  const [timeError, setTimeError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setAppSearch('');
    setTimeError(null);
    if (editingSchedule) {
      setTitle(editingSchedule.title);
      setDaysOfWeek(editingSchedule.daysOfWeek);
      setStartHour(String(Math.floor(editingSchedule.startMinuteOfDay / 60)).padStart(2, '0'));
      setStartMin(String(editingSchedule.startMinuteOfDay % 60).padStart(2, '0'));
      setEndHour(String(Math.floor(editingSchedule.endMinuteOfDay / 60)).padStart(2, '0'));
      setEndMin(String(editingSchedule.endMinuteOfDay % 60).padStart(2, '0'));
      setBlockShortFeeds(editingSchedule.blockShortFeeds);
      const pkgs = editingSchedule.targetPackages ?? [];
      const webs = editingSchedule.targetWebsites ?? [];
      setTargetPackages(pkgs);
      setTargetWebsites(webs);
      const isAllApps =
        editingSchedule.blockAllApps ?? (pkgs.length === 0 && webs.length === 0);
      setTargetMode(isAllApps ? 'all' : 'selected');
      return;
    }

    setTitle('Jam Fokus Kerja');
    setDaysOfWeek([1, 2, 3, 4, 5]);
    setStartHour('09');
    setStartMin('00');
    setEndHour('17');
    setEndMin('00');
    setBlockShortFeeds(true);
    setTargetPackages([]);
    setTargetWebsites([]);
    setTargetMode('selected');
  }, [visible, editingSchedule]);

  const selectedPkgSet = useMemo(() => new Set(targetPackages), [targetPackages]);

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    const list = q
      ? installedApps.filter(
          (app) =>
            app.appName.toLowerCase().includes(q) ||
            app.packageName.toLowerCase().includes(q),
        )
      : installedApps;

    return [...list].sort((a, b) => {
      const aSel = selectedPkgSet.has(a.packageName) ? 0 : 1;
      const bSel = selectedPkgSet.has(b.packageName) ? 0 : 1;
      return aSel - bSel;
    });
  }, [installedApps, appSearch, selectedPkgSet]);

  const toggleTargetApp = (pkg: string) => {
    triggerSubtleFeedback(8);
    setTargetPackages((prev) =>
      prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg],
    );
  };

  const toggleTargetWebsite = (pattern: string) => {
    triggerSubtleFeedback(8);
    setTimeError(null);
    setTargetWebsites((prev) =>
      prev.includes(pattern) ? prev.filter((p) => p !== pattern) : [...prev, pattern],
    );
  };

  const scheduleWebsiteOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: { pattern: string; matchLabel: string }[] = [];
    const labelFor = (mt?: WebsiteRule['matchType'], pat?: string) => {
      const effective = mt ?? (pat && pat.includes('/') ? 'starting' : 'domain');
      return effective === 'exact' ? 'Exact URL' : effective === 'starting' ? 'Starting URL' : 'Domain';
    };

    for (const w of websiteRules) {
      if (!w.pattern || seen.has(w.pattern)) continue;
      seen.add(w.pattern);
      list.push({ pattern: w.pattern, matchLabel: labelFor(w.matchType, w.pattern) });
    }
    for (const p of targetWebsites) {
      if (!p || seen.has(p)) continue;
      seen.add(p);
      list.push({ pattern: p, matchLabel: labelFor(undefined, p) });
    }
    return list;
  }, [websiteRules, targetWebsites]);

  const toggleDay = (dayIdx: number) => {
    triggerSubtleFeedback(8);
    setDaysOfWeek((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b),
    );
  };

  const clampInt = (raw: string, max: number) => {
    const n = parseInt(raw.replace(/\D/g, ''), 10);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, Math.min(max, n));
  };

  const handleSave = () => {
    const sMin = clampInt(startHour, 23) * 60 + clampInt(startMin, 59);
    const eMin = clampInt(endHour, 23) * 60 + clampInt(endMin, 59);
    if (sMin === eMin) {
      setTimeError('Jam mulai dan selesai tidak boleh sama.');
      return;
    }
    if (
      targetMode === 'selected' &&
      targetPackages.length === 0 &&
      targetWebsites.length === 0 &&
      !blockShortFeeds
    ) {
      setTimeError(
        'Pilih minimal 1 aplikasi, website, atau aktifkan Short Feeds untuk jadwal ini.',
      );
      return;
    }
    setTimeError(null);
    onSave(
      {
        title: title.trim() || 'Jadwal Fokus',
        iconName: editingSchedule?.iconName || 'calendar-outline',
        daysOfWeek,
        startMinuteOfDay: sMin,
        endMinuteOfDay: eMin,
        blockShortFeeds,
        blockAllApps: targetMode === 'all',
        targetPackages: targetMode === 'all' ? [] : targetPackages,
        targetWebsites,
        isActive: editingSchedule ? editingSchedule.isActive : true,
      },
      editingSchedule?.id,
    );
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={editingSchedule ? 'Edit Jadwal Fokus' : 'Tambah Jadwal Fokus'}
      subtitle="Blokir mutlak aplikasi pilihan & Short Feeds pada rentang jam tertentu"
      icon="calendar-outline"
      headerRight={
        editingSchedule && onDelete ? (
          <Pressable
            style={styles.deleteBtn}
            onPress={() => {
              onClose();
              onDelete(editingSchedule);
            }}
          >
            <Ionicons name="trash-outline" size={18} color={colors.shield} />
          </Pressable>
        ) : undefined
      }
      footer={
        <BottomSheetSaveButton
          label={editingSchedule ? 'Simpan Jadwal' : 'Aktifkan Jadwal'}
          onPress={handleSave}
        />
      }
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Nama Jadwal</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Contoh: Jam Kerja / Belajar Malam"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Hari Aktif</Text>
          <View style={styles.daysRow}>
            {DAY_SHORT_LABELS.map((dayLabel, idx) => {
              const active = daysOfWeek.includes(idx);
              return (
                <Pressable
                  key={dayLabel}
                  style={[styles.dayCircle, active && styles.dayCircleActive]}
                  onPress={() => toggleDay(idx)}
                >
                  <Text style={[styles.dayText, active && styles.dayTextActive]}>
                    {dayLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Rentang Jam (Format 24 Jam)</Text>
          <View style={styles.timeRow}>
            <View style={styles.timeBox}>
              <Text style={styles.timeBoxLabel}>Mulai</Text>
              <View style={styles.timeDigitsRow}>
                <TextInput
                  value={startHour}
                  onChangeText={(t) => setStartHour(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.timeDigitInput}
                />
                <Text style={styles.colon}>:</Text>
                <TextInput
                  value={startMin}
                  onChangeText={(t) => setStartMin(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.timeDigitInput}
                />
              </View>
            </View>

            <Ionicons name="arrow-forward" size={18} color={colors.textMuted} />

            <View style={styles.timeBox}>
              <Text style={styles.timeBoxLabel}>Selesai</Text>
              <View style={styles.timeDigitsRow}>
                <TextInput
                  value={endHour}
                  onChangeText={(t) => setEndHour(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.timeDigitInput}
                />
                <Text style={styles.colon}>:</Text>
                <TextInput
                  value={endMin}
                  onChangeText={(t) => setEndMin(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.timeDigitInput}
                />
              </View>
            </View>
          </View>

          <View style={styles.presetsWrap}>
            {TIME_PRESETS.map((p) => (
              <Pressable
                key={p.label}
                style={styles.presetChip}
                onPress={() => {
                  triggerSubtleFeedback(8);
                  setTimeError(null);
                  setStartHour(p.startH);
                  setStartMin(p.startM);
                  setEndHour(p.endH);
                  setEndMin(p.endM);
                }}
              >
                <Text style={styles.presetText}>{p.label}</Text>
              </Pressable>
            ))}
          </View>
          {timeError ? <Text style={styles.timeErrorText}>{timeError}</Text> : null}
        </View>

        <Pressable
          style={[styles.toggleCard, blockShortFeeds && styles.toggleCardActive]}
          onPress={() => setBlockShortFeeds((prev) => !prev)}
        >
          <View style={styles.toggleCardLeft}>
            <Ionicons name="flash-off-outline" size={19} color={colors.primary} />
            <View style={styles.toggleTextCol}>
              <Text style={styles.toggleTitle}>Blokir Penuh Seluruh Short Feeds</Text>
              <Text style={styles.toggleSub}>
                Reels, Shorts, & TikTok otomatis ditutup selama jadwal ini aktif.
              </Text>
            </View>
          </View>
          <Ionicons
            name={blockShortFeeds ? 'checkbox' : 'square-outline'}
            size={22}
            color={blockShortFeeds ? colors.primary : colors.textMuted}
          />
        </Pressable>

        <View style={styles.fieldGroup}>
          <View style={styles.targetHeaderRow}>
            <Text style={styles.label}>Aplikasi Diblokir Mutlak Saat Jadwal</Text>
            {targetMode === 'selected' && targetPackages.length > 0 ? (
              <Pressable onPress={() => setTargetPackages([])} hitSlop={8}>
                <Text style={styles.resetTargetsText}>Reset ({targetPackages.length})</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.targetModeRow}>
            <Pressable
              style={[
                styles.targetModeChip,
                targetMode === 'selected' && styles.targetModeChipActive,
              ]}
              onPress={() => {
                triggerSubtleFeedback(8);
                setTimeError(null);
                setTargetMode('selected');
              }}
            >
              <Ionicons
                name="lock-closed-outline"
                size={14}
                color={targetMode === 'selected' ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.targetModeText,
                  targetMode === 'selected' && styles.targetModeTextActive,
                ]}
              >
                Aplikasi Pilihan{targetPackages.length > 0 ? ` (${targetPackages.length})` : ''}
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.targetModeChip,
                targetMode === 'all' && styles.targetModeChipActive,
              ]}
              onPress={() => {
                triggerSubtleFeedback(8);
                setTimeError(null);
                setTargetMode('all');
              }}
            >
              <Ionicons
                name="apps-outline"
                size={14}
                color={targetMode === 'all' ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.targetModeText,
                  targetMode === 'all' && styles.targetModeTextActive,
                ]}
              >
                Semua App Berbatas
              </Text>
            </Pressable>
          </View>

          <Text style={styles.targetHelper}>
            {targetMode === 'all'
              ? 'Semua aplikasi yang memiliki aturan aktif akan dikunci mutlak selama rentang jam jadwal ini.'
              : targetPackages.length === 0
                ? 'Centang beberapa aplikasi di bawah (mis. Instagram, TikTok, Honor of Kings) agar diblokir mutlak pada jam jadwal ini.'
                : `${targetPackages.length} aplikasi dipilih akan diblokir mutlak setiap jam jadwal berlangsung.`}
          </Text>

          {targetMode === 'selected' ? (
            <>
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                <TextInput
                  value={appSearch}
                  onChangeText={setAppSearch}
                  placeholder="Cari aplikasi yang terinstal..."
                  placeholderTextColor={colors.textMuted}
                  style={styles.searchInput}
                />
                {appSearch.length > 0 ? (
                  <Pressable onPress={() => setAppSearch('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.appCheckList}>
                {filteredApps.map((app) => {
                  const selected = selectedPkgSet.has(app.packageName);
                  return (
                    <Pressable
                      key={app.packageName}
                      style={[styles.appCheckRow, selected && styles.appCheckRowSelected]}
                      onPress={() => {
                        setTimeError(null);
                        toggleTargetApp(app.packageName);
                      }}
                    >
                      <View style={styles.appCheckLeft}>
                        <AppBadgeIcon
                          iconName={app.iconName}
                          color={app.color}
                          iconUri={app.iconUri}
                          size={32}
                          iconSize={16}
                          borderRadius={9}
                        />
                        <Text style={styles.appCheckName} numberOfLines={1}>
                          {app.appName}
                        </Text>
                      </View>
                      <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={20}
                        color={selected ? colors.primary : colors.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
        </View>

        <View style={styles.fieldGroup}>
          <View style={styles.targetHeaderRow}>
            <Text style={styles.label}>Website Diblokir Saat Jadwal</Text>
            {targetWebsites.length > 0 ? (
              <Pressable onPress={() => setTargetWebsites([])} hitSlop={8}>
                <Text style={styles.resetTargetsText}>Reset ({targetWebsites.length})</Text>
              </Pressable>
            ) : null}
          </View>

          {scheduleWebsiteOptions.length > 0 ? (
            <View style={styles.appCheckList}>
              {scheduleWebsiteOptions.map((item) => {
                const selected = targetWebsites.includes(item.pattern);
                return (
                  <Pressable
                    key={item.pattern}
                    style={[styles.appCheckRow, selected && styles.appCheckRowSelected]}
                    onPress={() => toggleTargetWebsite(item.pattern)}
                  >
                    <View style={styles.appCheckLeft}>
                      <View style={styles.siteIconBox}>
                        <Ionicons
                          name="globe-outline"
                          size={15}
                          color={selected ? colors.primary : colors.textMuted}
                        />
                      </View>
                      <View style={styles.siteTextCol}>
                        <Text style={styles.appCheckName} numberOfLines={1}>
                          {item.pattern}
                        </Text>
                        <Text style={styles.siteMatchMeta}>{item.matchLabel}</Text>
                      </View>
                    </View>
                    <Ionicons
                      name={selected ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={selected ? colors.primary : colors.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.targetHelper}>
              Belum ada website di daftar Blokir Website. Tambahkan website di tab Website terlebih dahulu untuk memilihnya di sini.
            </Text>
          )}
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 20,
      gap: 16,
    },
    deleteBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.shieldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fieldGroup: {
      gap: 8,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    input: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 13,
      paddingVertical: 11,
      fontSize: 14,
      color: colors.text,
    },
    daysRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 6,
    },
    dayCircle: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 11,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    dayText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    dayTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    timeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    timeBox: {
      flex: 1,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      alignItems: 'center',
      gap: 6,
    },
    timeBoxLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
    },
    timeDigitsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    timeDigitInput: {
      width: 46,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      textAlign: 'center',
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    colon: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.textMuted,
    },
    presetsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
      marginTop: 4,
    },
    presetChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    toggleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
    },
    toggleCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    toggleCardLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    toggleTextCol: {
      flex: 1,
      gap: 2,
    },
    toggleTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    toggleSub: {
      fontSize: 11.5,
      color: colors.textMuted,
    },
    timeErrorText: {
      fontSize: 12,
      color: colors.shield,
      fontWeight: '600',
      marginTop: 4,
    },
    targetHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    targetModeRow: {
      flexDirection: 'row',
      gap: 8,
    },
    targetModeChip: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      paddingHorizontal: 10,
      borderRadius: 11,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    targetModeChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    targetModeText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    targetModeTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    resetTargetsText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    targetHelper: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: 13.5,
      color: colors.text,
      paddingVertical: 1,
    },
    appCheckList: {
      gap: 7,
    },
    appCheckRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 9,
      gap: 10,
    },
    appCheckRowSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    appCheckLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    appIconImg: {
      width: 28,
      height: 28,
      borderRadius: 7,
    },
    appIconBadge: {
      width: 28,
      height: 28,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appCheckName: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.text,
    },
    siteIconBox: {
      width: 28,
      height: 28,
      borderRadius: 7,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    siteTextCol: {
      flex: 1,
      gap: 1,
    },
    siteMatchMeta: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontWeight: '600',
    },
  });
