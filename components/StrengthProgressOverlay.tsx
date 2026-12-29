// Earned moment after a workout that raised overall strength: the rank letter
// climbs with the percentile, then settles on "from → to".
import { Text } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import useCountUp from '@/hooks/useCountUp';
import { getStrengthTier } from '@/lib/data/strengthStandards';
import { prettyTier } from '@/lib/gamification/strengthDisplay';
import { PendingStrengthProgress } from '@/lib/storage/storage';
import { STATUS_FONT } from '@/lib/ui/status';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import { getPercentileSuffix } from '@/lib/utils/utils';
import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface StrengthProgressOverlayProps {
  progress: PendingStrengthProgress;
  visible: boolean;
  onDismiss: () => void;
}

export default function StrengthProgressOverlay({ progress, visible, onDismiss }: StrengthProgressOverlayProps) {
  const insets = useSafeAreaInsets();
  const { currentTheme } = useTheme();
  const reduced = useReducedMotion();
  const { previousPercentile: from, newPercentile: to } = progress;

  // Bigger gains take longer to count (2 to 8 seconds).
  const duration = Math.max(2000, Math.min(8000, (to - from) * 400));
  const shown = useCountUp(to, { from, duration });
  const tier = getStrengthTier(shown);
  const color = tierFoil(shown).light;
  const rankedUp = tier !== getStrengthTier(from);

  // The letter pops each time the rank changes.
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!rankedUp || reduced) return;
    scale.value = 1.25;
    scale.value = withTiming(1, { duration: 500 });
  }, [tier, rankedUp, reduced, scale]);
  const letterStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onDismiss}>
      <Pressable style={styles.fill} onPress={onDismiss} accessibilityHint="Closes this screen">
        <Animated.View
          entering={FadeIn.duration(300)}
          style={[styles.fill, styles.center, { backgroundColor: currentTheme.colors.background }]}
        >
          <Text variant="title" weight="semiBold" tone="secondary">
            {rankedUp ? 'New strength rank' : 'Getting stronger'}
          </Text>
          <Animated.View style={[styles.glow, { shadowColor: color }, letterStyle]}>
            <Text style={[styles.letter, { color }]} numberOfLines={1} adjustsFontSizeToFit>
              {prettyTier(tier)}
            </Text>
          </Animated.View>
          <Text variant="heading" weight="semiBold" tone="primary" style={styles.tabular}>
            {shown === to && from !== to ? `${from} → ` : ''}
            {shown}{getPercentileSuffix(shown)} percentile
          </Text>
          <View style={[styles.hint, { bottom: insets.bottom + space.xl }]}>
            <Text variant="meta" tone="muted">Tap anywhere to continue</Text>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.section, gap: space.lg },
  glow: { shadowOpacity: 0.45, shadowRadius: 16, shadowOffset: { width: 0, height: 0 } },
  // Display glyph: beyond the type scale on purpose.
  letter: { fontFamily: STATUS_FONT.black, fontSize: 132, lineHeight: 152 },
  tabular: { fontVariant: ['tabular-nums'] },
  hint: { position: 'absolute' },
});
