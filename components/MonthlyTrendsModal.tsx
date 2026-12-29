// Six months at a time: exercises per split as stacked bars, then a row per
// month that has workouts.
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useUser } from '@/contexts/UserContext';
import { useSound } from '@/hooks/useSound';
import { PPL_COLORS, PPL_LABELS, PPLCategory, pplForExercise } from '@/lib/data/pplCategories';
import { screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import {
  calculateWorkoutStats,
  combineWorkoutStats,
  formatDistance,
  formatDuration,
  formatMinutes,
  formatVolume,
} from '@/lib/utils/utils';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout } from '@/types';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

const PAGE_SIZE = 6;
const PAGE_COUNT = 4;
const BAR_HEIGHT = 96;
// Bottom to top in the stacked bar.
const SPLITS: PPLCategory[] = ['legs', 'pull', 'push'];

interface MonthlyTrendsModalProps {
  visible: boolean;
  onClose: () => void;
  workoutHistory: LoggedWorkout[];
}

interface MonthData {
  start: Date;
  workoutCount: number;
  volumeLbs: number;
  minutes: number;
  distanceMeters: number;
  cardioSeconds: number;
  splitCounts: Record<PPLCategory, number>;
  splitTotal: number;
}

// `monthsAgo` 0 is the current month.
function summarizeMonth(history: LoggedWorkout[], monthsAgo: number): MonthData {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  const workouts = history.filter(w => {
    const date = new Date(w.createdAt);
    return date >= start && date < end;
  });

  const splitCounts: Record<PPLCategory, number> = { push: 0, pull: 0, legs: 0 };
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      const split = pplForExercise(getExercise(exercise.id));
      if (split) splitCounts[split]++;
    }
  }
  const stats = combineWorkoutStats(
    workouts.map(w => calculateWorkoutStats(w.exercises, id => getExercise(id)?.trackingType))
  );

  return {
    start,
    workoutCount: workouts.length,
    volumeLbs: stats.totalVolumeLbs,
    minutes: workouts.reduce((sum, w) => sum + w.estimatedDuration, 0),
    distanceMeters: stats.totalDistanceMeters,
    cardioSeconds: stats.totalCardioDurationSeconds,
    splitCounts,
    splitTotal: splitCounts.push + splitCounts.pull + splitCounts.legs,
  };
}

const monthName = (d: Date, month: 'short' | 'long', withYear = false) =>
  d.toLocaleDateString('en-US', withYear ? { month, year: 'numeric' } : { month });

export default function MonthlyTrendsModal({ visible, onClose, workoutHistory }: MonthlyTrendsModalProps) {
  const ink = useInk();
  const { customExercises } = useCustomExercises();
  const { userProfile } = useUser();
  const { play: playTap } = useSound('tapVariant1');
  const [page, setPage] = useState(0); // 0 = most recent six months

  const weightUnit = userProfile?.weightUnitPreference || 'lbs';

  const months = useMemo(
    () =>
      Array.from({ length: PAGE_SIZE }, (_, i) =>
        summarizeMonth(workoutHistory, page * PAGE_SIZE + (PAGE_SIZE - 1 - i))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- customExercises feeds getExercise's in-memory lookup
    [workoutHistory, customExercises, page]
  );

  if (!visible) return null;

  const first = months[0].start;
  const last = months[PAGE_SIZE - 1].start;
  const sameYear = first.getFullYear() === last.getFullYear();
  const maxTotal = Math.max(...months.map(m => m.splitTotal), 1);
  const withWorkouts = months.filter(m => m.workoutCount > 0).reverse();

  const tap = (action: () => void) => () => {
    playTap();
    playHapticFeedback('light', false);
    action();
  };

  const detailFor = (m: MonthData) =>
    [
      formatMinutes(m.minutes),
      m.volumeLbs > 0 ? formatVolume(m.volumeLbs, weightUnit) : null,
      m.distanceMeters > 0 ? formatDistance(m.distanceMeters) : null,
      m.cardioSeconds > 0 ? `${formatDuration(m.cardioSeconds)} cardio` : null,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <ScreenModal visible={visible} onClose={tap(onClose)} title="Monthly trends">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.pager}>
          <IconButton icon="chevron-back" onPress={tap(() => setPage(p => p + 1))} disabled={page === PAGE_COUNT - 1} />
          <Text variant="body" tone="primary" weight="semiBold">
            {monthName(first, 'short', !sameYear)} to {monthName(last, 'short', true)}
          </Text>
          <IconButton icon="chevron-forward" onPress={tap(() => setPage(p => p - 1))} disabled={page === 0} />
        </View>

        {withWorkouts.length === 0 ? (
          <Text variant="body" tone="muted" style={styles.empty}>
            No workouts in these months
          </Text>
        ) : (
          <>
            <SectionLabel style={styles.heading}>Exercises by split</SectionLabel>
            <View style={styles.legend}>
              {[...SPLITS].reverse().map(split => (
                <View key={split} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: PPL_COLORS[split] }]} />
                  <Text variant="meta" tone="secondary">
                    {PPL_LABELS[split]}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.chart}>
              {months.map((m, i) => (
                <View key={m.start.getTime()} style={styles.column}>
                  <Text variant="meta" tone="secondary" style={styles.tabular}>
                    {m.splitTotal || ''}
                  </Text>
                  <View style={[styles.bar, { borderBottomColor: ink.ghost }]}>
                    {SPLITS.map(split => (
                      <View
                        key={split}
                        style={{ height: (m.splitCounts[split] / maxTotal) * BAR_HEIGHT, backgroundColor: PPL_COLORS[split] }}
                      />
                    ))}
                  </View>
                  <Text
                    variant="meta"
                    tone={page === 0 && i === PAGE_SIZE - 1 ? 'primary' : 'muted'}
                    weight={page === 0 && i === PAGE_SIZE - 1 ? 'semiBold' : 'regular'}
                  >
                    {monthName(m.start, 'short')}
                  </Text>
                </View>
              ))}
            </View>

            <SectionLabel style={styles.monthsHeading}>By month</SectionLabel>
            {withWorkouts.map(m => (
              <View key={m.start.getTime()} style={[styles.row, { borderBottomColor: ink.hairline }]}>
                <View style={styles.rowLine}>
                  <Text variant="body" tone="primary" weight="medium">
                    {monthName(m.start, 'long', true)}
                  </Text>
                  <Text variant="body" tone="primary" weight="semiBold">
                    {m.workoutCount} {m.workoutCount === 1 ? 'workout' : 'workouts'}
                  </Text>
                </View>
                <Text variant="meta" tone="muted">
                  {detailFor(m)}
                </Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.lg, paddingBottom: space.section },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.section },
  empty: { textAlign: 'center', paddingVertical: space.section },
  tabular: { fontVariant: ['tabular-nums'] },
  heading: { marginBottom: space.xs },
  legend: { flexDirection: 'row', gap: space.lg, marginBottom: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { flex: 1, alignItems: 'center', gap: space.xs },
  bar: { width: 24, minHeight: 2, flexDirection: 'column-reverse', borderBottomWidth: StyleSheet.hairlineWidth },
  monthsHeading: { marginTop: space.section, marginBottom: space.xs },
  row: { gap: space.xs, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
