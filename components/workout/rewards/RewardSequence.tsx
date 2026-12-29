// Post-workout reward sequence (docs/workout-reward-spec.md §4):
//   0.0s  the biggest win lands in the glowing panel, with its haptic
//   1.4s  the other wins slide in
//   2.0s  the bonus, if one rolled
//   2.5s  the next goal
// Later stages hold their space from the start so nothing below jumps. Tap to
// skip to the settled state. Reduce Motion keeps the haptics and drops motion.
import AnimatedCount from '@/components/AnimatedCount';
import Card from '@/components/Card';
import AchievementBadge from '@/components/gamification/AchievementBadge';
import { Text } from '@/components/Themed';
import StatusPanel from '@/components/ui/StatusPanel';
import { useTheme } from '@/contexts/ThemeContext';
import { ACHIEVEMENT_EMBLEMS } from '@/lib/gamification/achievementEmblems';
import { BonusKind } from '@/lib/gamification/sessionWins';
import { playBonusHaptic, playTickHaptic, playWinHaptic } from '@/lib/ui/rewardHaptics';
import { STATUS_FONT, STATUS_FONT_SCALE } from '@/lib/ui/status';
import { space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { BONUS_COPY, RewardItem } from './rewardItems';

interface Props {
  hero: RewardItem;
  secondary: RewardItem[];
  bonus?: BonusKind | null;
  nextGoal?: string | null;
}

// Stage → ms after mount.
const STAGE_AT = [0, 1400, 2000, 2500];
const LAST_STAGE = STAGE_AT.length - 1;

/** Fades and slides its children in once `shown`; takes up space before that. */
function Reveal({ shown, delay = 0, children }: { shown: boolean; delay?: number; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const p = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    if (shown) p.value = reduced ? 1 : withDelay(delay, withTiming(1, { duration: 300 }));
  }, [shown, reduced, delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateX: (p.value - 1) * 24 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function HeroValue({ hero }: { hero: RewardItem }) {
  const { currentTheme } = useTheme();
  if (hero.count) {
    return (
      <AnimatedCount
        value={hero.count.to}
        prefix={hero.count.prefix}
        suffix={hero.count.suffix}
        duration={900}
        numberOfLines={1}
        style={[styles.count, { color: currentTheme.colors.text }]}
      />
    );
  }
  // Names and rep PRs run long; ranks and levels are short enough to go big.
  const long = hero.value.length > 12;
  return (
    <Text variant={long ? 'heading' : 'header'} weight="bold" tone="primary" numberOfLines={3} style={styles.center}>
      {hero.value}
    </Text>
  );
}

export default function RewardSequence({ hero, secondary, bonus, nextGoal }: Props) {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Hero impact: 0.6 → 1.08 → 1.
  const scale = useSharedValue(reduced ? 1 : 0.6);
  const heroStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    playWinHaptic(hero.kind);
    if (!reduced) {
      scale.value = withSequence(withTiming(1.08, { duration: 220 }), withSpring(1, { damping: 10, stiffness: 180 }));
    }
    timers.current = STAGE_AT.slice(1).map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount
  }, []);

  // Haptics as later stages land. Skipping jumps past them.
  useEffect(() => {
    if (stage === 1) {
      const ticks = secondary.slice(0, 2).map((_, i) => setTimeout(playTickHaptic, i * 150));
      return () => ticks.forEach(clearTimeout);
    }
    if (stage === 2 && bonus) playBonusHaptic();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on stage only
  }, [stage]);

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setStage(LAST_STAGE);
  };

  return (
    <Pressable onPress={skip} disabled={stage === LAST_STAGE} accessibilityHint="Skips the reward animation" style={styles.stack}>
      <Animated.View style={heroStyle}>
        <StatusPanel glow style={styles.hero}>
          <Text variant="body" weight="semiBold" style={styles.center}>
            {hero.label}
          </Text>
          {hero.achievement ? (
            <AchievementBadge
              icon={hero.achievement.icon}
              emblem={ACHIEVEMENT_EMBLEMS[hero.achievement.id]}
              rarity={hero.achievement.rarity}
              size={84}
            />
          ) : null}
          <HeroValue hero={hero} />
          {hero.detail ? (
            <Text variant="body" tone="secondary" style={styles.center}>
              {hero.detail}
            </Text>
          ) : null}
        </StatusPanel>
      </Animated.View>

      {secondary.length > 0 && (
        <Reveal shown={stage >= 1}>
          <Card style={styles.rows}>
            {secondary.map((item, i) => (
              <Reveal key={`${item.kind}-${i}`} shown={stage >= 1} delay={i * 150}>
                <Text variant="body" weight="semiBold" tone="primary">
                  {item.value}
                </Text>
                <Text variant="meta" tone="secondary">
                  {[item.label, item.detail].filter(Boolean).join(' · ')}
                </Text>
              </Reveal>
            ))}
          </Card>
        </Reveal>
      )}

      {bonus ? (
        <Reveal shown={stage >= 2}>
          <Card title="Bonus">
            <Text variant="body" weight="semiBold" tone="primary">
              {BONUS_COPY[bonus].title}
            </Text>
            <Text variant="meta" tone="secondary">
              {BONUS_COPY[bonus].detail}
            </Text>
          </Card>
        </Reveal>
      ) : null}

      {nextGoal ? (
        <Reveal shown={stage >= LAST_STAGE}>
          <View style={styles.next}>
            <Text variant="body" tone="secondary" style={styles.center}>
              {nextGoal}
            </Text>
          </View>
        </Reveal>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space.sm },
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.section },
  center: { textAlign: 'center' },
  count: {
    fontFamily: STATUS_FONT.bold,
    fontSize: Math.round(type.header * STATUS_FONT_SCALE),
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  rows: { gap: space.md },
  next: { paddingVertical: space.sm },
});
