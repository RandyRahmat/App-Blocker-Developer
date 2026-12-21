import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { PIN_LENGTH, verifyStoredPin } from '../services/commitmentLock';
import { BottomSheetModal } from './BottomSheetModal';
import { PinPad } from './PinPad';

export type PinSetupMode = 'create' | 'change' | 'disable' | 'verify';

interface PinSetupModalProps {
  visible: boolean;
  mode: PinSetupMode;
  subtitle?: string;
  onComplete: (newPin?: string) => void;
  onClose: () => void;
}

type Stage = 'verify-current' | 'enter-new' | 'confirm-new';

export function PinSetupModal({
  visible,
  mode,
  subtitle = 'PIN 6 digit untuk mengunci komitmen & pengaturan blokir',
  onComplete,
  onClose,
}: PinSetupModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [stage, setStage] = useState<Stage>('enter-new');
  const [pinInput, setPinInput] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    setPinInput('');
    setFirstPin('');
    setErrorMessage(null);
    busyRef.current = false;
    setStage(mode === 'create' ? 'enter-new' : 'verify-current');
  }, [visible, mode]);

  const headerTitle =
    mode === 'create'
      ? 'Buat PIN Komitmen'
      : mode === 'change'
        ? 'Ubah PIN Komitmen'
        : mode === 'verify'
          ? 'Konfirmasi PIN Komitmen'
          : 'Nonaktifkan PIN Komitmen';

  const stageTitle =
    stage === 'verify-current'
      ? mode === 'verify'
        ? 'Masukkan PIN Komitmen'
        : mode === 'disable'
          ? 'Masukkan PIN Saat Ini'
          : 'Verifikasi PIN Lama'
      : stage === 'enter-new'
        ? 'Masukkan PIN Baru (6 Digit)'
        : 'Ulangi PIN Baru';

  const stageSubtitle =
    stage === 'verify-current'
      ? 'Verifikasi PIN diperlukan sebelum mengubah aturan yang dikunci.'
      : stage === 'enter-new'
        ? 'Gunakan 6 angka (atau minta teman menyimpannya untuk mode ketat).'
        : 'Masukkan kembali 6 digit PIN yang sama.';

  const handleChangePin = async (next: string) => {
    setPinInput(next);
    if (errorMessage) setErrorMessage(null);

    if (next.length < PIN_LENGTH || busyRef.current) return;
    busyRef.current = true;
    try {
      if (stage === 'verify-current') {
        const valid = await verifyStoredPin(next);
        if (!valid) {
          setPinInput('');
          setErrorMessage('PIN tidak sesuai, coba lagi.');
          return;
        }
        setPinInput('');
        if (mode === 'disable' || mode === 'verify') {
          onComplete();
          return;
        }
        setStage('enter-new');
        return;
      }

      if (stage === 'enter-new') {
        setFirstPin(next);
        setPinInput('');
        setStage('confirm-new');
        return;
      }

      if (next !== firstPin) {
        setPinInput('');
        setFirstPin('');
        setStage('enter-new');
        setErrorMessage('PIN belum cocok, ulangi dari awal.');
        return;
      }

      setPinInput('');
      onComplete(next);
    } finally {
      busyRef.current = false;
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={headerTitle}
      subtitle={subtitle}
      icon="shield-checkmark-outline"
      closeAccessibilityLabel="Tutup PIN"
    >
      <View style={styles.body}>
        <Text style={styles.stageTitle}>{stageTitle}</Text>
        <Text style={styles.stageSubtitle}>{stageSubtitle}</Text>

        <PinPad
          value={pinInput}
          errorMessage={errorMessage}
          onChange={(next) => void handleChangePin(next)}
        />
      </View>
    </BottomSheetModal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    body: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 12,
      alignItems: 'center',
    },
    stageTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },
    stageSubtitle: {
      fontSize: 12,
      color: colors.textMuted,
      textAlign: 'center',
      marginTop: 4,
      marginBottom: 18,
      maxWidth: 300,
      lineHeight: 18,
    },
  });
