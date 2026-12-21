import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { QUICK_FOCUS_DURATIONS } from '../constants/defaults';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { QuickFocusSession } from '../types/blocker';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatCountdownMs, formatDurationMinutes } from '../utils/timeFormat';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';

interface QuickFocusModalProps {
  visible: boolean;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  onStart: (durationMinutes: number, title: string, strict: boolean) => void;
  onRequestStop: () => void;
  onClose: () => void;
}

const SESSION_TITLES = [
  { label: 'Deep Work', icon: 'code-slash-outline' as const },
  { label: 'Belajar Fokus', icon: 'book-outline' as const },
  { label: 'Rehat Sosmed', icon: 'leaf-outline' as const },
  { label: 'Fokus Ibadah / Tenang', icon: 'moon-outline' as const },
];

export function QuickFocusModal({
  visible,
  quickFocus,
  quickFocusRemainingMs,
  onStart,
  onRequestStop,
  onClose,
}: QuickFocusModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [duration, setDuration] = useState(25);
  const [selectedTitle, setSelectedTitle] = useState(SESSION_TITLES[0].label);
  const [strictLocked, setStrictLocked] = useState(false);

  const isRunning = quickFocus.active && quickFocusRemainingMs > 0;

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={isRunning ? 'Sesi Fokus Berjalan' : 'Mulai Sesi Fokus Instan'}
      subtitle={
        isRunning
          ? 'Seluruh Short Feeds & aplikasi terpantau sedang dikunci'
          : 'Kunci cepat aplikasi pengganggu & Short Feeds sekarang'
      }
      icon="flame-outline"
      footer={
        !isRunning ? (
          <BottomSheetSaveButton
            label={`Mulai Fokus (${formatDurationMinutes(duration)})`}
            icon="shield-checkmark-outline"
            onPress={() => {
              onStart(duration, selectedTitle, strictLocked);
              onClose();
            }}
          />
        ) : undefined
      }
    >
      <BottomSheetScrollView contentContainerStyle={styles.body}>
        {isRunning ? (
          <View style={styles.runningCard}>
            <View style={styles.runningBadge}>
              <Ionicons name="flame" size={26} color={colors.primary} />
            </View>
            <Text style={styles.runningTitle}>{quickFocus.title}</Text>
            <Text style={styles.runningTimer}>
              {formatCountdownMs(quickFocusRemainingMs)}
            </Text>
            <Text style={styles.runningSub}>
              Target durasi {formatDurationMinutes(quickFocus.durationMinutes)} •{' '}
              {quickFocus.strict ? 'Mode Terkunci (Tanpa Batal)' : 'Mode Sadar'}
            </Text>

            {quickFocus.strict ? (
              <View style={styles.strictNotice}>
                <Ionicons name="lock-closed" size={15} color={colors.primary} />
                <Text style={styles.strictNoticeText}>
                  Sesi ini dikunci ketat atas pilihanmu sendiri hingga waktu selesai.
                </Text>
              </View>
            ) : (
              <Pressable
                style={styles.stopBtn}
                onPress={() => {
                  onClose();
                  onRequestStop();
                }}
              >
                <Ionicons name="stop-circle-outline" size={18} color={colors.shield} />
                <Text style={styles.stopBtnText}>Akhiri Sesi Lebih Awal</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Pilih Tujuan Fokus</Text>
              <View style={styles.presetGrid}>
                {SESSION_TITLES.map((item) => {
                  const selected = selectedTitle === item.label;
                  return (
                    <Pressable
                      key={item.label}
                      style={[styles.titleChip, selected && styles.titleChipSelected]}
                      onPress={() => {
                        triggerSubtleFeedback(8);
                        setSelectedTitle(item.label);
                      }}
                    >
                      <Ionicons
                        name={item.icon}
                        size={16}
                        color={selected ? colors.primary : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.titleChipText,
                          selected && styles.titleChipTextSelected,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Durasi Kunci Fokus</Text>
              <View style={styles.durationGrid}>
                {QUICK_FOCUS_DURATIONS.map((min) => {
                  const selected = duration === min;
                  return (
                    <Pressable
                      key={min}
                      style={[
                        styles.durationCard,
                        selected && styles.durationCardSelected,
                      ]}
                      onPress={() => {
                        triggerSubtleFeedback(8);
                        setDuration(min);
                      }}
                    >
                      <Text
                        style={[
                          styles.durationNumber,
                          selected && styles.durationNumberSelected,
                        ]}
                      >
                        {formatDurationMinutes(min)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              style={[
                styles.strictToggleCard,
                strictLocked && styles.strictToggleCardActive,
              ]}
              onPress={() => {
                triggerSubtleFeedback(10);
                setStrictLocked((prev) => !prev);
              }}
            >
              <View style={styles.strictToggleLeft}>
                <View style={styles.strictIconBox}>
                  <Ionicons
                    name={strictLocked ? 'lock-closed' : 'lock-open-outline'}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.strictTextCol}>
                  <Text style={styles.strictTitle}>Kunci Ketat Tanpa Batal</Text>
                  <Text style={styles.strictSub}>
                    Hilangkan tombol batal & tambahan +5 menit selama sesi berlangsung.
                  </Text>
                </View>
              </View>
              <Ionicons
                name={strictLocked ? 'checkbox' : 'square-outline'}
                size={22}
                color={strictLocked ? colors.primary : colors.textMuted}
              />
            </Pressable>
          </>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 20,
      gap: 18,
    },
    section: {
      gap: 10,
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    titleChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 11,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    titleChipSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    titleChipText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textMuted,
    },
    titleChipTextSelected: {
      color: colors.primary,
      fontWeight: '700',
    },
    durationGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    durationCard: {
      minWidth: '30%',
      flexGrow: 1,
      paddingVertical: 12,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    durationCardSelected: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    durationNumber: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    durationNumberSelected: {
      color: colors.primary,
    },
    strictToggleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: 13,
      borderRadius: 13,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    strictToggleCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    strictToggleLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    strictIconBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    strictTextCol: {
      flex: 1,
      gap: 2,
    },
    strictTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    strictSub: {
      fontSize: 11.5,
      color: colors.textMuted,
      lineHeight: 16,
    },
    runningCard: {
      alignItems: 'center',
      paddingVertical: 10,
      gap: 10,
    },
    runningBadge: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    runningTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
    },
    runningTimer: {
      fontSize: 36,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    runningSub: {
      fontSize: 12.5,
      color: colors.textMuted,
      textAlign: 'center',
    },
    strictNotice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.primaryLight,
      borderRadius: 11,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginTop: 8,
    },
    strictNoticeText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      color: colors.primary,
    },
    stopBtn: {
      marginTop: 10,
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: colors.shieldBg,
      borderWidth: 1,
      borderColor: colors.shield,
    },
    stopBtnText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.shield,
    },
  });
