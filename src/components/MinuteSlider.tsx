import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { ThemeColors } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { triggerSubtleFeedback } from '../utils/haptics';
import { formatDurationMinutes } from '../utils/timeFormat';

interface MinuteSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  ticks?: number[];
  formatTick?: (tickValue: number) => string;
  onChange: (nextValue: number) => void;
}

const THUMB_SIZE = 22;

export function MinuteSlider({
  value,
  min,
  max,
  step = 5,
  ticks,
  formatTick = formatDurationMinutes,
  onChange,
}: MinuteSliderProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [trackWidth, setTrackWidth] = useState(0);

  const trackWidthRef = useRef(0);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const snapFromX = useCallback(
    (xPos: number) => {
      const width = trackWidthRef.current;
      if (width <= 0) return;
      const ratio = Math.max(0, Math.min(1, xPos / width));
      const raw = min + ratio * (max - min);
      const snapped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
      if (snapped !== valueRef.current) {
        valueRef.current = snapped;
        triggerSubtleFeedback(6);
        onChangeRef.current(snapped);
      }
    },
    [min, max, step],
  );

  const panGesture = usePanGesture({
    disableReanimated: true,
    runOnJS: true,
    activeOffsetX: [-2, 2],
    failOffsetY: [-14, 14],
    onActivate: (event) => {
      snapFromX(event.x);
    },
    onUpdate: (event) => {
      snapFromX(event.x);
    },
  });

  const tapGesture = useTapGesture({
    disableReanimated: true,
    runOnJS: true,
    maxDistance: 12,
    onActivate: (event) => {
      snapFromX(event.x);
    },
  });

  const composedGesture = useCompetingGestures(panGesture, tapGesture);

  const span = Math.max(1, max - min);
  const clampedRatio = Math.max(0, Math.min(1, (value - min) / span));
  const thumbOffset = Math.max(
    0,
    Math.min(Math.max(0, trackWidth - THUMB_SIZE), clampedRatio * Math.max(0, trackWidth - THUMB_SIZE)),
  );

  const resolvedTicks = useMemo(() => {
    if (ticks && ticks.length > 0) return ticks;
    const mid = Math.round(((min + max) / 2) / step) * step;
    return [min, mid, max];
  }, [ticks, min, max, step]);

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <View
          style={styles.touchArea}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - trackWidthRef.current) > 0.5) {
              trackWidthRef.current = w;
              setTrackWidth(w);
            }
          }}
        >
          <View style={styles.track}>
            <View
              style={[
                styles.trackFill,
                { width: `${Math.round(clampedRatio * 1000) / 10}%` },
              ]}
            />
          </View>

          {trackWidth > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.thumb,
                { transform: [{ translateX: thumbOffset }] },
              ]}
            >
              <View style={styles.thumbInner} />
            </View>
          ) : null}
        </View>
      </GestureDetector>

      <View style={styles.ticksRow}>
        {resolvedTicks.map((tickMin) => {
          const active = value === tickMin;
          return (
            <Pressable
              key={tickMin}
              hitSlop={6}
              onPress={() => {
                triggerSubtleFeedback(8);
                onChange(tickMin);
              }}
            >
              <Text style={[styles.tickText, active && styles.tickTextActive]}>
                {formatTick(tickMin)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: 4,
    },
    touchArea: {
      height: 36,
      justifyContent: 'center',
      position: 'relative',
    },
    track: {
      height: 8,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    trackFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    thumb: {
      position: 'absolute',
      left: 0,
      width: THUMB_SIZE,
      height: THUMB_SIZE,
      borderRadius: THUMB_SIZE / 2,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.surface,
    },
    thumbInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#FFFFFF',
    },
    ticksRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    tickText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      fontVariant: ['tabular-nums'],
    },
    tickTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
  });
