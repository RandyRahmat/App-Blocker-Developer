import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import appConfig from '../../app.json';
import {
  DEFAULT_STATUS_TEMPLATE,
  STATUS_TEMPLATE_PRESETS,
  STATUS_TEMPLATE_VARIABLES,
} from '../constants/defaults';
import { ACCENT_PALETTES, ActiveTheme, ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  authenticateWithBiometric,
  BiometricSupportInfo,
  CommitmentLockSettings,
  StrictnessLevel,
} from '../services/commitmentLock';
import {
  formatFocusStatusTitle,
  hasTemplateVariable,
  insertTemplateVariable,
  StatusNotificationPreviewInfo,
} from '../services/notifications';
import { BlockerNotificationSettings } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { AppDialogOverlay, DialogConfig } from './AppDialog';
import { AdultBanBadge } from './AdultBanBadge';
import { BottomSheetModal, BottomSheetScrollView } from './BottomSheetModal';
import { PinSetupModal, PinSetupMode } from './PinSetupModal';

interface SettingsModalProps {
  visible: boolean;
  nativeAvailable: boolean;
  coreReady: boolean;
  missingCoreCount: number;
  deviceAdminActive: boolean;
  adultContentBlockEnabled: boolean;
  commitmentSettings: CommitmentLockSettings;
  hasPin: boolean;
  biometricSupport: BiometricSupportInfo;
  notificationSettings: BlockerNotificationSettings;
  statusPreviewInfo: StatusNotificationPreviewInfo;
  onOpenPermissions: () => void;
  onToggleUninstallProtection: () => void;
  onToggleAdultContentBlock: () => void;
  onRepairDeviceAdmin: () => void;
  onUpdateCommitmentSettings: (
    next: CommitmentLockSettings,
    newPin?: string,
    clearPin?: boolean,
  ) => Promise<void>;
  onRequestChangeStrictness: (nextLevel: StrictnessLevel) => void;
  onUpdateNotificationSettings: (next: BlockerNotificationSettings) => Promise<boolean>;
  onClose: () => void;
}

const THEME_OPTIONS: {
  key: ActiveTheme;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'light', label: 'Terang', icon: 'sunny-outline' },
  { key: 'dark', label: 'Gelap', icon: 'moon-outline' },
  { key: 'oled', label: 'OLED', icon: 'contrast-outline' },
];

const STRICTNESS_OPTIONS: {
  key: StrictnessLevel;
  title: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    key: 'mindful',
    title: 'Sadar (Mindful)',
    desc: 'Langsung tanpa jeda tunda saat melonggarkan aturan atau meminta tambahan waktu.',
    icon: 'leaf-outline',
  },
  {
    key: 'friction',
    title: 'Tegas (Friction)',
    desc: 'Jeda animasi tarik napas 5 detik sebelum melonggarkan aturan.',
    icon: 'shield-half-outline',
  },
  {
    key: 'strict',
    title: 'Terkunci (PIN Komitmen)',
    desc: 'Aturan dikunci dengan 6 digit PIN & tanpa tombol +5 menit darurat.',
    icon: 'lock-closed-outline',
  },
];

interface SettingToggleRowProps {
  icon?: keyof typeof Ionicons.glyphMap;
  adultBanBadge?: boolean;
  title: string;
  subtitle: string;
  checked: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
}

function SettingToggleRow({
  icon,
  adultBanBadge,
  title,
  subtitle,
  checked,
  onPress,
  accessibilityLabel,
  colors,
  styles,
}: SettingToggleRowProps) {
  return (
    <View style={styles.rowBetween}>
      <View style={styles.rowLeft}>
        <View style={[styles.iconBox, checked && styles.iconBoxActive]}>
          {adultBanBadge ? (
            <AdultBanBadge active={checked} />
          ) : (
            <Ionicons
              name={icon ?? 'ellipse-outline'}
              size={18}
              color={checked ? colors.primary : colors.textMuted}
            />
          )}
        </View>
        <View style={styles.rowTextCol}>
          <Text style={styles.rowTitle}>{title}</Text>
          <Text style={styles.rowSub}>{subtitle}</Text>
        </View>
      </View>
      <Pressable
        style={[styles.togglePill, checked ? styles.togglePillOn : styles.togglePillOff]}
        onPress={onPress}
        accessibilityRole="switch"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel ?? title}
      >
        <View
          style={[styles.toggleKnob, checked ? styles.toggleKnobOn : styles.toggleKnobOff]}
        />
      </Pressable>
    </View>
  );
}

export function SettingsModal({
  visible,
  nativeAvailable,
  coreReady,
  missingCoreCount,
  deviceAdminActive,
  adultContentBlockEnabled,
  commitmentSettings,
  hasPin,
  biometricSupport,
  notificationSettings,
  statusPreviewInfo,
  onOpenPermissions,
  onToggleUninstallProtection,
  onToggleAdultContentBlock,
  onRepairDeviceAdmin,
  onUpdateCommitmentSettings,
  onRequestChangeStrictness,
  onUpdateNotificationSettings,
  onClose,
}: SettingsModalProps) {
  const { activeTheme, accentId, colors, setTheme, setAccent } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const [pinModalMode, setPinModalMode] = useState<PinSetupMode | null>(null);
  const [pendingStrictActivation, setPendingStrictActivation] = useState(false);
  const [templateExpanded, setTemplateExpanded] = useState(false);
  const [draftTemplate, setDraftTemplate] = useState(notificationSettings.statusTemplate);
  const [templateSelection, setTemplateSelection] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [draftHour, setDraftHour] = useState(
    String(notificationSettings.dailyRecapHour).padStart(2, '0'),
  );
  const [draftMinute, setDraftMinute] = useState(
    String(notificationSettings.dailyRecapMinute).padStart(2, '0'),
  );

  useEffect(() => {
    if (!visible) return;
    setDialog(null);
    setPinModalMode(null);
    setPendingStrictActivation(false);
    setTemplateExpanded(false);
    setDraftTemplate(notificationSettings.statusTemplate);
    setDraftHour(String(notificationSettings.dailyRecapHour).padStart(2, '0'));
    setDraftMinute(String(notificationSettings.dailyRecapMinute).padStart(2, '0'));
  }, [
    visible,
    notificationSettings.statusTemplate,
    notificationSettings.dailyRecapHour,
    notificationSettings.dailyRecapMinute,
  ]);

  const liveStatusPreview = useMemo(
    () => formatFocusStatusTitle(draftTemplate, statusPreviewInfo),
    [draftTemplate, statusPreviewInfo],
  );

  const handleSelectStrictness = (target: StrictnessLevel) => {
    if (target === commitmentSettings.strictnessLevel) return;
    triggerSubtleFeedback(10);

    if (target === 'strict' && !hasPin) {
      setPendingStrictActivation(true);
      setPinModalMode('create');
      return;
    }

    onRequestChangeStrictness(target);
  };

  const handlePinCompleted = async (newPin?: string) => {
    const mode = pinModalMode;
    const activateStrict = pendingStrictActivation;
    setPinModalMode(null);
    setPendingStrictActivation(false);
    if (!mode) return;

    if (mode === 'create' && newPin) {
      await onUpdateCommitmentSettings(
        {
          ...commitmentSettings,
          appLockEnabled: activateStrict ? commitmentSettings.appLockEnabled : true,
          strictnessLevel: activateStrict ? 'strict' : commitmentSettings.strictnessLevel,
        },
        newPin,
        false,
      );
      setDialog({
        title: activateStrict ? 'Mode Terkunci Aktif' : 'PIN Komitmen Dibuat',
        message: 'PIN 6 digit berhasil disimpan secara terenkripsi di perangkat.',
        tone: 'success',
      });
      return;
    }

    if (mode === 'change' && newPin) {
      await onUpdateCommitmentSettings(commitmentSettings, newPin, false);
      setDialog({
        title: 'PIN Diperbarui',
        message: 'PIN komitmen baru telah disimpan.',
        tone: 'success',
      });
      return;
    }

    if (mode === 'disable') {
      await onUpdateCommitmentSettings(
        {
          ...commitmentSettings,
          appLockEnabled: false,
          biometricEnabled: false,
          strictnessLevel:
            commitmentSettings.strictnessLevel === 'strict'
              ? 'friction'
              : commitmentSettings.strictnessLevel,
        },
        undefined,
        true,
      );
      setDialog({
        title: 'PIN Komitmen Dinonaktifkan',
        message: 'Kunci PIN telah dihapus dari perangkat.',
        tone: 'default',
      });
    }
  };

  const handleToggleBiometric = async () => {
    if (!hasPin) return;
    if (!biometricSupport.available) {
      setDialog({
        title: 'Biometrik Tidak Tersedia',
        message: 'Pastikan sidik jari atau pengenalan wajah sudah terdaftar di pengaturan HP.',
        tone: 'warning',
      });
      return;
    }

    if (!commitmentSettings.biometricEnabled) {
      const ok = await authenticateWithBiometric(
        `Konfirmasi ${biometricSupport.label} untuk App Blocker`,
      );
      if (!ok) return;
      await onUpdateCommitmentSettings({
        ...commitmentSettings,
        biometricEnabled: true,
      });
      return;
    }

    await onUpdateCommitmentSettings({
      ...commitmentSettings,
      biometricEnabled: false,
    });
  };

  const applyNotifPatch = async (next: BlockerNotificationSettings) => {
    if (Platform.OS === 'web' && (next.dailyRecapEnabled || next.ongoingStatusEnabled)) {
      setDialog({
        title: 'Khusus Perangkat Android',
        message: 'Notifikasi status fokus & pengingat harian berjalan pada perangkat seluler.',
        tone: 'default',
      });
      return;
    }
    const ok = await onUpdateNotificationSettings(next);
    if (!ok) {
      setDialog({
        title: 'Izin Notifikasi Diperlukan',
        message: 'Aktifkan izin notifikasi di pengaturan perangkat agar fitur ini dapat tampil.',
        tone: 'warning',
      });
    }
  };

  const handleOpenPrivacyPolicy = () => {
    setDialog({
      title: 'Kebijakan Privasi & Data Lokal',
      message: 'App Blocker dirancang 100% offline-first untuk menjaga privasi dan ketenangan fokus Anda:',
      messageAlign: 'left',
      bullets: [
        'Seluruh aturan aplikasi, jadwal fokus, situs terblokir, dan statistik durasi disimpan hanya di memori lokal perangkat.',
        'Layanan Aksesibilitas & inspeksi Address Bar berjalan 100% offline di perangkat tanpa merekam teks ketikan, kata sandi, atau mengirim data ke server luar.',
        'Filter konten dewasa (NSFW) diproses secara lokal tanpa VPN atau koneksi pihak ketiga.',
        'PIN komitmen keamanan disimpan di penyimpanan terenkripsi perangkat (SecureStore).',
        'Semua data hanya ada di perangkat ini dan akan hilang permanen saat data aplikasi dihapus di Pengaturan Android.',
      ],
      tone: 'default',
      icon: 'shield-checkmark-outline',
    });
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Pengaturan"
      subtitle="Personalisasi tampilan, tingkat komitmen, & data lokal"
      icon="settings-outline"
      overlays={
        <>
          {dialog ? (
            <AppDialogOverlay dialog={dialog} onClose={() => setDialog(null)} />
          ) : null}
          <PinSetupModal
            visible={pinModalMode !== null}
            mode={pinModalMode ?? 'create'}
            onComplete={(newPin) => void handlePinCompleted(newPin)}
            onClose={() => {
              setPinModalMode(null);
              setPendingStrictActivation(false);
            }}
          />
        </>
      }
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Native Engine Readiness */}
        <View style={styles.groupCard}>
          <Text style={styles.groupTitle}>Mesin Pemblokir Android</Text>
          <Pressable
            style={styles.rowButton}
            onPress={() => {
              onClose();
              onOpenPermissions();
            }}
          >
            <View style={styles.rowLeft}>
              <View
                style={[
                  styles.iconBox,
                  { backgroundColor: coreReady ? colors.safeBg : colors.primaryLight },
                ]}
              >
                <Ionicons
                  name={coreReady ? 'checkmark-circle' : 'hardware-chip-outline'}
                  size={19}
                  color={coreReady ? colors.safe : colors.primary}
                />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Status Izin & Perisai Native</Text>
                <Text style={styles.rowSub}>
                  {!nativeAvailable
                    ? 'Mode Pratinjau UI (Jalankan Android Dev Build untuk blokir sistem)'
                    : coreReady
                      ? 'Seluruh izin inti aktif & berjalan optimal'
                      : `${missingCoreCount} izin sistem belum diaktifkan`}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        {/* 2. Theme & 8 WaferDev Accent Palettes */}
        <View style={styles.groupCard}>
          <Text style={styles.groupTitle}>Tampilan & Warna Identitas</Text>

          <View style={styles.themeTabs}>
            {THEME_OPTIONS.map((opt) => {
              const selected = activeTheme === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  style={[styles.themeTab, selected && styles.themeTabSelected]}
                  onPress={() => {
                    triggerSubtleFeedback(8);
                    setTheme(opt.key);
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={15}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.themeTabText,
                      selected && styles.themeTabTextSelected,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>Warna Aksen</Text>
          <View style={styles.accentGrid}>
            {ACCENT_PALETTES.map((pal) => {
              const selected = accentId === pal.id;
              const swatch = pal[activeTheme].primary;
              return (
                <Pressable
                  key={pal.id}
                  style={[
                    styles.accentDot,
                    { backgroundColor: swatch },
                    selected && styles.accentDotSelected,
                  ]}
                  onPress={() => {
                    triggerSubtleFeedback(8);
                    setAccent(pal.id);
                  }}
                  accessibilityLabel={`Pilih warna aksen ${pal.label}`}
                >
                  {selected ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 3. Commitment & Strictness Mode */}
        <View style={styles.groupCard}>
          <Text style={styles.groupTitle}>Mode Ketegasan & Kunci PIN</Text>

          {STRICTNESS_OPTIONS.map((item) => {
            const selected = commitmentSettings.strictnessLevel === item.key;
            return (
              <Pressable
                key={item.key}
                style={[styles.strictOption, selected && styles.strictOptionSelected]}
                onPress={() => handleSelectStrictness(item.key)}
              >
                <View style={styles.iconBox}>
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={selected ? colors.primary : colors.textMuted}
                  />
                </View>
                <View style={styles.rowTextCol}>
                  <Text style={styles.rowTitle}>{item.title}</Text>
                  <Text style={styles.rowSub}>{item.desc}</Text>
                </View>
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={selected ? colors.primary : colors.textMuted}
                />
              </Pressable>
            );
          })}

          <View style={styles.divider} />

          {/* App Opening PIN & Biometric Lock */}
          <SettingToggleRow
            icon="keypad-outline"
            title="Kunci PIN Saat Membuka App Blocker"
            subtitle={
              hasPin
                ? 'PIN 6 digit tersimpan • Cegah perubahan aturan tanpa izin'
                : 'Buat PIN 6 digit untuk mengunci aplikasi ini'
            }
            checked={commitmentSettings.appLockEnabled}
            onPress={() => {
              if (!hasPin) {
                setPinModalMode('create');
                return;
              }
              void onUpdateCommitmentSettings({
                ...commitmentSettings,
                appLockEnabled: !commitmentSettings.appLockEnabled,
              });
            }}
            colors={colors}
            styles={styles}
          />

          {hasPin ? (
            <View style={styles.pinActionsRow}>
              <Pressable
                style={styles.secondaryActionChip}
                onPress={() => setPinModalMode('change')}
              >
                <Ionicons name="key-outline" size={14} color={colors.primary} />
                <Text style={styles.secondaryActionText}>Ubah PIN</Text>
              </Pressable>

              {biometricSupport.available ? (
                <Pressable
                  style={[
                    styles.secondaryActionChip,
                    commitmentSettings.biometricEnabled && styles.secondaryActionChipActive,
                  ]}
                  onPress={() => void handleToggleBiometric()}
                >
                  <Ionicons
                    name={biometricSupport.icon}
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.secondaryActionText}>
                    {biometricSupport.label}:{' '}
                    {commitmentSettings.biometricEnabled ? 'Aktif' : 'Nonaktif'}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                style={styles.dangerActionChip}
                onPress={() => setPinModalMode('disable')}
              >
                <Text style={styles.dangerActionText}>Hapus PIN</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.divider} />

          {/* Uninstall Protection: Device Admin + Accessibility Guard */}
          <SettingToggleRow
            icon="shield-outline"
            title="Perlindungan Uninstall (Device Admin)"
            subtitle={
              !nativeAvailable
                ? 'Hanya tersedia pada build APK Android'
                : commitmentSettings.uninstallProtectionEnabled
                  ? deviceAdminActive
                    ? 'Aktif • Device Admin + Penjaga Pengaturan mengunci penghapusan'
                    : 'Aktif sebagian • Aktifkan Device Admin di bawah agar OS mengunci Uninstall'
                  : 'Kunci App Blocker agar tidak bisa dihapus atau dimatikan impulsif'
            }
            checked={commitmentSettings.uninstallProtectionEnabled}
            onPress={onToggleUninstallProtection}
            colors={colors}
            styles={styles}
          />

          {nativeAvailable &&
          commitmentSettings.uninstallProtectionEnabled &&
          !deviceAdminActive ? (
            <Pressable style={styles.secondaryActionChip} onPress={onRepairDeviceAdmin}>
              <Ionicons name="shield-outline" size={14} color={colors.primary} />
              <Text style={styles.secondaryActionText}>
                Aktifkan Izin Admin Perangkat Sekarang
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.divider} />

          {/* Offline Adult / NSFW Shield */}
          <SettingToggleRow
            adultBanBadge
            title="Blokir Situs & Pencarian Dewasa (NSFW)"
            subtitle="Menahan domain & kata kunci dewasa di browser secara lokal (100% offline)"
            checked={adultContentBlockEnabled}
            onPress={onToggleAdultContentBlock}
            colors={colors}
            styles={styles}
          />
        </View>

        {/* 4. Notifications & Ongoing Focus Bar */}
        <View style={styles.groupCard}>
          <Text style={styles.groupTitle}>Pengingat & Panel Notifikasi Fokus</Text>

          <SettingToggleRow
            icon="hourglass-outline"
            title="Peringatan Halus Sisa 2 Menit"
            subtitle="Beri pengingat sebelum kuota waktu aplikasi habis"
            checked={notificationSettings.gentleReminderEnabled}
            onPress={() =>
              void applyNotifPatch({
                ...notificationSettings,
                gentleReminderEnabled: !notificationSettings.gentleReminderEnabled,
              })
            }
            colors={colors}
            styles={styles}
          />

          <View style={styles.divider} />

          <SettingToggleRow
            icon="flash-outline"
            title="Bar Status Fokus Selalu Ada (Android)"
            subtitle="Pantau sisa kuota & tombol pintasan + Fokus dari panel notifikasi"
            checked={notificationSettings.ongoingStatusEnabled}
            onPress={() =>
              void applyNotifPatch({
                ...notificationSettings,
                ongoingStatusEnabled: !notificationSettings.ongoingStatusEnabled,
              })
            }
            colors={colors}
            styles={styles}
          />

          {notificationSettings.ongoingStatusEnabled ? (
            <View style={styles.templateBox}>
              <View style={styles.previewStrip}>
                <Text style={styles.previewStripText} numberOfLines={1}>
                  {liveStatusPreview}
                </Text>
                <View style={styles.previewFakeBtn}>
                  <Text style={styles.previewFakeBtnText}>+ Fokus</Text>
                </View>
              </View>

              <Pressable
                style={styles.expandTemplateBtn}
                onPress={() => setTemplateExpanded((p) => !p)}
              >
                <Text style={styles.expandTemplateText}>
                  {templateExpanded ? 'Tutup Editor Teks Notifikasi' : 'Sesuaikan Teks & Variabel'}
                </Text>
                <Ionicons
                  name={templateExpanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.primary}
                />
              </Pressable>

              {templateExpanded ? (
                <View style={styles.templateEditor}>
                  <TextInput
                    value={draftTemplate}
                    onChangeText={setDraftTemplate}
                    onSelectionChange={(e) => setTemplateSelection(e.nativeEvent.selection)}
                    placeholder={DEFAULT_STATUS_TEMPLATE}
                    placeholderTextColor={colors.textMuted}
                    style={styles.templateInput}
                  />
                  <View style={styles.varChipsRow}>
                    {STATUS_TEMPLATE_VARIABLES.map((v) => {
                      const used = hasTemplateVariable(draftTemplate, v.key);
                      return (
                        <Pressable
                          key={v.key}
                          style={[styles.varChip, used && styles.varChipUsed]}
                          onPress={() => {
                            const res = insertTemplateVariable(
                              draftTemplate,
                              v.key,
                              templateSelection,
                            );
                            setDraftTemplate(res.text);
                          }}
                        >
                          <Text style={styles.varChipText}>{v.key}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.varChipsRow}>
                    {STATUS_TEMPLATE_PRESETS.map((p) => (
                      <Pressable
                        key={p.label}
                        style={styles.varChip}
                        onPress={() => setDraftTemplate(p.template)}
                      >
                        <Text style={styles.varChipText}>{p.label}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Pressable
                    style={styles.saveTemplateBtn}
                    onPress={() => {
                      Keyboard.dismiss();
                      const resolved = draftTemplate.trim() || DEFAULT_STATUS_TEMPLATE;
                      setDraftTemplate(resolved);
                      void applyNotifPatch({
                        ...notificationSettings,
                        statusTemplate: resolved,
                      });
                    }}
                  >
                    <Text style={styles.saveTemplateBtnText}>Terapkan Template</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.divider} />

          <SettingToggleRow
            icon="notifications-outline"
            title="Rekap Evaluasi Malam"
            subtitle="Pengingat evaluasi waktu layar setiap malam (24 jam)"
            checked={notificationSettings.dailyRecapEnabled}
            onPress={() =>
              void applyNotifPatch({
                ...notificationSettings,
                dailyRecapEnabled: !notificationSettings.dailyRecapEnabled,
              })
            }
            colors={colors}
            styles={styles}
          />

          {notificationSettings.dailyRecapEnabled ? (
            <View style={styles.recapTimeRow}>
              <Text style={styles.rowSub}>Jam pengingat:</Text>
              <View style={styles.recapInputs}>
                <TextInput
                  value={draftHour}
                  onChangeText={(t) => setDraftHour(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.recapTimeInput}
                />
                <Text style={styles.rowTitle}>:</Text>
                <TextInput
                  value={draftMinute}
                  onChangeText={(t) => setDraftMinute(t.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={styles.recapTimeInput}
                />
                <Pressable
                  style={styles.smallPillBtn}
                  onPress={() => {
                    Keyboard.dismiss();
                    const h = Math.max(0, Math.min(23, Number(draftHour) || 21));
                    const m = Math.max(0, Math.min(59, Number(draftMinute) || 30));
                    setDraftHour(String(h).padStart(2, '0'));
                    setDraftMinute(String(m).padStart(2, '0'));
                    void applyNotifPatch({
                      ...notificationSettings,
                      dailyRecapHour: h,
                      dailyRecapMinute: m,
                    });
                  }}
                >
                  <Text style={styles.smallPillBtnText}>Simpan</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {/* 5. Tentang & Privasi (Money Manager Style) */}
        <View style={styles.groupCard}>
          <Text style={styles.groupTitle}>Tentang & Privasi</Text>

          <View style={styles.aboutHeader}>
            <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.rowTextCol}>
              <View style={styles.aboutTitleRow}>
                <Text style={styles.rowTitle}>App Blocker</Text>
                <View style={styles.versionBadge}>
                  <Text style={styles.versionBadgeText}>v{appConfig.expo.version}</Text>
                </View>
              </View>
              <Text style={styles.rowSub}>
                100% Offline & Lokal • Semua aturan & catatan fokus hanya tersimpan di perangkat Anda
              </Text>
            </View>
          </View>

          <Pressable style={styles.privacyLinkRow} onPress={handleOpenPrivacyPolicy}>
            <Ionicons name="document-lock-outline" size={16} color={colors.primary} />
            <Text style={styles.privacyLinkText}>Kebijakan Privasi & Penyimpanan Data</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </Pressable>
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 18,
      paddingBottom: 28,
      gap: 14,
    },
    groupCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    groupTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    rowButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    rowLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBoxActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    rowTextCol: {
      flex: 1,
      gap: 2,
    },
    rowTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    rowSub: {
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.textMuted,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    themeTabs: {
      flexDirection: 'row',
      gap: 8,
    },
    themeTab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    themeTabSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    themeTabText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    themeTabTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
      marginTop: 2,
    },
    accentGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    accentDot: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },
    accentDotSelected: {
      borderWidth: 2,
      borderColor: colors.text,
    },
    strictOption: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      padding: 11,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    strictOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    smallPillBtn: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    smallPillBtnText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.primary,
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
    pinActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    secondaryActionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryActionChipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    secondaryActionText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.primary,
    },
    dangerActionChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.shieldBg,
    },
    dangerActionText: {
      fontSize: 11.5,
      fontWeight: '700',
      color: colors.shield,
    },
    templateBox: {
      gap: 9,
    },
    previewStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      backgroundColor: colors.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    previewStripText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    previewFakeBtn: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    previewFakeBtnText: {
      fontSize: 11,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    expandTemplateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    expandTemplateText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    templateEditor: {
      gap: 8,
    },
    templateInput: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 11,
      paddingVertical: 8,
      fontSize: 12.5,
      color: colors.text,
    },
    varChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    varChip: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    varChipUsed: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    varChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.text,
    },
    saveTemplateBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingVertical: 9,
      alignItems: 'center',
    },
    saveTemplateBtnText: {
      color: '#FFFFFF',
      fontSize: 12.5,
      fontWeight: '700',
    },
    recapTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    recapInputs: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    recapTimeInput: {
      width: 40,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      textAlign: 'center',
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    aboutHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    aboutTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    versionBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    versionBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    privacyLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    privacyLinkText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
  });
