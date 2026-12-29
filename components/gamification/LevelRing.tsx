import { Text, TextVariant, useInk } from '@/components/Themed';
import { track } from '@/lib/ui/tokens';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Level number sized to the ring, snapped to the type scale (floor 14).
function numberVariant(size: number): TextVariant {
  if (size >= 120) return 'header';
  if (size >= 88) return 'screenTitle';
  if (size >= 64) return 'statHero';
  if (size >= 48) return 'title';
  return 'meta';
}

interface LevelRingProps {
  level: number;
  progress: number; // 0..1 through the current level
  size?: number;
  stroke?: number;
  /** Ring stroke. Defaults to neutral ink: level never takes a hue. */
  color?: string;
}

// Account level number inside an XP-progress ring. The arc sweeps from empty to
// its value once data lands, honoring Reduce Motion.
export default function LevelRing({ level, progress, size = 44, stroke, color }: LevelRingProps) {
  const ink = useInk();
  const sw = stroke ?? Math.max(3, Math.round(size / 14));
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const center = size / 2;
  const clamped = Math.max(0, Math.min(1, progress));

  const reduced = useReducedMotion();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = reduced
      ? clamped
      : withDelay(120, withTiming(clamped, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [clamped, reduced, fill]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: c * (1 - fill.value),
  }));

  return (
    <View
      style={[styles.center, { width: size, height: size }]}
      accessibilityRole="image"
      accessibilityLabel={`Level ${level}, ${Math.round(clamped * 100)}% to next level`}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={center} cy={center} r={r} stroke={ink.ghost} strokeWidth={sw} fill="none" />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={r}
          stroke={color ?? ink.secondary}
          strokeWidth={sw}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <Text variant={numberVariant(size)} weight="bold" tone="primary" style={styles.number}>
        {level}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  number: { letterSpacing: track.display, fontVariant: ['tabular-nums'] },
});
