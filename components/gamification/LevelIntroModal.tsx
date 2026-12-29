import Button from '@/components/Button';
import LevelRing from '@/components/gamification/LevelRing';
import { Text } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { LevelProgress } from '@/lib/gamification/levelCurve';
import { formatXp } from '@/lib/gamification/levelDisplay';
import { radius, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useEffect } from 'react';
import { Modal, StyleSheet, TouchableWithoutFeedback, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

interface Props {
  level: LevelProgress | null;
  visible: boolean;
  onDismiss: () => void;
  /** Secondary action: dismiss and open Career. */
  onViewCareer?: () => void;
}

// One-time intro for existing users after the leveling update: their history
// already earned XP retroactively, so they get a single "You're level N" card
// instead of a chain of level-ups.
export default function LevelIntroModal({ level, visible, onDismiss, onViewCareer }: Props) {
  const { currentTheme } = useTheme();
  const show = visible && level !== null;

  useEffect(() => {
    if (show) playHapticFeedback('success', false);
  }, [show]);

  if (!show || !level) return null;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onDismiss}>
      <TouchableWithoutFeedback onPress={onDismiss}>
        <Animated.View entering={FadeIn.duration(300)} style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.card, { backgroundColor: currentTheme.colors.surface }]}>
              <LevelRing level={level.level} progress={level.progress} size={96} />
              <Text variant="heading" weight="bold" tone="primary" style={styles.center}>
                You&apos;re level {level.level}
              </Text>
              <Text variant="body" tone="secondary" style={styles.center}>
                Workouts now earn XP, and everything you&apos;ve logged counts: {formatXp(level.totalXp)} XP so far.
              </Text>
              <View style={styles.actions}>
                <Button title="Got it" onPress={onDismiss} />
                {onViewCareer && (
                  <Button
                    title="View career"
                    variant="secondary"
                    onPress={() => {
                      onDismiss();
                      onViewCareer();
                    }}
                  />
                )}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Animated.View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.section,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    padding: space.section,
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.card,
  },
  center: { textAlign: 'center' },
  actions: { width: '100%', gap: space.sm, marginTop: space.sm },
});
