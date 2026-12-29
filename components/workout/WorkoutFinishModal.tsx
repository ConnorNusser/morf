// Finishing a workout: review what was logged, save it, then hand over to the
// reward screen (WorkoutCompleteScreen).
import Button from '@/components/Button';
import Card from '@/components/Card';
import IconButton from '@/components/IconButton';
import { Text } from '@/components/Themed';
import Stat from '@/components/ui/Stat';
import ExerciseBadge from '@/components/workout/ExerciseBadge';
import WorkoutCompleteScreen, { PercentileMove } from '@/components/workout/WorkoutCompleteScreen';
import { useTheme } from '@/contexts/ThemeContext';
import { useSound } from '@/hooks/useSound';
import { FEATURE_FLAGS } from '@/lib/config/featureFlags';
import { e1rmLbs } from '@/lib/data/strengthStandards';
import { unlockedIds } from '@/lib/gamification/achievements';
import {
  buildRewardSnapshot,
  computeSessionRewards,
  SessionRewards,
} from '@/lib/gamification/sessionRewards';
import { BonusKind, rankSessionWins, Win } from '@/lib/gamification/sessionWins';
import { maybeAskForReview } from '@/lib/services/appReview';
import { userService } from '@/lib/services/userService';
import { storageService } from '@/lib/storage/storage';
import { screenGutter, space, trend } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { calculateOverallPercentile, calculateWorkoutStats, convertWeightToLbs, formatDistance, formatDuration, formatSet } from '@/lib/utils/utils';
import { getCatalogExercise, getExercise } from '@/lib/workout/exerciseCatalog';
import { getWeekProgress } from '@/lib/workout/weeklyGoal';
import { ParsedExercise, ParsedWorkout } from '@/lib/workout/workoutTextParser';
import { convertWeight, UserProfile, UserProgress, WeightUnit } from '@/types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ModalState = 'parsing' | 'confirmation' | 'celebration';

interface WorkoutFinishModalProps {
  visible: boolean;
  logText: string;
  // The structured draft IS the workout — the only input this modal accepts.
  prebuiltWorkout: ParsedWorkout;
  duration?: number; // in seconds (optional for preview mode)
  weightUnit?: WeightUnit;
  onSave?: (parsedWorkout: ParsedWorkout) => Promise<void>;
  onCancel?: () => void;
  // strengthWin (PR / achievement / percentile move) routes the caller: win → History, else → feed.
  onComplete?: (strengthWin: boolean) => void;
}

// The strength card carries the percentile goal, so this line is only the week.
function weeklyGoalLine(daysTrained: number, weeklyGoal: number): string | null {
  const left = weeklyGoal - daysTrained;
  if (left <= 0) return null;
  return `${left} more ${left === 1 ? 'session' : 'sessions'} to hit your weekly goal`;
}

const WorkoutFinishModal: React.FC<WorkoutFinishModalProps> = ({
  visible,
  logText,
  prebuiltWorkout,
  duration = 0,
  weightUnit = 'lbs',
  onSave,
  onCancel,
  onComplete,
}) => {
  const { currentTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const { play: playTap } = useSound('tapVariant1');
  const { play: playUnlock } = useSound('unlock');

  const [modalState, setModalState] = useState<ModalState>('parsing');
  const [parsedWorkout, setParsedWorkout] = useState<ParsedWorkout | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userLifts, setUserLifts] = useState<UserProgress[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [sessionRewards, setSessionRewards] = useState<SessionRewards | null>(null);
  const [strengthWin, setStrengthWin] = useState(false);
  const [percentileMove, setPercentileMove] = useState<PercentileMove | null>(null);
  const [sessionWins, setSessionWins] = useState<Win[] | null>(null);
  const [sessionBonus, setSessionBonus] = useState<BonusKind | null>(null);
  const [nextGoal, setNextGoal] = useState<string | null>(null);
  const [savedTitle, setSavedTitle] = useState<string | null>(null);

  useEffect(() => {
    if (visible && logText.trim()) {
      setModalState('parsing');
      setParsedWorkout(null);
      setError(null);
      setSessionRewards(null);
      setStrengthWin(false);
      setPercentileMove(null);
      setSessionWins(null);
      setSessionBonus(null);
      setNextGoal(null);
      setSavedTitle(null);

      const parseWorkout = async () => {
        try {
          const [parsed, lifts, profile] = await Promise.all([
            prebuiltWorkout,
            userService.getAllFeaturedLifts(),
            userService.getUserProfileOrDefault(),
          ]);
          setParsedWorkout(parsed);
          setUserLifts(lifts);
          setUserProfile(profile);
          setModalState('confirmation');
        } catch (err) {
          console.error('Error parsing workout:', err);
          setError('Your workout could not be loaded. Go back and try again.');
        }
      };

      parseWorkout();
    }
  }, [visible, logText, prebuiltWorkout]);

  const handleSave = useCallback(async () => {
    if (!parsedWorkout || !onSave) return;

    playHapticFeedback('light', false);
    setError(null);
    setIsSaving(true);
    try {
      // Snapshot the career before saving so we can diff what this session earned.
      const beforeHistory = await storageService.getWorkoutHistory();
      const beforeLifts = userLifts;

      await onSave(parsedWorkout);
      playUnlock();
      playHapticFeedback('medium', false);
      setModalState('celebration');

      // Compute session rewards, best-effort — never let this block or fail the celebration.
      try {
        const [afterHistory, afterLifts, profile, weeklyGoal] = await Promise.all([
          storageService.getWorkoutHistory(),
          userService.getAllFeaturedLifts(),
          userService.getUserProfileOrDefault(),
          storageService.getWeeklyGoal(),
        ]);
        const unit = profile.weightUnitPreference || weightUnit;
        const bodyWeightLbs = profile.weight
          ? convertWeight(profile.weight.value, profile.weight.unit, 'lbs')
          : 0;
        const overallBefore = beforeLifts.length
          ? calculateOverallPercentile(beforeLifts.map(l => l.percentileRanking))
          : 0;
        const overallAfter = afterLifts.length
          ? calculateOverallPercentile(afterLifts.map(l => l.percentileRanking))
          : 0;
        const xpCtx = { bodyWeightLbs, weeklyGoal, gender: profile.gender, age: profile.age };
        const before = buildRewardSnapshot(beforeHistory, { unit, overall: overallBefore, ...xpCtx });
        const after = buildRewardSnapshot(afterHistory, { unit, overall: overallAfter, ...xpCtx });
        const rewards = computeSessionRewards(before, after);
        setSessionRewards(rewards);
        if (FEATURE_FLAGS.rewardSequence) {
          setSessionWins(
            rankSessionWins({
              rewards,
              percentileMove: { before: overallBefore, after: overallAfter },
              history: afterHistory,
              weeklyGoal,
              unit,
              nameFor: (id) => getExercise(id)?.name ?? id,
            }),
          );
          setSessionBonus(rewards.sessionXp?.bonusKind ?? null);
          setNextGoal(weeklyGoalLine(getWeekProgress(afterHistory, weeklyGoal).daysTrained, weeklyGoal));
        }
        // The completion screen shows this level, so Home's one-time intro won't re-announce it.
        storageService.setLastSeenLevel(after.level.level);
        setPercentileMove({ before: overallBefore, after: overallAfter });
        // The just-saved session (newest by createdAt) carries the generated title for the share card.
        const newest = afterHistory.reduce<(typeof afterHistory)[number] | null>(
          (best, w) => (!best || new Date(w.createdAt) > new Date(best.createdAt) ? w : best),
          null,
        );
        if (newest?.title) setSavedTitle(newest.title);
        // Strength win = PR/achievement, or the overall percentile moved; drives History vs feed.
        setStrengthWin(rewards.hasRewards || overallAfter !== overallBefore);

        // Maybe ask for an App Store review — on the celebration, after a win,
        // heavily gated (see lib/workout/reviewPrompt). Fire-and-forget.
        maybeAskForReview({
          totalWorkouts: afterHistory.length,
          hadWin: rewards.hasRewards || overallAfter > overallBefore,
        });

        // Primary celebration moment — acknowledge unlocks so the Profile badge doesn't re-celebrate.
        if (rewards.hasRewards) {
          await storageService.setSeenAchievements(unlockedIds(after.achievements));
        }
      } catch (rewardErr) {
        console.error('Error computing session rewards:', rewardErr);
      }
    } catch (err) {
      console.error('Error saving workout:', err);
      setError('Your workout was not saved. Please try again.');
      playHapticFeedback('error', false);
    } finally {
      setIsSaving(false);
    }
  }, [parsedWorkout, onSave, playUnlock, userLifts, weightUnit]);

  const handleCancel = useCallback(() => {
    playTap();
    playHapticFeedback('light', false);
    onCancel?.();
  }, [onCancel, playTap]);

  const handleDone = useCallback(() => {
    playTap();
    playHapticFeedback('light', false);
    onComplete?.(strengthWin);
  }, [onComplete, playTap, strengthWin]);

  const displayExercises = useMemo(() => parsedWorkout?.exercises ?? [], [parsedWorkout]);
  const bodyWeightLbs = userProfile
    ? convertWeightToLbs(userProfile.weight.value, userProfile.weight.unit)
    : undefined;

  const stats = useMemo(() => {
    const exercisesForStats = displayExercises.map(ex => ({
      id: ex.matchedExerciseId || ex.name,
      trackingType: ex.trackingType,
      completedSets: ex.sets?.map(set => ({
        weight: set.weight,
        reps: set.reps,
        unit: set.unit,
        duration: set.duration,
        distance: set.distance,
        // Freeform sets (no flag) count as done; an unchecked check-off set is `false` and must
        // not inflate the summary. Mirrors the persistence rule so the finish screen matches saves.
        completed: set.completed ?? true,
      })),
    }));

    const workoutStats = calculateWorkoutStats(exercisesForStats);

    const hrs = Math.floor(duration / 3600);
    const mins = Math.floor((duration % 3600) / 60);
    const durationStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

    return {
      exercises: displayExercises.length,
      sets: workoutStats.totalSets,
      volume: workoutStats.totalVolumeLbs,
      durationStr,
      totalDistanceMeters: workoutStats.totalDistanceMeters,
      totalCardioDurationSeconds: workoutStats.totalCardioDurationSeconds,
    };
  }, [displayExercises, duration]);

  const formStats = [
    { label: 'Time', value: stats.durationStr },
    { label: stats.exercises === 1 ? 'Exercise' : 'Exercises', value: String(stats.exercises) },
    { label: stats.sets === 1 ? 'Set' : 'Sets', value: String(stats.sets) },
  ];
  if (stats.totalDistanceMeters > 0) formStats.push({ label: 'Distance', value: formatDistance(stats.totalDistanceMeters) });
  if (stats.totalCardioDurationSeconds > 0) formStats.push({ label: 'Cardio', value: formatDuration(stats.totalCardioDurationSeconds) });

  const errorText = error ? (
    <Text variant="meta" weight="medium" style={styles.error} accessibilityRole="alert">
      {error}
    </Text>
  ) : null;

  const renderExercise = (exercise: ParsedExercise, index: number) => {
    const info = exercise.matchedExerciseId ? getCatalogExercise(exercise.matchedExerciseId) : null;
    const sets = exercise.sets ?? [];
    const bestLbs = Math.max(0, ...sets.map(s => (s.weight > 0 && s.reps > 0 ? e1rmLbs(s.weight, s.reps, s.unit) : 0)));

    return (
      <Card key={index} style={styles.exercise}>
        <View style={styles.exerciseHeader}>
          <View style={styles.flex}>
            <Text variant="body" weight="semiBold" tone="primary">
              {info?.name || exercise.name}
            </Text>
            {bestLbs > 0 && (
              <Text variant="meta" tone="muted">
                Estimated max {Math.round(convertWeight(bestLbs, 'lbs', weightUnit))} {weightUnit}
              </Text>
            )}
          </View>
          <ExerciseBadge
            matchedExerciseId={exercise.matchedExerciseId}
            isCustom={exercise.isCustom}
            sets={sets}
            userLifts={userLifts}
            weightUnit={weightUnit}
            bodyWeightLbs={bodyWeightLbs}
            gender={userProfile?.gender}
          />
        </View>
        {sets.map((set, i) => (
          <View key={i} style={styles.setRow}>
            <Text variant="meta" tone="muted" style={styles.setNumber}>
              Set {i + 1}
            </Text>
            <Text variant="meta" tone="primary" style={styles.setValue}>
              {formatSet(set, { trackingType: exercise.trackingType, showUnit: true })}
            </Text>
          </View>
        ))}
      </Card>
    );
  };

  const renderContent = () => {
    if (modalState === 'celebration') {
      return (
        <WorkoutCompleteScreen
          stats={stats}
          exercises={displayExercises}
          userLifts={userLifts}
          weightUnit={weightUnit}
          onDone={handleDone}
          rewards={sessionRewards}
          title={savedTitle}
          percentileMove={percentileMove}
          wins={sessionWins}
          bonus={sessionBonus}
          nextGoal={nextGoal}
        />
      );
    }

    if (modalState === 'parsing') {
      return (
        <View style={styles.loading}>
          {error ? (
            <>
              {errorText}
              <Button title="Go back" onPress={() => onCancel?.()} />
            </>
          ) : (
            <ActivityIndicator color={currentTheme.colors.primary} accessibilityLabel="Loading your workout" />
          )}
        </View>
      );
    }

    return (
      <>
        <View style={[styles.header, { paddingTop: Math.max(space.lg, insets.top) }]}>
          <Text variant="screenTitle" weight="bold" tone="primary">
            Review workout
          </Text>
          <IconButton icon="close" onPress={handleCancel} />
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.stats}>
            {formStats.map(s => (
              <Stat key={s.label} value={s.value} label={s.label} style={styles.stat} />
            ))}
          </View>
          {displayExercises.map(renderExercise)}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(space.lg, insets.bottom) }]}>
          {errorText}
          <Button title={isSaving ? 'Saving…' : 'Finish workout'} onPress={handleSave} size="large" disabled={isSaving} />
        </View>
      </>
    );
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <View style={[styles.flex, { backgroundColor: currentTheme.colors.background }]}>{renderContent()}</View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg, paddingHorizontal: screenGutter },
  error: { color: trend.down, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenGutter,
    paddingBottom: space.md,
  },
  content: { paddingHorizontal: screenGutter, paddingBottom: space.section },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, paddingVertical: space.md },
  stat: { width: '33.3%' },
  exercise: { gap: space.sm },
  exerciseHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: space.xs },
  setRow: { flexDirection: 'row', alignItems: 'center' },
  setNumber: { width: 56 },
  setValue: { flex: 1, fontVariant: ['tabular-nums'] },
  footer: { paddingHorizontal: screenGutter, paddingTop: space.md, gap: space.md },
});

export default WorkoutFinishModal;
