// Post-workout reward sequence (docs/workout-reward-spec.md §4), isekai style:
// the session's wins arrive as "SYSTEM" notices in the status-window language.
//   0.0s  hero notice scales in with its haptic signature
//   1.4s  up to two secondary notices slide in, each with a light tick
//   2.0s  the variable bonus, if one rolled
//   2.5s  [NEXT QUEST]: the nearest goal (what brings people back)
// Tap anywhere to skip to the settled state. Reduce Motion keeps haptics only.
import { Text } from "@/components/Themed";
import StatusPanel, { StatusFontContext } from "@/components/ui/StatusPanel";
import StatusTag from "@/components/ui/StatusTag";
import { useTheme } from "@/contexts/ThemeContext";
import { BONUS_LABEL, BonusKind, Win } from "@/lib/gamification/sessionWins";
import { playBonusHaptic, playTickHaptic, playWinHaptic } from "@/lib/ui/rewardHaptics";
import { statusAccent, statusFrame, statusTrack } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  SlideInLeft,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

interface Props {
  wins: Win[];
  bonus?: BonusKind | null;
  nextGoal?: string | null;
}

// Stage → ms after mount.
const STAGE_AT = [0, 1400, 2000, 2500];

export default function SystemSequence({ wins, bonus, nextGoal }: Props) {
  const { currentTheme } = useTheme();
  const accent = statusAccent(currentTheme);
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const hero = wins[0];
  const secondary = wins.slice(1, 3);

  // Hero impact: 0.6 → 1.08 → 1.
  const scale = useSharedValue(reduced ? 1 : 0.6);
  const heroStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    if (!hero) return;
    playWinHaptic(hero.kind);
    if (!reduced) {
      scale.value = withSequence(withTiming(1.08, { duration: 220 }), withSpring(1, { damping: 10, stiffness: 180 }));
    }
    timers.current = STAGE_AT.slice(1).map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount
  }, []);

  // Haptic ticks as later stages land.
  useEffect(() => {
    if (stage === 1 && secondary.length) secondary.forEach((_, i) => setTimeout(playTickHaptic, i * 150));
    if (stage === 2 && bonus) playBonusHaptic();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on stage only
  }, [stage]);

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setStage(STAGE_AT.length - 1);
  };

  if (!hero) return null;

  return (
    <Pressable onPress={skip} accessibilityHint="Skips the reward animation">
      <Animated.View style={heroStyle}>
        <StatusPanel title="System" style={styles.hero}>
          <StatusTag tag={hero.tag} />
          <Text variant="heading" weight="bold" tone="primary" style={styles.heroTitle}>
            {hero.title}
          </Text>
          {hero.detail ? (
            <Text variant="meta" tone="secondary">
              {hero.detail}
            </Text>
          ) : null}
        </StatusPanel>
      </Animated.View>

      {stage >= 1 &&
        secondary.map((w, i) => (
          <Animated.View
            key={`${w.kind}-${i}`}
            entering={reduced ? undefined : SlideInLeft.delay(i * 150).springify().damping(16)}
            style={[styles.row, statusFrame(accent, "soft")]}
          >
            <StatusFontContext.Provider value={true}>
              <View style={styles.rowText}>
                <Text variant="meta" weight="bold" style={{ color: accent, letterSpacing: statusTrack / 3 }}>
                  [{w.tag.toUpperCase()}]
                </Text>
                <Text variant="body" weight="bold" tone="primary" numberOfLines={2}>
                  {w.title}
                </Text>
              </View>
              {w.detail ? (
                <Text variant="meta" tone="secondary" style={styles.rowDetail} numberOfLines={2}>
                  {w.detail}
                </Text>
              ) : null}
            </StatusFontContext.Provider>
          </Animated.View>
        ))}

      {stage >= 2 && bonus ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(300)}>
          <StatusPanel title="Bonus" style={styles.bonus}>
            <StatusTag tag="Loot">{BONUS_LABEL[bonus].detail}</StatusTag>
            <Text variant="title" weight="bold" style={{ color: accent }}>
              {BONUS_LABEL[bonus].title}
            </Text>
          </StatusPanel>
        </Animated.View>
      ) : null}

      {stage >= 3 && nextGoal ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(300)} style={styles.next}>
          <StatusTag tag="Next quest">{nextGoal}</StatusTag>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.xs },
  heroTitle: { marginTop: space.xs },
  row: {
    marginTop: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    gap: space.xs,
  },
  rowText: { gap: 2 },
  rowDetail: {},
  bonus: { gap: space.xs },
  next: { marginTop: space.md, marginBottom: space.sm },
});
