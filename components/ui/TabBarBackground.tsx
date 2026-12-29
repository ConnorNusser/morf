import { useTheme } from '@/contexts/ThemeContext';
import { StyleSheet, View } from 'react-native';

// Web/Android: no blur, so the bar is opaque.
export default function TabBarBackground() {
  const { currentTheme } = useTheme();
  return <View style={[styles.fill, { backgroundColor: currentTheme.colors.background }]} pointerEvents="none" />;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
