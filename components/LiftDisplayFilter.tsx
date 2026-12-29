// Heading for the lift list, with a control that shows or hides each lift.
import { Text, useInk } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusChip from '@/components/ui/StatusChip';
import { useExpandToggle } from '@/hooks/useExpandToggle';
import { useSound } from '@/hooks/useSound';
import { storageService } from '@/lib/storage/storage';
import { space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { LiftDisplayFilters, UserProgress } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface LiftDisplayFilterProps {
  title: string;
  availableLifts: UserProgress[];
  filters: LiftDisplayFilters;
  onFiltersChanged: (filters: LiftDisplayFilters) => void;
}

export default function LiftDisplayFilter({ title, availableLifts, filters, onFiltersChanged }: LiftDisplayFilterProps) {
  const ink = useInk();
  const { play: playSound } = useSound('pop');
  const [isExpanded, toggleExpanded] = useExpandToggle();

  const isHidden = (id: string) => filters.hiddenLiftIds.includes(id);
  const total = availableLifts.length;
  const shown = availableLifts.filter(l => !isHidden(l.workoutId)).length;

  const toggleLift = async (id: string) => {
    playHapticFeedback('selection', false);
    playSound();
    const hiddenLiftIds = isHidden(id)
      ? filters.hiddenLiftIds.filter(h => h !== id)
      : [...filters.hiddenLiftIds, id];
    const next = { ...filters, hiddenLiftIds };
    try {
      await storageService.saveLiftDisplayFilters(next);
      onFiltersChanged(next);
    } catch (error) {
      console.error('Error updating lift visibility:', error);
    }
  };

  return (
    <View>
      <View style={styles.header}>
        <SectionLabel style={styles.title}>{title}</SectionLabel>
        {total > 0 ? (
          <TouchableOpacity
            style={styles.toggle}
            onPress={toggleExpanded}
            activeOpacity={0.7}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Choose which lifts to show"
          >
            <Text variant="meta" tone="muted">
              {shown === total ? 'Filter' : `${shown} of ${total} shown`}
            </Text>
            <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={ink.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {isExpanded && (
        <View style={styles.chips}>
          {availableLifts.map(({ workoutId }) => (
            <StatusChip
              key={workoutId}
              label={getCatalogExercise(workoutId)?.name || workoutId}
              selected={!isHidden(workoutId)}
              onPress={() => toggleLift(workoutId)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { marginBottom: 0 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingVertical: space.md },
});
