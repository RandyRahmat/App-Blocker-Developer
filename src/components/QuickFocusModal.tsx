import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
import { MinuteSlider } from './MinuteSlider';

interface QuickFocusModalProps {
  visible: boolean;
  quickFocus: QuickFocusSession;
  quickFocusRemainingMs: number;
  onStart: (durationMinutes: number) => void;
  onRequestStop: () => void;
  onClose: () => void;
}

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

  const isRunning = quickFocus.active && quickFocusRemainingMs > 0;

  const adjustMinutes = (delta: number) => {
    triggerSubtleFeedback(8);
    setDuration((prev) => Math.max(5, Math.min(180, prev + delta)));
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={isRunning ? 'Sesi Fokus Berjalan' : 'Mulai Sesi Fokus'}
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
              onStart(duration);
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
              Target durasi {formatDurationMinutes(quickFocus.durationMinutes)}
            </Text>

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
          </View>
        ) : (
          <View style={styles.sliderCard}>
            <View>
              <Text style={styles.sectionLabel}>Durasi Kunci Fokus</Text>
              <Text style={styles.sectionSub}>
                Geser atau atur berapa menit sesi fokus berjalan
              </Text>
            </View>

            <View style={styles.stepperRow}>
              <Pressable
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                onPress={() => adjustMinutes(-5)}
              >
                <Text style={styles.stepBtnText}>-5m</Text>
              </Pressable>

              <View style={styles.minuteDisplayBox}>
                <Text style={styles.minuteDisplayValue}>
                  {formatDurationMinutes(duration)}
                </Text>
                <Text style={styles.minuteDisplaySub}>{duration} menit</Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
                onPress={() => adjustMinutes(5)}
              >
                <Text style={styles.stepBtnText}>+5m</Text>
              </Pressable>
            </View>

            <MinuteSlider
              value={duration}
              min={5}
              max={180}
              step={5}
              ticks={[5, 25, 45, 60, 120, 180]}
              onChange={setDuration}
            />
          </View>
        )}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      padding: 18,
      gap: 14,
    },
    sliderCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.primary,
      padding: 14,
      gap: 12,
    },
    sectionLabel: {
      fontSize: 13.5,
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
    pressed: {
      opacity: 0.78,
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
