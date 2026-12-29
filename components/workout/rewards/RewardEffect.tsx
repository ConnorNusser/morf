// The theme's particle moment behind the workout-complete screen. Plays once,
// then unmounts. One shared clock drives every particle on the UI thread;
// nothing renders under Reduce Motion.
import { useTheme } from '@/contexts/ThemeContext';
import { RewardEffect as Effect } from '@/lib/ui/theme';
import { radius } from '@/lib/ui/tokens';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const COUNT = 20;
const DURATION_MS: Record<Effect, number> = { embers: 2800, leaves: 3000, rain: 2200, stars: 2600, confetti: 2600 };
/** Share of the clock one particle is alive for; the rest staggers their starts. */
const LIFE: Record<Effect, number> = { embers: 0.65, leaves: 0.7, rain: 0.35, stars: 0.6, confetti: 0.95 };

interface Particle {
  /** Random 0..1 traits: position, speed, sway phase. */
  a: number;
  b: number;
  c: number;
  start: number;
  size: number;
  color: string;
}

function shapeFor(effect: Effect, { size, color }: Particle): ViewStyle {
  const base = { width: size, height: size, backgroundColor: color };
  switch (effect) {
    case 'embers':
      return { ...base, borderRadius: radius.pill };
    case 'leaves':
      return { ...base, width: size * 1.8, borderTopLeftRadius: size, borderBottomRightRadius: size };
    case 'rain':
      return { ...base, width: 1.5, height: size * 4, borderRadius: radius.pill };
    case 'stars':
      return { ...base, width: size * 0.8, height: size * 0.8, borderRadius: 1 };
    case 'confetti':
      return { ...base, height: size * 1.6, borderRadius: 1 };
  }
}

function ParticleView({ effect, particle, clock, width, height }: {
  effect: Effect;
  particle: Particle;
  clock: SharedValue<number>;
  width: number;
  height: number;
}) {
  const { a, b, c, start } = particle;
  const life = LIFE[effect];

  const motion = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (clock.value - start) / life));
    const fade = Math.sin(Math.PI * t); // 0 → 1 → 0
    const sway = Math.sin(t * Math.PI * 3 + c * Math.PI * 2);
    let x = a * width;
    let y = 0;
    let rotate = 0;
    let scale = 1;
    let opacity = fade;

    if (effect === 'embers') {
      x += sway * 14;
      y = height * (1 - t * (0.5 + b * 0.4));
      scale = 1 - t * 0.5;
    } else if (effect === 'leaves') {
      x += sway * 30;
      y = height * (-0.05 + t * (0.6 + b * 0.35));
      rotate = c * 360 + sway * 50;
      opacity = Math.min(1, fade * 2) * 0.8;
    } else if (effect === 'rain') {
      y = height * (-0.1 + t * 1.15);
      opacity = Math.min(1, fade * 3) * (0.3 + b * 0.3);
    } else if (effect === 'stars') {
      y = height * (0.05 + b * 0.8);
      rotate = 45;
      scale = 0.5 + fade * 0.7;
      opacity = fade * (0.6 + 0.4 * Math.sin(t * Math.PI * 6 + c * 6));
    } else {
      // Burst up and out from the headline, then fall.
      const angle = Math.PI * 2 * a;
      const out = 1 - (1 - t) * (1 - t);
      x = width / 2 + Math.cos(angle) * width * (0.25 + b * 0.4) * out;
      y = height * (0.3 + (Math.sin(angle) * 0.15 - 0.15) * out + 0.75 * t * t);
      rotate = c * 360 + t * 540;
      opacity = t <= 0 ? 0 : Math.min(1, (1 - t) * 3);
    }
    return { opacity, transform: [{ translateX: x }, { translateY: y }, { rotate: `${rotate}deg` }, { scale }] };
  });

  return <Animated.View style={[styles.particle, shapeFor(effect, particle), motion]} />;
}

export default function RewardEffect() {
  const { currentTheme } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const clock = useSharedValue(0);
  const effect = currentTheme.reward;
  const { primary, accent, text } = currentTheme.colors;

  const particles = useMemo<Particle[]>(() => {
    const colors = [primary, accent, primary, text];
    return Array.from({ length: COUNT }, (_, i) => ({
      a: Math.random(),
      b: Math.random(),
      c: Math.random(),
      start: Math.random() * (1 - LIFE[effect]),
      size: 5 + Math.random() * 5,
      color: colors[i % colors.length],
    }));
  }, [effect, primary, accent, text]);

  useEffect(() => {
    if (reduced) return;
    clock.value = withTiming(1, { duration: DURATION_MS[effect], easing: Easing.linear }, finished => {
      if (finished) runOnJS(setDone)(true);
    });
  }, [reduced, effect, clock]);

  if (reduced || done) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {particles.map((p, i) => (
        <ParticleView key={i} effect={effect} particle={p} clock={clock} width={width} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ particle: { position: 'absolute', top: 0, left: 0 } });
