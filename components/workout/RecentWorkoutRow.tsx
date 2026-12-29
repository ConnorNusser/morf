import { Text, useInk } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout } from '@/types';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface RecentWorkoutRowProps {
  workout: LoggedWorkout;
  onPress: () => void;
  /** Draw a hairline above the row (for all but the first in a list). */
  separator?: boolean;
  /** How many exercises to name before "+2 more". */
  maxExercises?: number;
}

const dateLabel = (value: Date | string): string =>
  new Date(value).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

// "Repeat a past session" row, shared by the Workout tab's recent list and Home's Today card.
function RecentWorkoutRow({ workout, onPress, separator = false, maxExercises = 3 }: RecentWorkoutRowProps) {
  const ink = useInk();
  const names = (workout.exercises || []).map(e => getExercise(e.id)?.name || e.id);
  const hidden = names.length - maxExercises;

  return (
    <TouchableOpacity
      style={[styles.row, separator && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.hairline }]}
      activeOpacity={0.6}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Repeat workout from ${dateLabel(workout.createdAt)}`}
    >
      <View style={styles.text}>
        <Text variant="body" weight="semiBold" tone="primary">{dateLabel(workout.createdAt)}</Text>
        {names.length > 0 && (
          <Text variant="meta" tone="muted">
            {names.slice(0, maxExercises).join(', ')}{hidden > 0 ? ` +${hidden} more` : ''}
          </Text>
        )}
      </View>
      <View style={styles.repeat}>
        <Text variant="meta" tone="primary" weight="semiBold">Repeat</Text>
      </View>
    </TouchableOpacity>
  );
}

export default React.memo(RecentWorkoutRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  text: { flex: 1, gap: space.xs / 2 },
  repeat: {
    minHeight: 36,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderRadius: radius.control,
    backgroundColor: surface.raised,
  },
});
