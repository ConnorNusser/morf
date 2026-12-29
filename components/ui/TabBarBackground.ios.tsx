import { useTheme } from '@/contexts/ThemeContext';
import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';

export default function BlurTabBarBackground() {
  const { currentTheme } = useTheme();
  return (
    <BlurView tint="dark" intensity={60} style={styles.fill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, styles.wash, { backgroundColor: currentTheme.colors.background }]} />
    </BlurView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wash: { opacity: 0.85 },
});
