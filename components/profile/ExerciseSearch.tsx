// Search field plus equipment chips, shared by the exercise library and the
// custom exercise list.
import TextField from '@/components/profile/TextField';
import StatusChip from '@/components/ui/StatusChip';
import { screenGutter, space } from '@/lib/ui/tokens';
import { ALL_EQUIPMENT, EQUIPMENT_LABELS, formatEquipmentLabel } from '@/lib/workout/equipment';
import { Equipment, Exercise } from '@/types';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

type EquipmentFilter = Equipment | 'all';

const FILTERS: { value: EquipmentFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...ALL_EQUIPMENT.map(value => ({ value, label: EQUIPMENT_LABELS[value] })),
];

/** "Barbell · chest, triceps". */
export const exerciseDetail = (exercise: Exercise): string =>
  [
    exercise.equipment?.[0] ? formatEquipmentLabel(exercise.equipment[0]) : null,
    exercise.primaryMuscles?.join(', '),
  ].filter(Boolean).join(' · ');

export function useExerciseSearch<T extends Exercise>(exercises: T[]) {
  const [query, setQuery] = useState('');
  const [equipment, setEquipment] = useState<EquipmentFilter>('all');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter(ex => {
      if (equipment !== 'all' && !ex.equipment?.includes(equipment)) return false;
      if (!q) return true;
      return [ex.name, ex.id, ex.category, ...(ex.primaryMuscles ?? []), ...(ex.equipment ?? [])]
        .some(field => field?.toLowerCase().includes(q));
    });
  }, [exercises, query, equipment]);

  const reset = () => {
    setQuery('');
    setEquipment('all');
  };

  return { query, setQuery, equipment, setEquipment, results, reset };
}

type Props = Pick<ReturnType<typeof useExerciseSearch>, 'query' | 'setQuery' | 'equipment' | 'setEquipment'>;

export default function ExerciseSearch({ query, setQuery, equipment, setEquipment }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.search}>
        <TextField
          icon="search"
          placeholder="Search by name, muscle or equipment"
          value={query}
          onChangeText={setQuery}
          clearable
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
        {FILTERS.map(f => (
          <StatusChip key={f.value} label={f.label} selected={equipment === f.value} onPress={() => setEquipment(f.value)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md, paddingVertical: space.md },
  search: { paddingHorizontal: screenGutter },
  chips: { gap: space.sm, paddingHorizontal: screenGutter },
});
