import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatDurationMinutes } from '../utils/timeFormat';
import {
  BottomSheetModal,
  BottomSheetSaveButton,
  BottomSheetScrollView,
} from './BottomSheetModal';
import { MinuteSlider } from './MinuteSlider';

interface PauseShieldModalProps {
  visible: boolean;
  onSelectPause: (durationMinutes: number | null) => void;
  onClose: () => void;
}

export function PauseShieldModal({
  visible,
  onSelectPause,
  onClose,
}: PauseShieldModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [pauseMinutes, setPauseMinutes] = useState(15);
  const [indefinite, setIndefinite] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPauseMinutes(15);
    setIndefinite(false);
  }, [visible]);

  const adjustMinutes = (delta: number) => {
    triggerSubtleFeedback(8);
    setIndefinite(false);
    setPauseMinutes((prev) => Math.max(1, Math.min(180, prev + delta)));
  };

  const handleConfirm = () => {
    triggerSubtleFeedback(10);
    onSelectPause(indefinite ? null : pauseMinutes);
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Aktifkan Mode Pause"
      subtitle="Buka sementara seluruh blokiran tanpa terkecuali"
      icon="pause-circle-outline"
      footer={
        <BottomSheetSaveButton
          label={
            indefinite
              ? 'Aktifkan Mode Pause (Manual)'
              : `Pause Selama ${formatDurationMinutes(pauseMinutes)}`
          }
          onPress={handleConfirm}
        />
      }
    >
      <BottomSheetScrollView contentContainerStyle={styles.body}>
        <View style={styles.noticeCard}>
          <Ionicons name="lock-open-outline" size={18} color={colors.warning} />
          <Text style={styles.noticeText}>
            Saat Mode Pause aktif, seluruh batas aplikasi, blokir mutlak, Short Feeds, Stories, Website, dan Jadwal Fokus aktif dilepas sementara.
          </Text>
        </View>

        <View style={[styles.sliderCard, !indefinite && styles.cardActive]}>
          <View style={styles.sliderTopRow}>
            <View>
              <Text style={styles.sectionLabel}>Durasi Jeda Otomatis</Text>
              <Text style={styles.sectionSub}>
                Perisai menyala kembali otomatis saat waktu habis
              </Text>
            </View>
          </View>

          <View style={styles.stepperRow}>
            <Pressable
              style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              onPress={() => adjustMinutes(-5)}
            >
              <Text style={styles.stepBtnText}>-5m</Text>
            </Pressable>

            <View style={styles.minuteDisplayBox}>
              <Text
                style={[
                  styles.minuteDisplayValue,
                  indefinite && { color: colors.textMuted },
                ]}
              >
                {indefinite ? 'Manual' : formatDurationMinutes(pauseMinutes)}
              </Text>
              <Text style={styles.minuteDisplaySub}>
                {indefinite ? 'Tanpa batas waktu' : `${pauseMinutes} menit`}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed]}
              onPress={() => adjustMinutes(5)}
            >
              <Text style={styles.stepBtnText}>+5m</Text>
            </Pressable>
          </View>

          <MinuteSlider
            value={pauseMinutes}
            min={1}
            max={180}
            step={1}
            ticks={[1, 15, 30, 60, 120, 180]}
            onChange={(val) => {
              setIndefinite(false);
              setPauseMinutes(val);
            }}
          />
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.indefiniteBtn,
            indefinite && styles.indefiniteBtnActive,
            pressed && styles.pressed,
          ]}
          onPress={() => {
            triggerSubtleFeedback(8);
            setIndefinite((prev) => !prev);
          }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: indefinite }}
        >
          <View style={styles.indefiniteLeft}>
            <View style={styles.indefiniteIconBox}>
              <Ionicons name="infinite-outline" size={18} color={colors.warning} />
            </View>
            <View style={styles.indefiniteTextCol}>
              <Text style={styles.indefiniteTitle}>Jeda Sampai Diaktifkan Lagi</Text>
              <Text style={styles.indefiniteSub}>
                Abaikan durasi slider — perisai tetap terbuka sampai kamu menyalakannya manual.
              </Text>
            </View>
          </View>
          <Ionicons
            name={indefinite ? 'checkbox' : 'square-outline'}
            size={21}
            color={indefinite ? colors.warning : colors.textMuted}
          />
        </Pressable>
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
    noticeCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.warningBg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.warning,
      padding: 12,
    },
    noticeText: {
      flex: 1,
      fontSize: 12,
      lineHeight: 17,
      color: colors.text,
    },
    sliderCard: {
      backgroundColor: colors.surfaceElevated,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 12,
    },
    cardActive: {
      borderColor: colors.primary,
    },
    sliderTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionLabel: {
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
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    stepBtnText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplayBox: {
      flex: 1,
      alignItems: 'center',
      gap: 1,
    },
    minuteDisplayValue: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    minuteDisplaySub: {
      fontSize: 11.5,
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    indefiniteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      gap: 10,
    },
    indefiniteBtnActive: {
      backgroundColor: colors.warningBg,
      borderColor: colors.warning,
    },
    indefiniteLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    indefiniteIconBox: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    indefiniteTextCol: {
      flex: 1,
      gap: 2,
    },
    indefiniteTitle: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
    },
    indefiniteSub: {
      fontSize: 11.5,
      lineHeight: 15,
      color: colors.textMuted,
    },
    pressed: {
      opacity: 0.78,
    },
  });
