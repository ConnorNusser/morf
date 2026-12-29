import { useTheme } from '@/contexts/ThemeContext';
import { BACKDROP_LIGHT } from '@/lib/ui/theme';
import { LinearGradient } from 'expo-linear-gradient';
import React, { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ScreenBackgroundProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

// Screen-root wrapper: the theme background, its light, and a scrim that keeps
// scrolled content from colliding with the clock and Dynamic Island.
export default function ScreenBackground({ children, style }: ScreenBackgroundProps) {
  const { currentTheme, gradientEnabled } = useTheme();
  const insets = useSafeAreaInsets();
  const { background, primary } = currentTheme.colors;
  const { backdrop } = currentTheme;

  return (
    <View style={[styles.root, { backgroundColor: background }, style]}>
      {gradientEnabled
        ? BACKDROP_LIGHT[backdrop].map((light, i) => (
            <LinearGradient key={i} pointerEvents="none" colors={[primary + '24', primary + '00']} {...light} style={StyleSheet.absoluteFill} />
          ))
        : null}
      {children}
      <LinearGradient
        pointerEvents="none"
        colors={[background, background + 'E6', background + '00']}
        locations={[0, 0.75, 1]}
        style={[styles.scrim, { height: insets.top }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
});
