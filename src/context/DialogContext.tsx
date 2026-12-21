import Ionicons from '@expo/vector-icons/Ionicons';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppDialogModal, DialogConfig, DialogTone } from '../components/AppDialog';
import { ThemeColors } from '../constants/theme';
import { useTheme } from './ThemeContext';

export type ToastTone = 'success' | 'info' | 'warning' | 'danger';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: DialogTone;
  icon?: keyof typeof Ionicons.glyphMap;
  onConfirm: () => void;
}

interface DialogContextValue {
  showDialog: (config: DialogConfig) => void;
  showAlert: (title: string, message: string, tone?: DialogTone) => void;
  confirmAction: (options: ConfirmOptions) => void;
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void;
}

const DialogContext = createContext<DialogContextValue>({
  showDialog: () => {},
  showAlert: () => {},
  confirmAction: () => {},
  showToast: () => {},
});

const TOAST_DURATION_MS = 2500;
const TOAST_ACTION_DURATION_MS = 4600;

export function DialogProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTranslateY = useRef(new Animated.Value(16)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeToastIdRef = useRef<number | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const closingId = activeToastIdRef.current;
    Animated.parallel([
      Animated.timing(toastOpacity, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(toastTranslateY, {
        toValue: 12,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished && activeToastIdRef.current === closingId) {
        activeToastIdRef.current = null;
        setToast(null);
      }
    });
  }, [toastOpacity, toastTranslateY]);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success', action?: ToastAction) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }

      const nextId = Date.now() + Math.random();
      activeToastIdRef.current = nextId;
      setToast({ id: nextId, message, tone, action });
      toastOpacity.setValue(0);
      toastTranslateY.setValue(16);

      Animated.parallel([
        Animated.timing(toastOpacity, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(toastTranslateY, {
          toValue: 0,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();

      toastTimerRef.current = setTimeout(() => {
        dismissToast();
      }, action ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS);
    },
    [dismissToast, toastOpacity, toastTranslateY],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const showDialog = useCallback((config: DialogConfig) => {
    setDialog(config);
  }, []);

  const showAlert = useCallback((title: string, message: string, tone: DialogTone = 'warning') => {
    setDialog({
      title,
      message,
      tone,
      buttons: [{ label: 'Mengerti', variant: 'primary' }],
    });
  }, []);

  const confirmAction = useCallback(
    ({
      title,
      message,
      confirmLabel = 'Lanjutkan',
      cancelLabel = 'Batal',
      tone = 'danger',
      icon,
      onConfirm,
    }: ConfirmOptions) => {
      setDialog({
        title,
        message,
        tone,
        icon,
        buttons: [
          { label: cancelLabel, variant: 'cancel' },
          {
            label: confirmLabel,
            variant: tone === 'danger' ? 'danger' : 'primary',
            onPress: onConfirm,
          },
        ],
      });
    },
    [],
  );

  const value = useMemo<DialogContextValue>(
    () => ({ showDialog, showAlert, confirmAction, showToast }),
    [showDialog, showAlert, confirmAction, showToast],
  );

  const toastToneMeta = toast
    ? toast.tone === 'success'
      ? { icon: 'checkmark-circle' as const, color: colors.safe, bg: colors.safeBg }
      : toast.tone === 'warning'
        ? { icon: 'time' as const, color: colors.warning, bg: colors.warningBg }
        : toast.tone === 'danger'
          ? { icon: 'shield' as const, color: colors.shield, bg: colors.shieldBg }
          : { icon: 'information-circle' as const, color: colors.primary, bg: colors.primaryLight }
    : null;

  return (
    <DialogContext.Provider value={value}>
      {children}
      <AppDialogModal dialog={dialog} onClose={closeDialog} />
      {toast && toastToneMeta ? (
        <View
          pointerEvents="box-none"
          style={[styles.toastHost, { bottom: insets.bottom + 74 }]}
        >
          <Animated.View
            style={[
              styles.toastCard,
              {
                opacity: toastOpacity,
                transform: [{ translateY: toastTranslateY }],
              },
            ]}
          >
            <View style={styles.toastInner}>
              <Pressable style={styles.toastBody} onPress={dismissToast}>
                <View style={[styles.toastIconBadge, { backgroundColor: toastToneMeta.bg }]}>
                  <Ionicons name={toastToneMeta.icon} size={16} color={toastToneMeta.color} />
                </View>
                <Text style={styles.toastText} numberOfLines={2}>
                  {toast.message}
                </Text>
              </Pressable>
              {toast.action ? (
                <Pressable
                  onPress={() => {
                    const act = toast.action;
                    dismissToast();
                    act?.onPress();
                  }}
                  hitSlop={8}
                  style={styles.toastActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel={toast.action.label}
                >
                  <Text style={styles.toastActionText}>{toast.action.label}</Text>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        </View>
      ) : null}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  return useContext(DialogContext);
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    toastHost: {
      position: 'absolute',
      left: 16,
      right: 16,
      alignItems: 'center',
      zIndex: 999,
    },
    toastCard: {
      maxWidth: '100%',
      backgroundColor: colors.surface,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.16,
      shadowRadius: 12,
      elevation: 6,
    },
    toastInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    toastBody: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      flexShrink: 1,
    },
    toastIconBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    toastText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    toastActionBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: colors.primaryLight,
    },
    toastActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
  });
