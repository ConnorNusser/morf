import ThemeLight from '@/components/ui/ThemeLight';
import { useTheme } from '@/contexts/ThemeContext';
import React, { ReactNode } from 'react';
import { StyleProp, StyleSheet, useWindowDimensions, View, ViewStyle } from 'react-native';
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
  const { width, height } = useWindowDimensions();

  return (
    <View style={[styles.root, { backgroundColor: currentTheme.colors.background }, style]}>
      {gradientEnabled ? <ThemeLight theme={currentTheme} width={width} height={height} /> : null}
      {children}
      {insets.top > 0 ? (
        <ThemeLight theme={currentTheme} width={width} height={height} lit={gradientEnabled} fade={insets.top} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
