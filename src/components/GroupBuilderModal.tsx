import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { AppLimitGroup, InstalledAppInfo } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatDurationMinutes } from '../utils/timeFormat';
import { AppBadgeIcon } from './AppBadgeIcon';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';

interface GroupBuilderModalProps {
  visible: boolean;
  installedApps: InstalledAppInfo[];
  editingGroup: AppLimitGroup | null;
  onSave: (group: Omit<AppLimitGroup, 'id'>, editingId?: string) => void;
  onDelete?: (group: AppLimitGroup) => void;
  onClose: () => void;
}

const GROUP_NAME_PRESETS = [
  'Sosmed & Hiburan',
  'Video & Streaming',
  'Game & Santai',
  'Belanja Online',
];

const GROUP_QUOTA_PRESETS = [30, 45, 60, 90, 120, 180];

export function GroupBuilderModal({
  visible,
  installedApps,
  editingGroup,
  onSave,
  onDelete,
  onClose,
}: GroupBuilderModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [name, setName] = useState('Sosmed & Hiburan');
  const [dailyMinutes, setDailyMinutes] = useState(120);
  const [selectedPackages, setSelectedPackages] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!visible) return;
    setSearchQuery('');
    if (editingGroup) {
      setName(editingGroup.name);
      setDailyMinutes(editingGroup.dailyLimitMinutes);
      setSelectedPackages(editingGroup.packageNames);
      return;
    }
    setName('Sosmed & Hiburan');
    setDailyMinutes(120);
    setSelectedPackages([]);
  }, [visible, editingGroup]);

  const selectedSet = useMemo(() => new Set(selectedPackages), [selectedPackages]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? installedApps.filter(
          (app) =>
            app.appName.toLowerCase().includes(q) ||
            app.packageName.toLowerCase().includes(q),
        )
      : installedApps;

    // Sort selected apps first so user can always review what's in the group
    return [...list].sort((a, b) => {
      const aSel = selectedSet.has(a.packageName) ? 0 : 1;
      const bSel = selectedSet.has(b.packageName) ? 0 : 1;
      return aSel - bSel;
    });
  }, [installedApps, searchQuery, selectedSet]);

  const togglePackage = (pkg: string) => {
    triggerSubtleFeedback(8);
    setSelectedPackages((prev) =>
      prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg],
    );
  };

  const adjustMinutes = (delta: number) => {
    triggerSubtleFeedback(8);
    setDailyMinutes((prev) => Math.max(10, Math.min(720, prev + delta)));
  };

  const canSave = name.trim().length > 0 && selectedPackages.length >= 2;

  const handleSave = () => {
    if (!canSave) return;
    onSave(
      {
        name: name.trim(),
        iconName: editingGroup?.iconName || 'layers-outline',
        color: editingGroup?.color || colors.primary,
        packageNames: selectedPackages,
        dailyLimitMinutes: dailyMinutes,
        isActive: editingGroup ? editingGroup.isActive : true,
      },
      editingGroup?.id,
    );
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={editingGroup ? `Edit Grup: ${editingGroup.name}` : 'Buat Grup Kuota Gabungan'}
      subtitle="Beberapa aplikasi berbagi satu anggaran waktu harian yang sama"
      icon="layers-outline"
      headerRight={
        editingGroup && onDelete ? (
          <Pressable
            style={styles.deleteBtn}
            onPress={() => {
              onClose();
              onDelete(editingGroup);
            }}
            hitSlop={8}
            accessibilityLabel="Hapus grup kuota"
          >
            <Ionicons name="trash-outline" size={18} color={colors.shield} />
          </Pressable>
        ) : undefined
      }
      footer={
        <BottomSheetSaveButton
          label={
            selectedPackages.length < 2
              ? `Pilih minimal 2 aplikasi (${selectedPackages.length}/2)`
              : editingGroup
                ? `Simpan Grup (${formatDurationMinutes(dailyMinutes)})`
                : `Aktifkan Grup (${formatDurationMinutes(dailyMinutes)})`
          }
          disabled={!canSave}
          onPress={handleSave}
        />
      }
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {/* Group Explanation Banner */}
        <View style={styles.infoBanner}>
          <Ionicons name="git-merge-outline" size={17} color={colors.primary} />
          <Text style={styles.infoBannerText}>
            Semua aplikasi yang dicentang akan membagi 1 kuota waktu bersama. Contoh: YouTube + Facebook + X berbagi total 2 jam/hari.
          </Text>
        </View>

        {/* 1. Group Name */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Nama Kategori Grup</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Contoh: Sosmed & Hiburan"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <View style={styles.chipsWrap}>
            {GROUP_NAME_PRESETS.map((preset) => {
              const active = name.trim() === preset;
              return (
                <Pressable
                  key={preset}
                  style={[styles.presetChip, active && styles.presetChipSelected]}
                  onPress={() => {
                    triggerSubtleFeedback(8);
                    setName(preset);
                  }}
                >
                  <Text
                    style={[
                      styles.presetChipText,
                      active && styles.presetChipTextSelected,
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2. Shared Daily Quota */}
        <View style={styles.sectionCard}>
          <View>
            <Text style={styles.sectionTitle}>Total Kuota Gabungan Harian</Text>
            <Text style={styles.sectionSub}>
              Jika total waktu seluruh aplikasi grup mencapai batas ini, semuanya dikunci
            </Text>
          </View>

          <View style={styles.stepperRow}>
            <Pressable
              style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
              onPress={() => adjustMinutes(-15)}
            >
              <Text style={styles.stepBtnText}>-15m</Text>
            </Pressable>

            <View style={styles.minuteDisplayBox}>
              <Text style={styles.minuteDisplayValue}>
                {formatDurationMinutes(dailyMinutes)}
              </Text>
              <Text style={styles.minuteDisplaySub}>
                {dailyMinutes} menit gabungan / hari
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.stepBtn, pressed && styles.stepBtnPressed]}
              onPress={() => adjustMinutes(15)}
            >
              <Text style={styles.stepBtnText}>+15m</Text>
            </Pressable>
          </View>

          <View style={styles.chipsWrap}>
            {GROUP_QUOTA_PRESETS.map((min) => {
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

        {/* 3. Multi-Select App Picker */}
        <View style={styles.sectionCard}>
          <View style={styles.pickerHeaderRow}>
            <Text style={styles.sectionTitle}>Pilih Aplikasi Anggota Grup</Text>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{selectedPackages.length} dipilih</Text>
            </View>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={17} color={colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari YouTube, Facebook, X..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.appList}>
            {filteredApps.map((app) => {
              const checked = selectedSet.has(app.packageName);
              return (
                <Pressable
                  key={app.packageName}
                  style={[
                    styles.appRow,
                    checked && styles.appRowSelected,
                  ]}
                  onPress={() => togglePackage(app.packageName)}
                >
                  <View style={styles.appRowLeft}>
                    <AppBadgeIcon
                      iconName={app.iconName}
                      color={app.color}
                      iconUri={app.iconUri}
                      size={36}
                      iconSize={18}
                      borderRadius={10}
                    />
                    <View style={styles.appTextCol}>
                      <Text style={styles.appName} numberOfLines={1}>
                        {app.appName}
                      </Text>
                      <Text style={styles.appPkg} numberOfLines={1}>
                        {app.categoryLabel || app.packageName}
                      </Text>
                    </View>
                  </View>

                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={checked ? colors.primary : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 20,
      gap: 14,
    },
    deleteBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.shieldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    infoBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.primaryLight,
      borderRadius: 13,
      padding: 12,
    },
    infoBannerText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 17,
      color: colors.text,
      fontWeight: '500',
    },
    sectionCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 11,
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
      lineHeight: 16,
    },
    input: {
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
    },
    chipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    presetChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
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
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    presetChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    stepBtn: {
      width: 58,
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
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplayBox: {
      flex: 1,
      height: 54,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    minuteDisplayValue: {
      fontSize: 19,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplaySub: {
      fontSize: 10.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    pickerHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    countPill: {
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    countPillText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surface,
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
    appList: {
      gap: 7,
    },
    appRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
      gap: 10,
    },
    appRowSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    appRowLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    appIconImg: {
      width: 34,
      height: 34,
      borderRadius: 9,
    },
    appIconBadge: {
      width: 34,
      height: 34,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appTextCol: {
      flex: 1,
      gap: 1,
    },
    appName: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    appPkg: {
      fontSize: 11,
      color: colors.textMuted,
    },
  });
