// Workout complete: the one screen that should feel like a reward. The biggest
// win lands first in a glowing panel (RewardSequence); everything after it is a
// calm card that adds something new, and the shareable recap comes last.
import AnimatedCount from '@/components/AnimatedCount';
import Card from '@/components/Card';
import AchievementBadge from '@/components/gamification/AchievementBadge';
import CareerModal from '@/components/gamification/CareerModal';
import { Text } from '@/components/Themed';
import Button from '@/components/Button';
import NavRow from '@/components/ui/NavRow';
import ScreenBackground from '@/components/ui/ScreenBackground';
import MuscleTierUpRow from '@/components/workout/MuscleTierUpRow';
import RewardEffect from '@/components/workout/rewards/RewardEffect';
import { buildRewardItems, isBigWin, secondaryItems } from '@/components/workout/rewards/rewardItems';
import RewardSequence from '@/components/workout/rewards/RewardSequence';
import ShareCard, { LiftSpotlight } from '@/components/workout/rewards/ShareCard';
import { shortExerciseName } from '@/components/workout/rewards/shortExerciseName';
import SweepBar from '@/components/workout/rewards/SweepBar';
import { useTheme } from '@/contexts/ThemeContext';
import { e1rmLbs, getStrengthTier, getTierColor } from '@/lib/data/strengthStandards';
import { ACHIEVEMENT_EMBLEMS } from '@/lib/gamification/achievementEmblems';
import { Achievement } from '@/lib/gamification/achievements';
import { formatXp, xpBarSweep } from '@/lib/gamification/levelDisplay';
import { SessionRewards } from '@/lib/gamification/sessionRewards';
import type { BonusKind, Win } from '@/lib/gamification/sessionWins';
import { getTierBandProgress } from '@/lib/gamification/tierTimeline';
import { STATUS_FONT, statusAccent } from '@/lib/ui/status';
import { screenGutter, space, trend } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import playHapticFeedback from '@/lib/utils/haptic';
import { formatVolume } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { ParsedExercise, ParsedExerciseSummary } from '@/lib/workout/workoutTextParser';
import { convertWeight, UserProgress, WeightUnit } from '@/types';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MAX_ACHIEVEMENTS = 3;

export interface PercentileMove {
  before: number;
  after: number;
}

interface WorkoutCompleteScreenProps {
  stats: { exercises: number; sets: number; durationStr: string; volume?: number /* lbs */ };
  exercises: (ParsedExercise | ParsedExerciseSummary)[];
  userLifts: UserProgress[];
  weightUnit: WeightUnit;
  onDone: () => void;
  /** Null until the rewards are computed (a moment after saving). */
  rewards?: SessionRewards | null;
  /** Generated title of the just-saved session ("Push Day"); null until it lands. */
  title?: string | null;
  /** Overall strength percentile before → after this session. */
  percentileMove?: PercentileMove | null;
  wins?: Win[] | null;
  bonus?: BonusKind | null;
  nextGoal?: string | null;
}

// Generated fallback titles ("Workout - 7/9/2026") read as filler; use the day.
function displayTitle(title: string | null | undefined): string {
  const t = (title ?? '').trim();
  if (t && !/^workout\b/i.test(t)) return t;
  return `${new Date().toLocaleDateString('en-US', { weekday: 'long' })} workout`;
}

/** The highest-percentile lift trained this session, at today's estimated max. */
function findLiftSpotlight(
  exercises: WorkoutCompleteScreenProps['exercises'],
  userLifts: UserProgress[],
  unit: WeightUnit,
): LiftSpotlight | null {
  let best: LiftSpotlight | null = null;
  for (const exercise of exercises) {
    const lift = userLifts.find(l => l.workoutId === exercise.matchedExerciseId);
    if (!exercise.matchedExerciseId || !lift || lift.percentileRanking <= (best?.percentile ?? 0)) continue;
    const topLbs = Math.max(
      0,
      ...(exercise.sets ?? []).map(s => (s.weight > 0 && s.reps > 0 ? e1rmLbs(s.weight, s.reps, s.unit) : 0)),
    );
    if (topLbs <= 0) continue;
    best = {
      name: shortExerciseName(getCatalogExercise(exercise.matchedExerciseId)?.name ?? exercise.name),
      percentile: lift.percentileRanking,
      e1rm: Math.round(convertWeight(topLbs, 'lbs', unit)),
    };
  }
  return best;
}

function LevelCard({ rewards, showGain }: { rewards: SessionRewards; showGain: boolean }) {
  const { currentTheme } = useTheme();
  const { levelBefore, levelAfter, xpGained } = rewards;
  return (
    <Card style={styles.card}>
      <View style={styles.spread}>
        <Text variant="body" weight="semiBold" tone="primary">
          Level {levelAfter.level}
        </Text>
        {showGain && (
          <AnimatedCount
            value={xpGained}
            prefix="+"
            suffix=" XP"
            delay={600}
            duration={1100}
            style={[styles.gain, { color: currentTheme.colors.text }]}
          />
        )}
      </View>
      <SweepBar {...xpBarSweep(levelBefore, levelAfter)} color={statusAccent(currentTheme)} />
      <Text variant="meta" tone="secondary">
        {formatXp(levelAfter.xpToNext)} XP to level {levelAfter.level + 1}
      </Text>
    </Card>
  );
}

function StrengthCard({ move }: { move: PercentileMove }) {
  const tier = getStrengthTier(move.after);
  const color = getTierColor(tier);
  const { nextTier, toNext } = getTierBandProgress(move.after);
  // No "before" means this is the first percentile ever, so there is no change to show.
  const delta = move.before > 0 ? Math.round((move.after - move.before) * 10) / 10 : 0;
  const points = Math.round(toNext * 10) / 10;

  return (
    <Card style={styles.card}>
      <View style={styles.spread}>
        <View style={styles.flex}>
          <Text variant="body" weight="semiBold" tone="primary">
            Overall strength
          </Text>
          <Text variant="meta" tone="secondary">
            Stronger than {move.after}% of lifters
            {delta > 0 ? (
              <Text variant="meta" weight="semiBold" style={{ color: trend.up }}>
                {`  +${delta}`}
              </Text>
            ) : null}
          </Text>
        </View>
        <Text variant="heading" style={{ color, fontFamily: STATUS_FONT.bold }}>
          {tier}
        </Text>
      </View>
      <SweepBar from={move.before / 100} to={move.after / 100} color={color} />
      <Text variant="meta" tone="secondary">
        {nextTier ? `${points} more percentile ${points === 1 ? 'point' : 'points'} to ${nextTier}` : 'Top rank reached'}
      </Text>
    </Card>
  );
}

function AchievementsCard({ achievements }: { achievements: Achievement[] }) {
  const hidden = achievements.length - MAX_ACHIEVEMENTS;
  return (
    <Card title={achievements.length === 1 ? 'Achievement unlocked' : 'Achievements unlocked'} style={styles.card}>
      {achievements.slice(0, MAX_ACHIEVEMENTS).map(a => (
        <View key={a.id} style={styles.achievement}>
          <AchievementBadge icon={a.icon} emblem={ACHIEVEMENT_EMBLEMS[a.id]} rarity={a.rarity} size={36} />
          <View style={styles.flex}>
            <Text variant="body" weight="semiBold" tone="primary">
              {a.title}
            </Text>
            <Text variant="meta" tone="secondary">
              {a.description}
            </Text>
          </View>
        </View>
      ))}
      {hidden > 0 && (
        <Text variant="meta" tone="muted">
          {hidden} more
        </Text>
      )}
    </Card>
  );
}

export default function WorkoutCompleteScreen({
  stats,
  exercises,
  userLifts,
  weightUnit,
  onDone,
  rewards,
  title,
  percentileMove,
  wins,
  bonus,
  nextGoal,
}: WorkoutCompleteScreenProps) {
  const insets = useSafeAreaInsets();
  const [showCareer, setShowCareer] = useState(false);

  const items = useMemo(
    () => (rewards ? buildRewardItems(wins, rewards, percentileMove) : []),
    [rewards, wins, percentileMove],
  );
  const hero = items[0];
  // A weekly count in the headline already says how many sessions are left.
  const goalLine = hero?.kind === 'weeklyGoal' ? null : nextGoal;
  const lift = useMemo(() => findLiftSpotlight(exercises, userLifts, weightUnit), [exercises, userLifts, weightUnit]);
  const sharePRs = useMemo(
    () =>
      (rewards?.newPRs ?? []).map(({ lift: pr }) => ({
        exerciseId: pr.exerciseId,
        name: pr.name,
        value: Math.round(pr.estimatedOneRM),
        unit: pr.unit,
      })),
    [rewards],
  );

  const name = displayTitle(title);
  const volume = stats.volume && stats.volume > 0 ? formatVolume(stats.volume, weightUnit) : null;
  const summary = [stats.durationStr, `${stats.sets} ${stats.sets === 1 ? 'set' : 'sets'}`, volume].filter(Boolean).join(' · ');
  const achievements = rewards?.newAchievements ?? [];
  const otherAchievements = achievements.filter(a => a.id !== hero?.achievement?.id);

  return (
    <ScreenBackground>
      {isBigWin(hero) && <RewardEffect />}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.section }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heading}>
          <Text variant="screenTitle" weight="bold" tone="primary" style={styles.center}>
            Workout complete
          </Text>
          <Text variant="body" tone="secondary" style={styles.center}>
            {name}
          </Text>
          <Text variant="meta" tone="muted" style={styles.center}>
            {summary}
          </Text>
        </View>

        {hero && (
          <RewardSequence hero={hero} secondary={secondaryItems(items, !!goalLine)} bonus={bonus} nextGoal={goalLine} />
        )}

        {rewards && (
          <Animated.View entering={FadeIn.duration(400)} style={styles.cards}>
            {rewards.xpGained > 0 && <LevelCard rewards={rewards} showGain={!(hero?.kind === 'xp' && hero.count)} />}
            {percentileMove && percentileMove.after > 0 && <StrengthCard move={percentileMove} />}
            <MuscleTierUpRow tierUps={rewards.regionTierUps} />
            {otherAchievements.length > 0 && <AchievementsCard achievements={otherAchievements} />}
          </Animated.View>
        )}

        <ShareCard
          title={name}
          stats={stats}
          volume={volume}
          percentile={percentileMove?.after ?? 0}
          lift={lift}
          prs={sharePRs}
          achievements={achievements}
          weightUnit={weightUnit}
        />

        <NavRow
          label="All achievements"
          onPress={() => {
            playHapticFeedback('light', false);
            setShowCareer(true);
          }}
        />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button title="Done" size="large" onPress={onDone} />
      </View>

      <CareerModal visible={showCareer} onClose={() => setShowCareer(false)} />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  content: { paddingHorizontal: screenGutter, paddingBottom: space.section, gap: space.section },
  heading: { gap: space.xs },
  cards: { gap: space.sm },
  card: { gap: space.md },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  gain: { fontSize: type.body, fontWeight: '700', fontVariant: ['tabular-nums'] },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  footer: { paddingHorizontal: screenGutter, paddingTop: space.md },
});
