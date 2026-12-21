import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import {
  authenticateWithBiometric,
  BiometricSupportInfo,
  PIN_LENGTH,
  StrictnessLevel,
  verifyStoredPin,
} from '../services/commitmentLock';
import { triggerSuccessFeedback, triggerWarningFeedback } from '../utils/haptics';
import { BottomSheetModal, BottomSheetScrollView } from './BottomSheetModal';
import { PinPad } from './PinPad';

interface CommitmentGateModalProps {
  visible: boolean;
  actionLabel: string;
  strictnessLevel: StrictnessLevel;
  strictUntilTimestamp: number | null;
  hasPin: boolean;
  biometricEnabled: boolean;
  biometricSupport: BiometricSupportInfo;
  onAuthorized: () => void;
  onClose: () => void;
}

export function CommitmentGateModal({
  visible,
  actionLabel,
  strictnessLevel,
  strictUntilTimestamp,
  hasPin,
  biometricEnabled,
  biometricSupport,
  onAuthorized,
  onClose,
}: CommitmentGateModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const breathScale = useRef(new Animated.Value(0.88)).current;
  const waitDuration = strictnessLevel === 'mindful' ? 0 : 5;
  const [secondsLeft, setSecondsLeft] = useState(waitDuration);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const isTimeLocked =
    strictUntilTimestamp !== null && strictUntilTimestamp > Date.now();

  useEffect(() => {
    if (!visible) return;
    setSecondsLeft(strictnessLevel === 'mindful' ? 0 : 5);
    setPin('');
    setPinError(null);

    breathScale.setValue(0.88);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathScale, {
          toValue: 1.14,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breathScale, {
          toValue: 0.88,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [visible, strictnessLevel, breathScale]);

  useEffect(() => {
    if (!visible || isTimeLocked || (strictnessLevel === 'strict' && hasPin)) return;
    if (secondsLeft <= 0) return;

    const timer = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [visible, secondsLeft, isTimeLocked, strictnessLevel, hasPin]);

  const canProceedMindfulOrFriction = secondsLeft === 0;

  const handlePinChange = async (next: string) => {
    setPin(next);
    if (pinError) setPinError(null);
    if (next.length < PIN_LENGTH) return;

    const ok = await verifyStoredPin(next);
    if (ok) {
      triggerSuccessFeedback();
      setPin('');
      onAuthorized();
    } else {
      triggerWarningFeedback();
      setPin('');
      setPinError('PIN komitmen salah.');
    }
  };

  const handleBiometric = async () => {
    const ok = await authenticateWithBiometric('Verifikasi komitmen App Blocker');
    if (ok) {
      triggerSuccessFeedback();
      onAuthorized();
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Jeda Sadar & Komitmen"
      subtitle={actionLabel}
      icon="shield-half-outline"
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {isTimeLocked ? (
          <View style={styles.lockedBox}>
            <View style={styles.lockedIconBadge}>
              <Ionicons name="lock-closed" size={28} color={colors.shield} />
            </View>
            <Text style={styles.lockedTitle}>Kunci Waktu Sedang Aktif</Text>
            <Text style={styles.lockedDesc}>
              Kamu mengaktifkan Kunci Komitmen Waktu hingga{' '}
              {new Date(strictUntilTimestamp).toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              . Aturan tidak dapat dimatikan sebelum jadwal selesai.
            </Text>
            <Pressable style={styles.keepFocusBtn} onPress={onClose}>
              <Text style={styles.keepFocusBtnText}>Tetap Jaga Fokus</Text>
            </Pressable>
          </View>
        ) : strictnessLevel === 'strict' && hasPin ? (
          <View style={styles.pinWrap}>
            <Text style={styles.sectionTitle}>Masukkan PIN Komitmen</Text>
            <Text style={styles.sectionDesc}>
              Mode Terkunci aktif. Masukkan 6 digit PIN sebelum melonggarkan aturan ini.
            </Text>
            <PinPad
              value={pin}
              errorMessage={pinError}
              biometricVisible={biometricEnabled && biometricSupport.available}
              biometricIcon={biometricSupport.icon}
              onChange={(val) => void handlePinChange(val)}
              onPressBiometric={() => void handleBiometric()}
            />
          </View>
        ) : (
          <View style={styles.mindfulWrap}>
            <View style={styles.ringHost}>
              <Animated.View
                style={[
                  styles.outerRing,
                  {
                    transform: [{ scale: breathScale }],
                  },
                ]}
              />
              <View style={styles.innerRing}>
                <Text style={styles.countdownText}>
                  {secondsLeft > 0 ? `${secondsLeft}d` : 'Siap'}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>
              {secondsLeft > 0
                ? 'Tarik napas pelan sejenak...'
                : 'Masih ingin melanjutkan perubahan ini?'}
            </Text>
            <Text style={styles.sectionDesc}>
              Jeda singkat ini membantu membedakan kebutuhan nyata dari dorongan impulsif membuka distraksi.
            </Text>

            <View style={styles.actionRow}>
              <Pressable style={styles.keepFocusBtn} onPress={onClose}>
                <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
                <Text style={styles.keepFocusBtnText}>Tetap Fokus</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.proceedBtn,
                  !canProceedMindfulOrFriction && styles.proceedBtnDisabled,
                ]}
                disabled={!canProceedMindfulOrFriction}
                onPress={() => {
                  triggerSuccessFeedback();
                  onAuthorized();
                }}
              >
                <Text style={styles.proceedBtnText}>
                  {secondsLeft > 0 ? `Tunggu ${secondsLeft}d` : 'Lanjutkan'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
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
    lockedBox: {
      alignItems: 'center',
      paddingVertical: 12,
      gap: 12,
    },
    lockedIconBadge: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.shieldBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockedTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    lockedDesc: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: 'center',
    },
    pinWrap: {
      alignItems: 'center',
      gap: 6,
    },
    mindfulWrap: {
      alignItems: 'center',
      gap: 14,
    },
    ringHost: {
      width: 112,
      height: 112,
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: 4,
    },
    outerRing: {
      position: 'absolute',
      width: 98,
      height: 98,
      borderRadius: 49,
      backgroundColor: colors.primaryLight,
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    innerRing: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countdownText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    sectionDesc: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: 'center',
      maxWidth: 310,
    },
    phraseBox: {
      width: '100%',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      gap: 8,
    },
    phrasePromptLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
    },
    phraseTarget: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.primary,
      lineHeight: 18,
    },
    phraseInput: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 13,
      color: colors.text,
    },
    actionRow: {
      width: '100%',
      gap: 10,
      marginTop: 4,
    },
    keepFocusBtn: {
      width: '100%',
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingVertical: 13,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    keepFocusBtnText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    proceedBtn: {
      width: '100%',
      backgroundColor: colors.surfaceElevated,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    proceedBtnDisabled: {
      opacity: 0.45,
    },
    proceedBtnText: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
  });
