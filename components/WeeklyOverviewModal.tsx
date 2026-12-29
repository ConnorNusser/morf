// The week in full: progress to the weekly goal (editable), totals, PRs, the
// workouts, and sets per split.
import { Text, useInk } from '@/components/Themed';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import StatStrip from '@/components/ui/StatStrip';
import StatusSegmented from '@/components/ui/StatusSegmented';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useUser } from '@/contexts/UserContext';
import { PPL_COLORS, PPL_LABELS, PPLCategory, pplForExercise } from '@/lib/data/pplCategories';
import { e1rmLbs } from '@/lib/data/strengthStandards';
import { storageService } from '@/lib/storage/storage';
import { statusAccent } from '@/lib/ui/status';
import { screenGutter, space, trend } from '@/lib/ui/tokens';
import {
  calculateWorkoutStats,
  combineWorkoutStats,
  formatDistance,
  formatDuration,
  formatMinutes,
  formatSet,
  formatVolume,
} from '@/lib/utils/utils';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { DEFAULT_WEEKLY_GOAL, WEEKLY_GOAL_MAX, WEEKLY_GOAL_MIN } from '@/lib/workout/weeklyGoal';
import { convertWeight, LoggedWorkout, WeightUnit } from '@/types';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface WeeklyOverviewModalProps {
  visible: boolean;
  onClose: () => void;
  /** Only the week view exists; kept for existing callers. */
  invocationType?: 'week';
  workouts: LoggedWorkout[];
  weekStartDate?: Date;
  /** Full workout history, to find this week's PRs. */
  allWorkouts?: LoggedWorkout[];
  onWeeklyGoalChange?: (goal: number) => void;
}

interface WeeklyPR {
  id: string;
  name: string;
  e1rm: number; // lbs
  gain: number; // lbs over the previous best
  weight: number;
  reps: number;
  unit: WeightUnit;
}

const GOALS = Array.from({ length: WEEKLY_GOAL_MAX - WEEKLY_GOAL_MIN + 1 }, (_, i) => {
  const n = String(WEEKLY_GOAL_MIN + i);
  return { key: n, label: n };
});
const SPLITS: PPLCategory[] = ['push', 'pull', 'legs'];

const nameOf = (id: string) => getExercise(id)?.name ?? id.replace(/-/g, ' ');
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const statsFor = (w: LoggedWorkout) => calculateWorkoutStats(w.exercises, id => getExercise(id)?.trackingType);

// A PR beats the best estimated 1RM from all earlier weeks; first logs don't count.
function findWeeklyPRs(history: LoggedWorkout[], weekStart: Date): WeeklyPR[] {
  const before = new Map<string, number>();
  const thisWeek = new Map<string, Omit<WeeklyPR, 'id' | 'name' | 'gain'>>();
  for (const workout of history) {
    const inWeek = new Date(workout.createdAt).getTime() >= weekStart.getTime();
    for (const exercise of workout.exercises || []) {
      for (const set of exercise.completedSets || []) {
        if (!set.completed || set.weight <= 0) continue;
        const e1rm = e1rmLbs(set.weight, set.reps, set.unit);
        if (!inWeek) {
          before.set(exercise.id, Math.max(before.get(exercise.id) ?? 0, e1rm));
        } else if (e1rm > (thisWeek.get(exercise.id)?.e1rm ?? 0)) {
          thisWeek.set(exercise.id, { e1rm, weight: set.weight, reps: set.reps, unit: set.unit });
        }
      }
    }
  }
  return [...thisWeek]
    .map(([id, set]) => ({ ...set, id, name: nameOf(id), prior: before.get(id) ?? 0 }))
    .filter(pr => pr.prior > 0 && pr.e1rm > pr.prior)
    .map(({ prior, ...pr }) => ({ ...pr, gain: pr.e1rm - prior }))
    .sort((a, b) => b.gain - a.gain);
}

export default function WeeklyOverviewModal({
  visible,
  onClose,
  workouts,
  weekStartDate,
  allWorkouts,
  onWeeklyGoalChange,
}: WeeklyOverviewModalProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const { userProfile } = useUser();
  const { customExercises } = useCustomExercises();
  const unit = userProfile?.weightUnitPreference || 'lbs';
  const [goal, setGoal] = useState(DEFAULT_WEEKLY_GOAL);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    storageService.getWeeklyGoal().then(g => {
      if (active && typeof g === 'number') setGoal(g);
    });
    return () => {
      active = false;
    };
  }, [visible]);

  const changeGoal = (next: number) => {
    setGoal(next);
    storageService.saveWeeklyGoal(next);
    onWeeklyGoalChange?.(next);
  };

  const week = useMemo(() => {
    const splitSets: Record<PPLCategory, number> = { push: 0, pull: 0, legs: 0 };
    for (const workout of workouts) {
      for (const exercise of workout.exercises) {
        const split = pplForExercise(getExercise(exercise.id));
        if (split) splitSets[split] += exercise.completedSets.length;
      }
    }
    return {
      stats: combineWorkoutStats(workouts.map(statsFor)),
      minutes: workouts.reduce((sum, w) => sum + w.estimatedDuration, 0),
      daysTrained: new Set(workouts.map(w => new Date(w.createdAt).toDateString())).size,
      splitSets,
      sessions: [...workouts].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- customExercises feeds getExercise's in-memory lookup
  }, [workouts, customExercises]);

  const prs = useMemo(
    () => (allWorkouts?.length && weekStartDate ? findWeeklyPRs(allWorkouts, weekStartDate) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- customExercises feeds getExercise's in-memory lookup
    [allWorkouts, weekStartDate, customExercises]
  );

  const inUnit = (lbs: number) => Math.round(convertWeight(lbs, 'lbs', unit));
  const { stats, splitSets } = week;
  const maxSplit = Math.max(...SPLITS.map(s => splitSets[s]));
  const cardio = [
    stats.totalDistanceMeters > 0 ? formatDistance(stats.totalDistanceMeters) : null,
    stats.totalCardioDurationSeconds > 0 ? formatDuration(stats.totalCardioDurationSeconds) : null,
  ].filter(Boolean);
  const rowStyle = [styles.row, { borderBottomColor: ink.hairline }];

  return (
    <ScreenModal visible={visible} onClose={onClose} title="This week">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.goal}>
          <Text variant="title" weight="bold" tone="primary">
            {week.daysTrained} of {plural(goal, 'day')}
          </Text>
          <SoftBar progress={goal > 0 ? week.daysTrained / goal : 0} color={statusAccent(currentTheme)} />
          <Text variant="meta" tone="muted" style={styles.goalPrompt}>
            Weekly goal, in days
          </Text>
          <StatusSegmented tabs={GOALS} active={String(goal)} onChange={key => changeGoal(Number(key))} />
        </View>

        {workouts.length === 0 ? (
          <Text variant="body" tone="muted" style={styles.empty}>
            No workouts yet this week
          </Text>
        ) : (
          <>
            <StatStrip
              style={styles.section}
              items={[
                { value: workouts.length, label: workouts.length === 1 ? 'Workout' : 'Workouts' },
                { value: formatMinutes(week.minutes), label: 'Time' },
                ...(stats.totalVolumeLbs > 0
                  ? [{ value: formatVolume(stats.totalVolumeLbs, unit), label: 'Volume' }]
                  : []),
              ]}
            />
            {cardio.length > 0 ? (
              <Text variant="meta" tone="muted" style={styles.cardio}>
                Cardio: {cardio.join(' · ')}
              </Text>
            ) : null}

            {prs.length > 0 ? (
              <View style={styles.section}>
                <SectionLabel style={styles.heading}>Personal records</SectionLabel>
                {prs.map(pr => (
                  <View key={pr.id} style={rowStyle}>
                    <View style={styles.rowMain}>
                      <Text variant="body" tone="primary" weight="medium" numberOfLines={1}>
                        {pr.name}
                      </Text>
                      <Text variant="meta" tone="muted">
                        {formatSet({ weight: Math.round(convertWeight(pr.weight, pr.unit, unit)), reps: pr.reps, unit })}
                      </Text>
                    </View>
                    <View style={styles.rowEnd}>
                      <Text variant="body" tone="primary" weight="semiBold" style={styles.tabular}>
                        {inUnit(pr.e1rm)} {unit} 1RM
                      </Text>
                      <Text variant="meta" weight="medium" style={{ color: trend.up }}>
                        +{Math.max(1, inUnit(pr.gain))} {unit}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.section}>
              <SectionLabel style={styles.heading}>Workouts</SectionLabel>
              {week.sessions.map(workout => {
                const { totalSets, totalVolumeLbs } = statsFor(workout);
                return (
                  <View key={workout.id} style={rowStyle}>
                    <View style={styles.rowMain}>
                      <Text variant="body" tone="primary" weight="medium" numberOfLines={1}>
                        {workout.title}
                      </Text>
                      <Text variant="meta" tone="muted" numberOfLines={1}>
                        {[
                          formatMinutes(workout.estimatedDuration),
                          plural(totalSets, 'set'),
                          totalVolumeLbs > 0 ? formatVolume(totalVolumeLbs, unit) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <Text variant="meta" tone="muted">
                      {new Date(workout.createdAt).toLocaleDateString('en-US', { weekday: 'long' })}
                    </Text>
                  </View>
                );
              })}
            </View>

            {maxSplit > 0 ? (
              <View style={styles.section}>
                <SectionLabel style={styles.heading}>Sets by split</SectionLabel>
                {SPLITS.filter(s => splitSets[s] > 0).map(split => (
                  <View key={split} style={styles.splitRow}>
                    <Text variant="body" tone="primary" style={styles.splitLabel}>
                      {PPL_LABELS[split]}
                    </Text>
                    <SoftBar progress={splitSets[split] / maxSplit} color={PPL_COLORS[split]} style={styles.rowMain} />
                    <Text variant="meta" tone="secondary" style={styles.splitValue}>
                      {plural(splitSets[split], 'set')}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.lg, paddingBottom: space.section },
  goal: { gap: space.sm },
  goalPrompt: { marginTop: space.sm },
  empty: { textAlign: 'center', paddingVertical: space.section * 2 },
  section: { marginTop: space.section },
  heading: { marginBottom: space.xs },
  cardio: { marginTop: space.sm },
  tabular: { fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowMain: { flex: 1 },
  rowEnd: { alignItems: 'flex-end' },
  splitRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  splitLabel: { width: 48 },
  splitValue: { minWidth: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
