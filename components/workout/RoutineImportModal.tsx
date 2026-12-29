// Full-screen list of saved routines: pick one to start it.
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import RoutineRow from '@/components/workout/RoutineRow';
import SearchField from '@/components/workout/SearchField';
import { useUser } from '@/contexts/UserContext';
import { storageService } from '@/lib/storage/storage';
import { screenGutter, space } from '@/lib/ui/tokens';
import { loadExerciseRecords } from '@/lib/workout/exerciseRecordsStore';
import { calculateAllRoutines } from '@/lib/workout/progressiveOverload';
import { CalculatedRoutine, ExerciseRecord, LoggedWorkout, Routine, WeightUnit } from '@/types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

interface RoutineImportModalProps {
  visible: boolean;
  onClose: () => void;
  onImport: (routine: CalculatedRoutine) => void;
}

const RoutineImportModal: React.FC<RoutineImportModalProps> = ({
  visible,
  onClose,
  onImport,
}) => {
  const { userProfile } = useUser();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [exerciseRecords, setExerciseRecords] = useState<Record<string, ExerciseRecord>>({});
  const [workoutHistory, setWorkoutHistory] = useState<LoggedWorkout[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRoutineId, setExpandedRoutineId] = useState<string | null>(null);

  const weightUnit: WeightUnit = userProfile?.weightUnitPreference || 'lbs';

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
      const sorted = loadedRoutines.sort((a, b) => {
        if (a.lastUsed && b.lastUsed) {
          return b.lastUsed.getTime() - a.lastUsed.getTime();
        }
        if (a.lastUsed) return -1;
        if (b.lastUsed) return 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
      setRoutines(sorted);
      setWorkoutHistory(history);
      setExerciseRecords(await loadExerciseRecords(history));
    } catch (error) {
      console.error('Error loading routines:', error);
    }
  };

  const calculatedRoutines = useMemo(() => {
    return calculateAllRoutines(routines, exerciseRecords, weightUnit, workoutHistory);
  }, [routines, exerciseRecords, weightUnit, workoutHistory]);

  const filteredRoutines = useMemo(() => {
    if (!searchQuery.trim()) return calculatedRoutines;
    const query = searchQuery.toLowerCase();
    return calculatedRoutines.filter(r =>
      r.name.toLowerCase().includes(query) ||
      r.exercises?.some(e => e.exerciseName.toLowerCase().includes(query))
    );
  }, [calculatedRoutines, searchQuery]);

  const handleImport = useCallback((routine: CalculatedRoutine) => {
    // Don't stamp lastUsed here — recordDayTrained does it on finish; stamping at
    // start would mark the day done before any set was logged.
    // Pass the STRUCTURED routine, not serialized text — re-parsing text re-resolved
    // exercise names to the wrong equipment variant (e.g. OHP Machine → Barbell).
    onImport(routine);
    onClose();
  }, [onImport, onClose]);

  const toggleExpanded = useCallback((routineId: string) => {
    setExpandedRoutineId(prev => prev === routineId ? null : routineId);
  }, []);

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Start a routine">
      {routines.length > 0 && (
        <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search routines" style={styles.search} />
      )}
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {filteredRoutines.length > 0 ? (
          filteredRoutines.map((routine, i) => (
            <RoutineRow
              key={routine.id}
              routine={routine}
              separator={i > 0}
              expanded={expandedRoutineId === routine.id}
              onToggle={() => toggleExpanded(routine.id)}
              onStart={() => handleImport(routine)}
            />
          ))
        ) : (
          <EmptyState
            art={require('@/assets/achievements/scroll.png')}
            title={routines.length === 0 ? 'No routines yet' : 'No matching routines'}
            subtitle={routines.length === 0 ? 'Create one in the Routines tab.' : undefined}
          />
        )}
      </ScrollView>
    </ScreenModal>
  );
};

const styles = StyleSheet.create({
  search: { marginHorizontal: screenGutter, marginTop: space.md },
  content: { paddingHorizontal: screenGutter, paddingTop: space.sm, paddingBottom: space.section },
});

export default RoutineImportModal;
