import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ComponentProps,
  ComponentRef,
  createContext,
  forwardRef,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Dimensions,
  DimensionValue,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  NativeGesture,
  ScrollView as RNGHScrollView,
  usePanGesture,
} from 'react-native-gesture-handler';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { useModalKeyboard } from '../hooks/useModalKeyboard';

interface BottomSheetPullContextValue {
  visible: boolean;
  onPullStart: () => void;
  onPullMove: (dy: number, source?: 'header' | 'body') => void;
  onPullEnd: (
    dy: number,
    vyPerMs: number,
    canceled?: boolean,
    source?: 'header' | 'body',
  ) => void;
}

const BottomSheetPullContext = createContext<BottomSheetPullContextValue | null>(null);

interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  onRequestClose?: () => void;
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  iconBackgroundColor?: string;
  onBack?: () => void;
  backAccessibilityLabel?: string;
  closeAccessibilityLabel?: string;
  headerRight?: ReactNode;
  footer?: ReactNode;
  overlays?: ReactNode;
  maxHeight?: DimensionValue;
  sheetBottomPadding?: number;
  children: ReactNode;
}

/**
 * Shared edge-to-edge bottom-sheet modal shell with drag pill, header, keyboard avoidance,
 * backdrop dismissal, and optional sticky footer.
 */
export function BottomSheetModal({
  visible,
  onClose,
  onRequestClose,
  title,
  subtitle,
  icon,
  iconColor,
  iconBackgroundColor,
  onBack,
  backAccessibilityLabel = 'Kembali',
  closeAccessibilityLabel = 'Tutup',
  headerRight,
  footer,
  overlays,
  maxHeight = '90%',
  sheetBottomPadding,
  children,
}: BottomSheetModalProps) {
  const { colors } = useTheme();
  const { keyboardVisible, bottomPadding } = useModalKeyboard(16);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const translateY = useRef(new Animated.Value(0)).current;
  const sheetHeightRef = useRef(Dimensions.get('window').height * 0.85);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (visible) {
      translateY.setValue(0);
    }
  }, [visible, translateY]);

  const handleDragStart = useCallback(() => {
    translateY.stopAnimation();
    Keyboard.dismiss();
  }, [translateY]);

  const handleDragMove = useCallback(
    (dy: number, source: 'header' | 'body' = 'header') => {
      if (source === 'body') {
        const adjustedDy = Math.max(0, dy - 24) * 0.88;
        translateY.setValue(adjustedDy);
        return;
      }
      const nextY = dy >= 0 ? dy : Math.max(-14, dy * 0.18);
      translateY.setValue(nextY);
    },
    [translateY],
  );

  const handleDragReset = useCallback(() => {
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      tension: 110,
      friction: 14,
    }).start();
  }, [translateY]);

  const handleDragEnd = useCallback(
    (
      dy: number,
      vyPerMs: number,
      canceled = false,
      source: 'header' | 'body' = 'header',
    ) => {
      if (canceled) {
        handleDragReset();
        return;
      }
      const effectiveDy = source === 'body' ? Math.max(0, dy - 24) : dy;
      const dismissDistance =
        source === 'body'
          ? Math.max(130, Math.min(200, sheetHeightRef.current * 0.34))
          : Math.min(120, sheetHeightRef.current * 0.28);
      const flickDismiss =
        source === 'body'
          ? effectiveDy > 70 && vyPerMs > 0.95
          : dy > 30 && vyPerMs > 0.55;

      if (effectiveDy > dismissDistance || flickDismiss) {
        Keyboard.dismiss();
        Animated.timing(translateY, {
          toValue: sheetHeightRef.current + 32,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => {
          onCloseRef.current();
        });
        return;
      }
      handleDragReset();
    },
    [translateY, handleDragReset],
  );

  const pullContextValue = useMemo<BottomSheetPullContextValue>(
    () => ({
      visible,
      onPullStart: handleDragStart,
      onPullMove: handleDragMove,
      onPullEnd: handleDragEnd,
    }),
    [visible, handleDragStart, handleDragMove, handleDragEnd],
  );

  const sheetDragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.1,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: handleDragStart,
        onPanResponderMove: (_, gesture) => handleDragMove(gesture.dy),
        onPanResponderRelease: (_, gesture) => handleDragEnd(gesture.dy, gesture.vy),
        onPanResponderTerminate: handleDragReset,
      }),
    [handleDragStart, handleDragMove, handleDragEnd, handleDragReset],
  );

  const backdropOpacity = useMemo(
    () =>
      translateY.interpolate({
        inputRange: [0, 360],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    [translateY],
  );

  const handleScaleX = useMemo(
    () =>
      translateY.interpolate({
        inputRange: [0, 80],
        outputRange: [1, 1.18],
        extrapolate: 'clamp',
      }),
    [translateY],
  );

  const resolvedSheetPaddingBottom =
    sheetBottomPadding !== undefined ? sheetBottomPadding : footer ? 0 : bottomPadding;

  const content = (
    <>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.backdropFill, { opacity: backdropOpacity }]}
        />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => (keyboardVisible ? Keyboard.dismiss() : onClose())}
        />

        <Animated.View
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0) sheetHeightRef.current = h;
          }}
          style={[
            styles.sheet,
            {
              maxHeight,
              paddingBottom: resolvedSheetPaddingBottom,
              transform: [{ translateY }],
            },
          ]}
        >
          <View {...sheetDragResponder.panHandlers}>
            <View style={styles.handleWrap}>
              <Animated.View
                style={[styles.handlePill, { transform: [{ scaleX: handleScaleX }] }]}
              />
            </View>

            <View style={styles.header}>
              <View style={styles.headerLeft}>
                {onBack ? (
                  <Pressable
                    style={styles.backBtn}
                    onPress={onBack}
                    hitSlop={8}
                    accessibilityLabel={backAccessibilityLabel}
                  >
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                  </Pressable>
                ) : icon ? (
                  <View
                    style={[
                      styles.headerBadge,
                      iconBackgroundColor ? { backgroundColor: iconBackgroundColor } : undefined,
                    ]}
                  >
                    <Ionicons name={icon} size={20} color={iconColor ?? colors.primary} />
                  </View>
                ) : null}

                <View style={styles.headerTextWrap}>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text style={styles.headerSubtitle} numberOfLines={1}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.headerRight}>
                {headerRight}
                <Pressable
                  style={styles.closeBtn}
                  onPress={onClose}
                  hitSlop={8}
                  accessibilityLabel={closeAccessibilityLabel}
                >
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </Pressable>
              </View>
            </View>
          </View>

          {children}

          {footer ? (
            <View style={[styles.footer, { paddingBottom: bottomPadding }]}>{footer}</View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>

      {overlays}
    </>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose ?? onClose}
    >
      <BottomSheetPullContext.Provider value={pullContextValue}>
        <GestureHandlerRootView style={styles.modalRoot}>{content}</GestureHandlerRootView>
      </BottomSheetPullContext.Provider>
    </Modal>
  );
}

type BottomSheetScrollViewProps = ComponentProps<typeof RNGHScrollView> & {
  onScrollGestureChange?: (gesture: NativeGesture) => void;
};

export const BottomSheetScrollView = forwardRef<
  ComponentRef<typeof RNGHScrollView>,
  BottomSheetScrollViewProps
>(function BottomSheetScrollView(
  {
    onScroll,
    onScrollGestureChange,
    onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER,
    scrollEnabled,
    scrollEventThrottle = 16,
    overScrollMode = 'never',
    ...rest
  },
  ref,
) {
  const pullCtx = useContext(BottomSheetPullContext);
  const pullCtxRef = useRef(pullCtx);
  pullCtxRef.current = pullCtx;

  const isAtTopRef = useRef(true);
  const [isAtTop, setIsAtTop] = useState(true);
  const [scrollGesture, setScrollGesture] = useState<NativeGesture | undefined>(undefined);
  const activatedRef = useRef(false);
  const lastDyRef = useRef(0);
  const lastVyRef = useRef(0);

  useEffect(() => {
    if (pullCtx?.visible) {
      isAtTopRef.current = true;
      setIsAtTop(true);
    }
  }, [pullCtx?.visible]);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextAtTop = event.nativeEvent.contentOffset.y <= 1;
      if (nextAtTop !== isAtTopRef.current) {
        isAtTopRef.current = nextAtTop;
        setIsAtTop(nextAtTop);
      }
      onScroll?.(event);
    },
    [onScroll],
  );

  const handleGestureUpdate = useCallback(
    (gesture: NativeGesture) => {
      setScrollGesture((prev) => (prev?.handlerTag === gesture.handlerTag ? prev : gesture));
      onScrollGestureChange?.(gesture);
      onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER?.(gesture);
    },
    [onScrollGestureChange, onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER],
  );

  const pullPanGesture = usePanGesture({
    disableReanimated: true,
    runOnJS: true,
    enabled: Boolean(pullCtx) && isAtTop && scrollEnabled !== false,
    activeOffsetY: [-10000, 26],
    failOffsetY: [-5, 10000],
    failOffsetX: [-14, 14],
    block: scrollGesture,
    onActivate: () => {
      activatedRef.current = true;
      lastDyRef.current = 0;
      lastVyRef.current = 0;
      pullCtxRef.current?.onPullStart();
    },
    onUpdate: (event) => {
      if (!activatedRef.current) return;
      lastDyRef.current = event.translationY;
      lastVyRef.current = event.velocityY;
      pullCtxRef.current?.onPullMove(event.translationY, 'body');
    },
    onFinalize: (event) => {
      if (!activatedRef.current) return;
      activatedRef.current = false;
      pullCtxRef.current?.onPullEnd(
        lastDyRef.current,
        lastVyRef.current / 1000,
        event.canceled,
        'body',
      );
    },
  });

  return (
    <GestureDetector gesture={pullPanGesture}>
      <RNGHScrollView
        ref={ref}
        {...rest}
        scrollEnabled={scrollEnabled}
        scrollEventThrottle={scrollEventThrottle}
        overScrollMode={overScrollMode}
        onScroll={handleScroll}
        onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER={handleGestureUpdate}
      />
    </GestureDetector>
  );
});

interface BottomSheetSaveButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
}

export function BottomSheetSaveButton({
  label,
  onPress,
  icon = 'checkmark-circle-outline',
  disabled = false,
}: BottomSheetSaveButtonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <Pressable
      style={({ pressed }) => [
        styles.saveBtn,
        disabled && styles.saveBtnDisabled,
        pressed && !disabled && styles.saveBtnPressed,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={20} color="#FFFFFF" />
      <Text style={styles.saveBtnText}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    modalRoot: {
      flex: 1,
    },
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdropFill: {
      backgroundColor: colors.backdrop,
    },
    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    handleWrap: {
      alignItems: 'center',
      paddingTop: 12,
      paddingBottom: 8,
    },
    handlePill: {
      width: 42,
      height: 4.5,
      borderRadius: 999,
      backgroundColor: colors.textMuted,
      opacity: 0.35,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 4,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    headerLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTextWrap: {
      flex: 1,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
    },
    headerSubtitle: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: colors.surfaceElevated,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    saveBtn: {
      backgroundColor: colors.primary,
      borderRadius: 13,
      paddingVertical: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    saveBtnDisabled: {
      opacity: 0.45,
    },
    saveBtnPressed: {
      opacity: 0.85,
    },
    saveBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '700',
    },
  });
