// How each routine is going: every lift's trend, its weight history, and which
// muscles the sets have gone to.
import Card from '@/components/Card';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import StatusChip from '@/components/ui/StatusChip';
import { useUser } from '@/contexts/UserContext';
import { storageService } from '@/lib/storage/storage';
import { formatRelativeDate } from '@/lib/ui/formatters';
import { plural } from '@/lib/ui/plural';
import { screenGutter, space, trend } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { loadExerciseRecords } from '@/lib/workout/exerciseRecordsStore';
import { calculateAllRoutines } from '@/lib/workout/progressiveOverload';
import { ExerciseRecord, LoggedWorkout, MuscleGroup, Routine } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

interface RoutineProgressModalProps {
  visible: boolean;
  onClose: () => void;
}

type ExerciseStatus = 'improving' | 'stable' | 'declining' | 'new';

interface ExerciseProgress {
  exerciseId: string;
  name: string;
  currentWeight: number;
  startWeight: number;
  /** Best working weight per session, oldest first. */
  history: number[];
  status: ExerciseStatus;
  /** Bodyweight move: values are reps, not load. */
  bodyweight?: boolean;
}

const STATUS: Record<ExerciseStatus, string> = {
  improving: 'Improving',
  stable: 'Stable',
  declining: 'Declining, consider a lighter week',
  new: 'Not logged yet',
};

const FILTERS = [
  { key: 'improving', label: 'Improving' },
  { key: 'stable', label: 'Stable' },
  { key: 'declining', label: 'Declining' },
] as const;

const MUSCLES: { key: MuscleGroup; label: string }[] = [
  { key: 'chest', label: 'Chest' },
  { key: 'back', label: 'Back' },
  { key: 'shoulders', label: 'Shoulders' },
  { key: 'arms', label: 'Arms' },
  { key: 'legs', label: 'Legs' },
  { key: 'core', label: 'Core' },
];

interface RoutineProgress {
  id: string;
  name: string;
  exercises: ExerciseProgress[];
  completions: number;
  lastWorkoutDate: Date | null;
}

export default function RoutineProgressModal({
  visible,
  onClose,
}: RoutineProgressModalProps) {
  const ink = useInk();
  const { userProfile } = useUser();
  const weightUnit = userProfile?.weightUnitPreference || 'lbs';

  const [routines, setRoutines] = useState<Routine[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<LoggedWorkout[]>([]);
  const [exerciseRecords, setExerciseRecords] = useState<Record<string, ExerciseRecord>>({});
  const [expandedRoutineId, setExpandedRoutineId] = useState<string | null>(null);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<ExerciseStatus | null>(null);

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible]);

  const loadData = async () => {
    try {
      const [loadedRoutines, history] = await Promise.all([
        storageService.getRoutines(),
        storageService.getWorkoutHistory(),
      ]);
      const activeRoutines = loadedRoutines.filter(r => r.isActive !== false);
      setRoutines(activeRoutines);
      setWorkoutHistory(history);
      setExerciseRecords(await loadExerciseRecords(history));
      if (activeRoutines.length > 0) {
        setExpandedRoutineId(activeRoutines[0].id);
      }
    } catch (error) {
      console.error('Error loading routines:', error);
    }
  };

  const calculatedRoutines = useMemo(() => {
    return calculateAllRoutines(routines, exerciseRecords, weightUnit, workoutHistory);
  }, [routines, exerciseRecords, weightUnit, workoutHistory]);

  const routineProgressList = useMemo((): RoutineProgress[] => {
    return calculatedRoutines.map(routine => {
      const routineWorkouts = workoutHistory
        .filter(w => w.routineId === routine.id)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      const lastWorkout = routineWorkouts[routineWorkouts.length - 1];

      const exercises = routine.exercises.map((exercise): ExerciseProgress => {
        const history: number[] = [];
        let anyLoaded = false;
        for (const workout of routineWorkouts) {
          const ex = workout.exercises.find(e => e.id === exercise.exerciseId);
          const work = ex?.completedSets?.filter(s => s.completed && s.reps > 0 && s.isWarmup !== true) ?? [];
          if (work.length === 0) continue;
          const loaded = work.filter(s => s.weight > 0);
          if (loaded.length > 0) anyLoaded = true;
          // Bodyweight moves chart their best reps (no load to plot).
          history.push(loaded.length > 0 ? Math.max(...loaded.map(s => s.weight)) : Math.max(...work.map(s => s.reps)));
        }

        return {
          exerciseId: exercise.exerciseId,
          name: exercise.exerciseName,
          currentWeight: history.length > 0 ? history[history.length - 1] : exercise.workingWeight,
          startWeight: history[0] ?? 0,
          history,
          bodyweight: history.length > 0 && !anyLoaded,
          // Comes from the reactive engine's indicator (record-anchored).
          status: history.length === 0 ? 'new'
            : exercise.progression === 'decrease' ? 'declining'
            : exercise.progression === 'increase' ? 'improving'
            : 'stable',
        };
      });

      return {
        id: routine.id,
        name: routine.name,
        exercises,
        completions: routineWorkouts.length,
        lastWorkoutDate: lastWorkout ? new Date(lastWorkout.createdAt) : null,
      };
    });
  }, [calculatedRoutines, workoutHistory]);

  const allExercises = useMemo(
    () => routineProgressList.flatMap(r => r.exercises.map(e => ({ ...e, routineName: r.name, routineId: r.id }))),
    [routineProgressList],
  );

  // Working sets per muscle group; glutes fold into Legs, full-body lifts skipped.
  const muscleSets = useMemo(() => {
    const counts: Partial<Record<MuscleGroup, number>> = {};
    for (const workout of workoutHistory) {
      for (const ex of workout.exercises) {
        const sets = ex.completedSets?.filter(s => s.completed && s.weight > 0).length ?? 0;
        let muscle = getCatalogExercise(ex.id)?.primaryMuscles?.[0] as MuscleGroup | undefined;
        if (!sets || !muscle) continue;
        if (muscle === 'glutes') muscle = 'legs';
        counts[muscle] = (counts[muscle] ?? 0) + sets;
      }
    }
    return MUSCLES.map(m => ({ ...m, sets: counts[m.key] ?? 0 }));
  }, [workoutHistory]);
  const maxMuscleSets = Math.max(...muscleSets.map(m => m.sets));

  const toggleRoutine = (routineId: string) => {
    setExpandedRoutineId(prev => prev === routineId ? null : routineId);
    setExpandedExerciseId(null);
  };

  const toggleExercise = (rowKey: string) => {
    setExpandedExerciseId(prev => prev === rowKey ? null : rowKey);
  };

  const renderExercise = (exercise: ExerciseProgress, rowKey: string, index: number, routineName?: string) => {
    const { history } = exercise;
    const gain = exercise.currentWeight - exercise.startWeight;
    const unit = exercise.bodyweight ? 'reps' : weightUnit;
    const logged = exercise.status !== 'new';

    return (
      <View key={rowKey}>
        {index > 0 && <Divider />}
        <TouchableOpacity
          style={styles.exercise}
          onPress={() => toggleExercise(rowKey)}
          disabled={!logged}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <View style={styles.flex}>
            <Text variant="body" tone="primary">{exercise.name}</Text>
            <Text variant="meta" tone="muted">
              {routineName ? `${routineName} · ` : ''}{STATUS[exercise.status]}
            </Text>
          </View>
          {logged && (
            <View style={styles.weight}>
              <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>
                {exercise.currentWeight} <Text variant="meta" tone="muted">{unit}</Text>
              </Text>
              {gain !== 0 && (
                <Text variant="meta" weight="medium" style={[styles.tabular, { color: gain > 0 ? trend.up : trend.down }]}>
                  {gain > 0 ? '+' : '−'}{Math.abs(gain)}
                </Text>
              )}
            </View>
          )}
        </TouchableOpacity>
        {logged && expandedExerciseId === rowKey && (
          <View style={styles.history}>
            {history.length > 1 && <HistoryLine data={history} color={ink.secondary} />}
            <Text variant="meta" tone="muted">
              {history.length > 1
                ? `${exercise.startWeight} to ${exercise.currentWeight} ${unit} over ${plural(history.length, 'session')}`
                : 'One session so far. The trend starts with the next one.'}
            </Text>
          </View>
        )}
      </View>
    );
  };

  const filtered = statusFilter ? allExercises.filter(e => e.status === statusFilter) : [];

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Progress">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {routineProgressList.length === 0 ? (
          <EmptyState
            art={require('@/assets/achievements/strength.png')}
            title="No progress yet"
            subtitle="Finish a workout from a routine to see how its lifts are going."
          />
        ) : (
          <>
            <View style={styles.filters}>
              <StatusChip label="All" selected={!statusFilter} onPress={() => setStatusFilter(null)} />
              {FILTERS.map(f => {
                const n = allExercises.filter(e => e.status === f.key).length;
                return n > 0 ? (
                  <StatusChip key={f.key} label={`${f.label} ${n}`} selected={statusFilter === f.key} onPress={() => setStatusFilter(f.key)} />
                ) : null;
              })}
            </View>

            {statusFilter ? (
              <Card style={styles.list}>
                {filtered.map((e, i) => renderExercise(e, `${e.routineId}-${e.exerciseId}`, i, e.routineName))}
              </Card>
            ) : (
              routineProgressList.map(routine => {
                const isExpanded = expandedRoutineId === routine.id;
                const improving = routine.exercises.filter(e => e.status === 'improving').length;
                return (
                  <Card key={routine.id} style={styles.list}>
                    <TouchableOpacity
                      style={styles.routine}
                      onPress={() => toggleRoutine(routine.id)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isExpanded }}
                    >
                      <View style={styles.flex}>
                        <Text variant="emphasis" weight="semiBold" tone="primary">{routine.name}</Text>
                        <Text variant="meta" tone="muted">
                          {routine.lastWorkoutDate
                            ? `${plural(routine.completions, 'session')} · Last ${formatRelativeDate(routine.lastWorkoutDate)}`
                            : 'Not started yet'}
                        </Text>
                        {improving > 0 && (
                          <Text variant="meta" tone="muted">
                            {improving} of {plural(routine.exercises.length, 'lift')} improving
                          </Text>
                        )}
                      </View>
                      <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={ink.faint} />
                    </TouchableOpacity>
                    {isExpanded && routine.exercises.map((e, i) => renderExercise(e, `${routine.id}-${e.exerciseId}-${i}`, i))}
                  </Card>
                );
              })
            )}

            {!statusFilter && maxMuscleSets > 0 && (
              <View style={styles.muscles}>
                <SectionLabel>Sets by muscle, all time</SectionLabel>
                {muscleSets.map(m => (
                  <View key={m.key} style={styles.muscle}>
                    <Text variant="meta" tone="secondary" style={styles.muscleLabel}>{m.label}</Text>
                    <SoftBar progress={m.sets / maxMuscleSets} color={ink.secondary} style={styles.flex} />
                    <Text variant="meta" tone="muted" style={styles.muscleValue}>{m.sets > 0 ? m.sets : 'None'}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </ScreenModal>
  );
}

const CHART_W = 300;
const CHART_H = 64;
const CHART_PAD = 4;

function HistoryLine({ data, color }: { data: number[]; color: string }) {
  const min = Math.min(...data);
  const range = Math.max(...data) - min || 1;
  const points = data
    .map((v, i) => {
      const x = CHART_PAD + (i / (data.length - 1)) * (CHART_W - CHART_PAD * 2);
      const y = CHART_H - CHART_PAD - ((v - min) / range) * (CHART_H - CHART_PAD * 2);
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <Svg width="100%" height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`} preserveAspectRatio="none">
      <Polyline points={points} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  content: { paddingHorizontal: screenGutter, paddingVertical: space.lg },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
  list: { paddingVertical: space.xs },
  routine: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  weight: { alignItems: 'flex-end' },
  history: { gap: space.sm, paddingBottom: space.lg },
  muscles: { marginTop: space.section },
  muscle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
  muscleLabel: { width: 80 },
  muscleValue: { width: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
