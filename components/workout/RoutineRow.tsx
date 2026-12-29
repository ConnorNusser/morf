// One routine: name, "5 exercises", Start. Tapping the row opens its exercise
// list. Used by the Routines tab and the workout tab's routine picker.
import Button from '@/components/Button';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import { useTheme } from '@/contexts/ThemeContext';
import { formatRelativeDate } from '@/lib/ui/formatters';
import { plural } from '@/lib/ui/plural';
import { statusAccent } from '@/lib/ui/status';
import { space } from '@/lib/ui/tokens';
import { getProgressionColor } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { getExerciseAdherenceStatus, type AdherenceStatus } from '@/lib/workout/progressiveOverload';
import { CalculatedRoutine } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface RoutineRowProps {
  routine: CalculatedRoutine;
  expanded: boolean;
  onToggle: () => void;
  onStart: () => void;
  /** The next one to do: gets the solid Start button. */
  upNext?: boolean;
  /** Already trained this cycle. */
  done?: boolean;
  /** Hairline above (all but the first row). */
  separator?: boolean;
  /** Shown under the exercise list when expanded. */
  children?: React.ReactNode;
}

// How an exercise reads against the program's own prescription (not est 1RM).
const ADHERENCE: Record<AdherenceStatus, string> = {
  improving: 'Improving',
  holding: 'On track',
  easing: 'Easing back',
  new: 'Not logged yet',
};

const PROGRESSION_ICON = { increase: 'arrow-up', decrease: 'arrow-down', maintain: 'remove' } as const;

/** The two muscles a routine hits most, e.g. "Chest, back". */
function topMuscles(routine: CalculatedRoutine): string {
  const counts = new Map<string, number>();
  for (const exercise of routine.exercises || []) {
    for (const muscle of getCatalogExercise(exercise.exerciseId)?.primaryMuscles ?? []) {
      const key = muscle.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const label = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => m).join(', ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function RoutineRow({ routine, expanded, onToggle, onStart, upNext = false, done = false, separator = false, children }: RoutineRowProps) {
  const ink = useInk();
  const accent = statusAccent(useTheme().currentTheme);
  const muscles = useMemo(() => topMuscles(routine), [routine]);
  const exercises = routine.exercises || [];
  const paused = routine.isActive === false;

  const status = paused ? 'Paused' : done ? 'Done this cycle' : routine.lastUsed ? `Last done ${formatRelativeDate(routine.lastUsed)}` : null;

  return (
    <View>
      {separator && <Divider />}
      <TouchableOpacity
        style={styles.row}
        onPress={onToggle}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={routine.name}
      >
        <View style={styles.flex}>
          {upNext && <Text variant="meta" weight="semiBold" style={{ color: accent }}>Up next</Text>}
          <Text variant="body" weight="semiBold" tone={paused ? 'muted' : 'primary'} numberOfLines={2}>
            {routine.name}
          </Text>
          <Text variant="meta" tone="muted" numberOfLines={1}>
            {plural(exercises.length, 'exercise')}{muscles ? ` · ${muscles}` : ''}
          </Text>
          {status && (
            <View style={styles.status}>
              {done && !paused && <Ionicons name="checkmark" size={14} color={ink.secondary} />}
              <Text variant="meta" tone="muted">{status}</Text>
            </View>
          )}
        </View>
        <Button
          title="Start"
          size="small"
          variant={upNext ? 'primary' : 'secondary'}
          onPress={onStart}
          style={styles.start}
        />
      </TouchableOpacity>

      {expanded && (
        <View style={styles.expanded}>
          {exercises.map((exercise, i) => (
            <View key={`${exercise.exerciseId}-${i}`} style={styles.exercise}>
              <View style={styles.flex}>
                <Text variant="body" tone="primary" numberOfLines={2}>{exercise.exerciseName}</Text>
                <Text variant="meta" tone="muted">
                  {exercise.sets?.length || 0} × {exercise.sets?.[0]?.reps || 0} · {ADHERENCE[getExerciseAdherenceStatus(exercise)]}
                </Text>
              </View>
              {exercise.workingWeight > 0 && (
                <View style={styles.weight}>
                  <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>
                    {exercise.workingWeight} <Text variant="meta" tone="muted">{exercise.unit}</Text>
                  </Text>
                  <Ionicons
                    name={PROGRESSION_ICON[exercise.progression]}
                    size={14}
                    color={getProgressionColor(exercise.progression, ink.faint)}
                  />
                </View>
              )}
            </View>
          ))}
          {children}
        </View>
      )}
    </View>
  );
}

export default React.memo(RoutineRow);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  start: { minHeight: 44, minWidth: 72 },
  expanded: { paddingBottom: space.md },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  weight: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  tabular: { fontVariant: ['tabular-nums'] },
});
