// Progress bar that sweeps from where the session started to where it ended,
// wrapping through the end when a level was crossed.
import { useInk } from '@/components/Themed';
import { playLevelWrapHaptic } from '@/lib/ui/rewardHaptics';
import { radius } from '@/lib/ui/tokens';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  /** 0..1 */
  from: number;
  to: number;
  wraps?: boolean;
  color: string;
}

export default function SweepBar({ from, to, wraps = false, color }: Props) {
  const ink = useInk();
  const reduced = useReducedMotion();
  const fill = useSharedValue(from);

  useEffect(() => {
    if (reduced) {
      fill.value = to;
      return;
    }
    const easing = Easing.out(Easing.cubic);
    fill.value = withDelay(
      600,
      wraps
        ? withSequence(
            withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) }, finished => {
              if (finished) runOnJS(playLevelWrapHaptic)();
            }),
            withTiming(0, { duration: 0 }),
            withTiming(to, { duration: 650, easing }),
          )
        : withTiming(to, { duration: 1100, easing }),
    );
  }, [reduced, to, wraps, fill]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, fill.value)) * 100}%` }));
  return (
    <View style={[styles.track, { backgroundColor: ink.ghost }]}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
