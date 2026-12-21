import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  NativePermissionsStatus,
  PermissionTarget,
  previewNativeCalmShield,
} from '../../modules/blocker-engine';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { BottomSheetModal, BottomSheetScrollView } from './BottomSheetModal';

interface PermissionSetupSheetProps {
  visible: boolean;
  nativeAvailable: boolean;
  permissions: NativePermissionsStatus;
  onOpenPermission: (target: PermissionTarget) => void;
  onRefresh: () => void;
  onClose: () => void;
}

export function PermissionSetupSheet({
  visible,
  nativeAvailable,
  permissions,
  onOpenPermission,
  onRefresh,
  onClose,
}: PermissionSetupSheetProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const items: {
    target: PermissionTarget;
    title: string;
    desc: string;
    granted: boolean;
    required: boolean;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    {
      target: 'usage',
      title: '1. Akses Durasi Penggunaan (Usage Access)',
      desc: 'Menghitung akurat berapa menit aplikasi dibuka hari ini agar kuota harian bekerja.',
      granted: permissions.usageAccess,
      required: true,
      icon: 'hourglass-outline',
    },
    {
      target: 'accessibility',
      title: '2. Layanan Perisai & Short-Feed (Accessibility)',
      desc: 'Mendeteksi saat kuota aplikasi habis dan menutup otomatis Instagram Reels, YouTube Shorts, & TikTok.',
      granted: permissions.accessibility,
      required: true,
      icon: 'shield-checkmark-outline',
    },
    {
      target: 'overlay',
      title: '3. Tampil di Atas Aplikasi (Calm Shield)',
      desc: 'Memastikan layar jeda fokus muncul mulus saat batas waktu tercapai.',
      granted: permissions.overlay,
      required: false,
      icon: 'layers-outline',
    },
    {
      target: 'battery',
      title: '4. Jaga Servis Tetap Hidup (Tanpa Hemat Baterai)',
      desc: 'Mencegah sistem Android mematikan pemantau fokus secara diam-diam di latar belakang.',
      granted: permissions.batteryOptimizationIgnored,
      required: false,
      icon: 'battery-charging-outline',
    },
  ];

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Kesiapan Mesin Pemblokir"
      subtitle="100% berjalan lokal tanpa membaca teks ketikan pribadi"
      icon="hardware-chip-outline"
    >
      <BottomSheetScrollView contentContainerStyle={styles.body}>
        {!nativeAvailable ? (
          <View style={styles.previewNotice}>
            <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
            <View style={styles.previewNoticeTextCol}>
              <Text style={styles.previewNoticeTitle}>Mode Pratinjau UI (Expo Go / Web)</Text>
              <Text style={styles.previewNoticeDesc}>
                Untuk mengaktifkan blokir aplikasi & Short Feeds secara nyata di Android, jalankan{' '}
                Development Build (`npx expo run:android` atau `eas build`).
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.privacyBanner}>
          <Ionicons name="lock-closed-outline" size={16} color={colors.safe} />
          <Text style={styles.privacyText}>
            Seluruh pemeriksaan layar berjalan 100% offline di memori perangkatmu — tidak pernah membaca password, chat, atau mengirim data ke internet.
          </Text>
        </View>

        {nativeAvailable && !permissions.accessibility ? (
          <View style={styles.tipBanner}>
            <Ionicons name="help-circle-outline" size={16} color={colors.warning} />
            <Text style={styles.tipText}>
              Jika toggle Accessibility bertuliskan "Setelan dibatasi" (Android 13+): buka Pengaturan HP → Aplikasi → App Blocker → ikon 3 titik pojok kanan atas → pilih "Izinkan setelan terbatas". Untuk Xiaomi/Oppo/Vivo, aktifkan juga izin #3 (Overlay) agar layar Calm Shield muncul.
            </Text>
          </View>
        ) : null}

        <View style={styles.list}>
          {items.map((item) => (
            <Pressable
              key={item.target}
              style={[styles.permCard, item.granted && styles.permCardGranted]}
              onPress={() => onOpenPermission(item.target)}
              disabled={!nativeAvailable}
            >
              <View
                style={[
                  styles.permIconBox,
                  {
                    backgroundColor: item.granted ? colors.safeBg : colors.primaryLight,
                  },
                ]}
              >
                <Ionicons
                  name={item.granted ? 'checkmark-circle' : item.icon}
                  size={20}
                  color={item.granted ? colors.safe : colors.primary}
                />
              </View>

              <View style={styles.permContent}>
                <View style={styles.permTitleRow}>
                  <Text style={styles.permTitle}>{item.title}</Text>
                </View>
                <Text style={styles.permDesc}>{item.desc}</Text>
                <View style={styles.permFooter}>
                  <Text
                    style={[
                      styles.permStatusText,
                      { color: item.granted ? colors.safe : colors.warning },
                    ]}
                  >
                    {item.granted
                      ? 'Aktif'
                      : item.required
                        ? 'Wajib Diaktifkan'
                        : 'Disarankan'}
                  </Text>
                  {nativeAvailable && !item.granted ? (
                    <Text style={styles.permActionLink}>Buka Pengaturan →</Text>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </View>

        {nativeAvailable ? (
          <View style={styles.bottomActions}>
            <Pressable
              style={styles.previewShieldBtn}
              onPress={() =>
                void previewNativeCalmShield(
                  'Instagram',
                  'Begini tampilan layar Calm Shield saat kuota waktumu habis.',
                )
              }
            >
              <Ionicons name="eye-outline" size={17} color={colors.primary} />
              <Text style={styles.previewShieldText}>Lihat Pratinjau Layar Calm Shield</Text>
            </Pressable>

            <Pressable style={styles.refreshBtn} onPress={onRefresh}>
              <Ionicons name="refresh-outline" size={16} color={colors.textMuted} />
              <Text style={styles.refreshText}>Periksa Ulang Status Izin</Text>
            </Pressable>
          </View>
        ) : null}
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
    previewNotice: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.primaryLight,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.primary,
      padding: 13,
    },
    previewNoticeTextCol: {
      flex: 1,
      gap: 3,
    },
    previewNoticeTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    previewNoticeDesc: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    privacyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: colors.safeBg,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    privacyText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.text,
      fontWeight: '500',
    },
    tipBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
      backgroundColor: colors.warningBg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.warning,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    tipText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: colors.text,
      fontWeight: '500',
    },
    list: {
      gap: 10,
    },
    permCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
    },
    permCardGranted: {
      borderColor: colors.safe,
    },
    permIconBox: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    permContent: {
      flex: 1,
      gap: 4,
    },
    permTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    permTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    permDesc: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    permFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 4,
    },
    permStatusText: {
      fontSize: 11.5,
      fontWeight: '700',
    },
    permActionLink: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    bottomActions: {
      gap: 8,
      marginTop: 4,
    },
    previewShieldBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    previewShieldText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
    },
    refreshBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
    },
    refreshText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
  });
