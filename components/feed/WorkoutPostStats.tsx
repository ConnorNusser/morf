// The numbers that sum up a posted workout: time, sets, and volume (or the
// cardio equivalent). Unknown values are left out rather than shown as zero.
import Stat from '@/components/ui/Stat';
import { WorkoutSummary } from '@/lib/services/feedService';
import { formatDurationWords } from '@/lib/ui/formatters';
import { space } from '@/lib/ui/tokens';
import { formatDistance, formatDuration, formatVolumeNumber } from '@/lib/utils/utils';
import { WeightUnit } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

function statsFor(workout: WorkoutSummary, unit: WeightUnit) {
  const out: { label: string; value: string; unit?: string }[] = [];
  if (workout.duration_seconds > 0) out.push({ label: 'Time', value: formatDurationWords(workout.duration_seconds) });
  if (workout.set_count > 0) out.push({ label: 'Sets', value: String(workout.set_count) });
  if (workout.total_volume > 0) out.push({ label: 'Volume', value: formatVolumeNumber(workout.total_volume, unit), unit });
  else if (workout.total_distance_meters) out.push({ label: 'Distance', value: formatDistance(workout.total_distance_meters) });
  else if (workout.total_cardio_seconds) out.push({ label: 'Cardio', value: formatDuration(workout.total_cardio_seconds) });
  return out;
}

export default function WorkoutPostStats({ workout, weightUnit }: { workout: WorkoutSummary; weightUnit: WeightUnit }) {
  return (
    <View style={styles.row}>
      {statsFor(workout, weightUnit).map(s => (
        <Stat key={s.label} value={s.value} unit={s.unit} label={s.label} size="sm" style={styles.stat} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1 },
});
