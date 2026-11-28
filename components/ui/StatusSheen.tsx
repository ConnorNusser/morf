// A light sweep that crosses its parent on a loop: the "rare item" glint.
// Parent must set overflow: "hidden". Faster/more often for higher ranks.
// Off under Reduce Motion.
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

interface Props {
  /** Width of the parent, px (the sweep travels -band → width). */
  width: number;
  /** Sweep duration and rest between sweeps, ms. */
  duration?: number;
  rest?: number;
  color?: string;
  /** First sweep delay, so a list of badges doesn't glint in unison. */
  delay?: number;
}

const BAND = 36;

function StatusSheen({ width, duration = 900, rest = 3200, color = "#FFFFFF", delay = 0 }: Props) {
  const reduced = useReducedMotion();
  const x = useSharedValue(-BAND);

  useEffect(() => {
    if (reduced || width <= 0) return;
    x.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(width + BAND, { duration, easing: Easing.inOut(Easing.quad) }),
          withTiming(width + BAND, { duration: rest }),
          withTiming(-BAND, { duration: 0 }),
        ),
        -1,
      ),
    );
  }, [reduced, width, duration, rest, delay, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { skewX: "-20deg" }] }));
  if (reduced) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.band, style]}>
      <LinearGradient
        colors={[color + "00", color + "59", color + "00"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

export default React.memo(StatusSheen);

const styles = StyleSheet.create({
  band: { position: "absolute", top: -4, bottom: -4, left: 0, width: BAND },
});
