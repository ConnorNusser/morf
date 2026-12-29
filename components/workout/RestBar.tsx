// Rest timer row under the workout header: time left, ±30s and Skip, with a bar
// that drains along the bottom. It appears on its own while a rest is running;
// tapping it opens the full-screen timer.
import { Text } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { cardSurface, statusAccent, surface } from '@/lib/ui/status';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, TouchableOpacity, View } from 'react-native';

interface RestBarProps {
  remaining: number; // seconds left
  duration: number; // full rest length (grows with +30s)
  formatted: string; // "1:42"
  onPress: () => void;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
}

export default function RestBar({ remaining, duration, formatted, onPress, onAdjust, onSkip }: RestBarProps) {
  const { currentTheme } = useTheme();

  // Glides linearly between 1s ticks so the drain reads continuous.
  const fraction = duration > 0 ? Math.max(0, Math.min(1, remaining / duration)) : 0;
  const fill = useRef(new Animated.Value(fraction)).current;
  useEffect(() => {
    Animated.timing(fill, {
      toValue: fraction,
      duration: 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    }).start();
  }, [fraction, fill]);
  const width = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  const buttons = [
    { text: '−30', label: 'Shorten rest by 30 seconds', onPress: () => { playHapticFeedback('light', false); onAdjust(-30); } },
    { text: '+30', label: 'Extend rest by 30 seconds', onPress: () => { playHapticFeedback('light', false); onAdjust(30); } },
    { text: 'Skip', label: 'Skip rest', onPress: onSkip },
  ];

  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} accessibilityLabel={`Rest, ${formatted} left`} style={[styles.bar, cardSurface]}>
      <View style={styles.content}>
        <View style={styles.readout}>
          <Text variant="meta" tone="secondary">Rest</Text>
          <Text variant="heading" tone="primary" weight="bold" style={styles.time}>{formatted}</Text>
        </View>
        {buttons.map(b => (
          <TouchableOpacity
            key={b.text}
            style={styles.button}
            onPress={b.onPress}
            accessibilityRole="button"
            accessibilityLabel={b.label}
          >
            <Text variant="body" tone="primary" weight="semiBold">{b.text}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Animated.View style={[styles.fill, { width, backgroundColor: statusAccent(currentTheme) }]} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: screenGutter, marginBottom: space.md, overflow: 'hidden' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingLeft: space.lg, paddingRight: space.sm },
  readout: { flex: 1 },
  time: { fontVariant: ['tabular-nums'] },
  button: {
    minWidth: 52,
    height: 44,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: surface.raised,
  },
  fill: { height: 3 },
});
