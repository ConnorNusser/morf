import AchievementBadge from '@/components/gamification/AchievementBadge';
import { Text, useInk } from '@/components/Themed';
import { AchievementFact, CareerSnapshot } from '@/contexts/WorkoutLaunchContext';
import { useTheme } from '@/contexts/ThemeContext';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { formatCompact } from '@/lib/gamification/careerStats';
import { formatRelativeTime } from '@/lib/ui/formatters';
import { plural } from '@/lib/ui/plural';
import { statusAccent } from '@/lib/ui/status';
import { space } from '@/lib/ui/tokens';
import { lineHeightFor, type as typeScale } from '@/lib/ui/typography';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { LBS_PER_KG } from '@/types';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

interface Props {
  visible: boolean;
  routineName: string;
  subtitle?: string;
  exercises?: string[];
  career: CareerSnapshot;
  onLaunch: () => void; // fire the navigation (overlay still covering)
  onClose: () => void; // unmount the overlay once the workout is mounted underneath
}

interface Brief {
  tag: string;
  text: string;
  achievement?: AchievementFact;
}

const HOLD_MS = 2800;

// Relatable comparisons for total volume (weights in lb, largest first).
const OBJECTS: { w: number; s: string; p: string }[] = [
  { w: 300000, s: 'blue whale', p: 'blue whales' },
  { w: 40000, s: 'school bus', p: 'school buses' },
  { w: 12000, s: 'elephant', p: 'elephants' },
  { w: 4000, s: 'car', p: 'cars' },
  { w: 45, s: 'barbell plate', p: 'barbell plates' },
];

function volumeComparison(volumeLbs: number): string {
  for (const o of OBJECTS) {
    const n = Math.round(volumeLbs / o.w);
    if (n >= 1) return `${n.toLocaleString()} ${n > 1 ? o.p : o.s}`;
  }
  return 'a solid warm-up';
}

function buildPool(c: CareerSnapshot): Brief[] {
  const facts: Brief[] = [];
  const unit = c.unit || 'lbs';
  if (c.totalVolume && c.totalVolume > 0) {
    const lbs = unit === 'kg' ? c.totalVolume * LBS_PER_KG : c.totalVolume;
    facts.push({ tag: 'Total volume', text: `You’ve moved ${formatCompact(c.totalVolume)} ${unit}, about ${volumeComparison(lbs)}.` });
  }
  if (c.percentile > 0) facts.push({ tag: 'Strength rank', text: `You’re stronger than ${c.percentile}% of lifters.` });
  if (c.currentStreak && c.currentStreak > 0) facts.push({ tag: 'Streak', text: `You’ve trained ${plural(c.currentStreak, 'week')} in a row.` });
  if (c.totalWorkouts && c.totalWorkouts > 0) facts.push({ tag: 'Workouts', text: `${plural(c.totalWorkouts, 'workout')} logged so far.` });
  if (c.totalSets && c.totalSets > 0) facts.push({ tag: 'Sets', text: `${formatCompact(c.totalSets)} ${c.totalSets === 1 ? 'set' : 'sets'} completed.` });
  if (c.daysActive && c.daysActive > 0) facts.push({ tag: 'Days trained', text: `${plural(c.daysActive, 'day')} trained with Morf.` });

  const achievements: Brief[] = (c.achievements || []).map(a => ({
    tag: a.isNew ? 'Just unlocked' : 'Achievement',
    text: a.title,
    achievement: a,
  }));

  // Interleave achievement, fact, achievement, fact … so achievements show often.
  const pool: Brief[] = [];
  const max = Math.max(facts.length, achievements.length);
  for (let i = 0; i < max; i++) {
    if (achievements[i]) pool.push(achievements[i]);
    if (facts[i]) pool.push(facts[i]);
  }
  return pool.length ? pool : [{ tag: 'Ready', text: 'Let’s move some weight.' }];
}

// A calm "session brief": rotates a personal fun fact / recent achievement / cue each launch; tap anywhere to skip in.
export default function WorkoutLaunch({ visible, routineName, subtitle, exercises = [], career, onLaunch, onClose }: Props) {
  const { currentTheme } = useTheme();
  const { colors } = currentTheme;
  const ink = useInk();
  const meta = subtitle || (exercises.length ? plural(exercises.length, 'exercise') : '');

  const pool = buildPool(career);
  const counter = useRef(0);
  const [displayIdx, setDisplayIdx] = useState(0);
  const item = pool[displayIdx % pool.length];

  const root = useSharedValue(0);
  const timebar = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(false);

  const finish = React.useCallback(() => {
    if (done.current) return;
    done.current = true;
    timers.current.forEach(clearTimeout);
    onLaunch();
    root.value = withTiming(0, { duration: 240 });
    setTimeout(onClose, 260);
  }, [onLaunch, onClose, root]);

  useEffect(() => {
    if (!visible) return;
    done.current = false;
    setDisplayIdx(counter.current % pool.length);
    counter.current += 1;
    playHapticFeedback('medium', false);
    root.value = 0;
    timebar.value = 0;
    root.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
    timebar.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear });

    timers.current = [setTimeout(finish, HOLD_MS)];
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: root.value }));
  const timebarStyle = useAnimatedStyle(() => ({ width: `${timebar.value * 100}%` }));

  return (
    <Modal visible={visible} transparent={false} animationType="none" statusBarTranslucent>
      <Animated.View style={[styles.fill, { backgroundColor: colors.background }, rootStyle]}>
        <Pressable style={styles.fill} onPress={finish}>
          <View style={styles.center}>
            <Text variant="title" tone="primary" weight="bold" numberOfLines={1}>{routineName}</Text>
            {!!meta && <Text variant="body" tone="secondary">{meta}</Text>}

            <View style={styles.brief}>
              {item.achievement && (
                <Animated.View
                  key={`${item.tag}-badge`}
                  entering={FadeIn.delay(180).duration(360)}
                  style={styles.badge}
                >
                  <AchievementBadge
                    icon={item.achievement.icon}
                    emblem={emblemFor(item.achievement.id)}
                    rarity={item.achievement.rarity}
                    size={72}
                    isNew={item.achievement.isNew}
                  />
                </Animated.View>
              )}
              <Animated.View key={item.tag} entering={FadeInDown.delay(220).duration(340)} style={styles.fact}>
                <Text variant="meta" weight="semiBold" tone="secondary">{item.tag}</Text>
                <Text variant="screenTitle" weight="bold" tone="primary" style={styles.cue}>{item.text}</Text>
              </Animated.View>
              {item.achievement && (
                <Animated.View key={`${item.tag}-ach`} entering={FadeInDown.delay(430).duration(360)} style={styles.fact}>
                  <Text variant="body" tone="secondary">
                    {item.achievement.description}
                  </Text>
                  <Text variant="meta" tone="muted">
                    Earned {formatRelativeTime(new Date(item.achievement.unlockedAt))}
                  </Text>
                </Animated.View>
              )}
            </View>
          </View>

          <Text variant="meta" tone="muted" style={styles.hint}>
            Tap to start
          </Text>
        </Pressable>

        <View style={[styles.timeTrack, { backgroundColor: ink.hairline }]}>
          <Animated.View style={[styles.timeFill, timebarStyle, { backgroundColor: statusAccent(currentTheme) }]} />
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', paddingHorizontal: space.section },
  brief: { marginTop: space.section, gap: space.md },
  badge: { alignSelf: 'flex-start' },
  fact: { gap: space.xs },
  cue: { lineHeight: lineHeightFor(typeScale.screenTitle) },
  hint: { textAlign: 'center', marginBottom: space.section },
  timeTrack: { height: 3, width: '100%' },
  timeFill: { height: '100%' },
});
