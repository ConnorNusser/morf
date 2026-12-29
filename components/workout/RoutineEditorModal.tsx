import { useAlert } from '@/components/CustomAlert';
import Button from '@/components/Button';
import Card from '@/components/Card';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import ModalFooter from '@/components/workout/ModalFooter';
import SearchField from '@/components/workout/SearchField';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useTheme } from '@/contexts/ThemeContext';
import { storageService } from '@/lib/storage/storage';
import { plural } from '@/lib/ui/plural';
import { surface } from '@/lib/ui/status';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import { EXERCISE_CATALOG } from '@/lib/workout/exerciseCatalog';
import { CustomExercise, Routine, RoutineExercise, RoutineSet, Exercise } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View as RNView,
} from 'react-native';

interface RoutineEditorModalProps {
  visible: boolean;
  routine?: Routine | null;
  // When set (no `routine` supplied), creates a new day inside this program.
  programId?: string | null;
  onClose: () => void;
  onSave: () => void;
}

interface ExercisePickerProps {
  visible: boolean;
  onSelect: (exercises: Exercise[]) => void;
  onClose: () => void;
  excludeIds?: string[];
  customExercises?: CustomExercise[];
}

const ExercisePicker: React.FC<ExercisePickerProps> = ({
  visible,
  onSelect,
  onClose,
  excludeIds = [],
  customExercises = [],
}) => {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      setSelectedIds(new Set());
      setSearchQuery('');
    }
  }, [visible]);

  const allExercises = useMemo(() => {
    const combined: Exercise[] = [
      ...EXERCISE_CATALOG,
      ...customExercises.map(ce => ({
        ...ce,
        isCustom: true as const,
      })),
    ];
    return combined.filter(e => !excludeIds.includes(e.id));
  }, [excludeIds, customExercises]);

  const filteredExercises = useMemo(() => {
    if (!searchQuery.trim()) return allExercises.slice(0, 50);
    const query = searchQuery.toLowerCase();
    return allExercises.filter(e =>
      e.name.toLowerCase().includes(query) ||
      e.primaryMuscles.some(m => m.toLowerCase().includes(query))
    ).slice(0, 50);
  }, [allExercises, searchQuery]);

  const toggleSelection = useCallback((exerciseId: string) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(exerciseId)) {
        newSet.delete(exerciseId);
      } else {
        newSet.add(exerciseId);
      }
      return newSet;
    });
  }, []);

  const handleDone = useCallback(() => {
    const selectedExercises = allExercises.filter(e => selectedIds.has(e.id));
    onSelect(selectedExercises);
    onClose();
  }, [selectedIds, allExercises, onSelect, onClose]);

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Add exercises">
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search exercises" autoFocus style={styles.search} />
        <FlatList
          data={filteredExercises}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ItemSeparatorComponent={Divider}
          renderItem={({ item }) => {
            const isSelected = selectedIds.has(item.id);
            return (
              <TouchableOpacity
                style={styles.exerciseItem}
                onPress={() => toggleSelection(item.id)}
                activeOpacity={0.6}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
              >
                <RNView style={styles.flex1}>
                  <Text variant="body" weight="medium" tone="primary">{item.name}</Text>
                  <Text variant="meta" tone="muted">{item.primaryMuscles.join(', ')}</Text>
                </RNView>
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={26}
                  color={isSelected ? currentTheme.colors.primary : ink.faint}
                />
              </TouchableOpacity>
            );
          }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.exerciseList}
        />
        <ModalFooter>
          <Button
            title={selectedIds.size > 0 ? `Add ${plural(selectedIds.size, 'exercise')}` : 'Add exercises'}
            onPress={handleDone}
            disabled={selectedIds.size === 0}
          />
        </ModalFooter>
      </KeyboardAvoidingView>
    </ScreenModal>
  );
};

const RoutineEditorModal: React.FC<RoutineEditorModalProps> = ({
  visible,
  routine,
  programId,
  onClose,
  onSave,
}) => {
  const ink = useInk();
  const { showAlert } = useAlert();
  const { customExercises } = useCustomExercises();
  const [name, setName] = useState('');
  const [exercises, setExercises] = useState<RoutineExercise[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [showExercisePicker, setShowExercisePicker] = useState(false);

  useEffect(() => {
    if (visible) {
      if (routine) {
        setName(routine.name);
        setExercises(routine.exercises);
      } else {
        setName('');
        setExercises([]);
      }
    }
  }, [visible, routine]);

  const handleAddExercises = useCallback((workouts: Exercise[]) => {
    const newExercises: RoutineExercise[] = workouts.map(workout => ({
      exerciseId: workout.id,
      exerciseName: workout.name,
      sets: [
        { reps: 10, isWarmup: true },
        { reps: 10 },
        { reps: 10 },
        { reps: 10 },
      ],
    }));
    setExercises(prev => [...prev, ...newExercises]);
    setShowExercisePicker(false);
  }, []);

  const handleRemoveExercise = useCallback((index: number) => {
    setExercises(prev => prev.filter((_, i) => i !== index));
  }, []);

  const handleAddSet = useCallback((exerciseIndex: number, isWarmup: boolean = false) => {
    setExercises(prev => prev.map((ex, i) => {
      if (i !== exerciseIndex) return ex;
      const lastSet = ex.sets[ex.sets.length - 1];
      const newSet: RoutineSet = { reps: lastSet?.reps || 10, isWarmup };
      return { ...ex, sets: [...ex.sets, newSet] };
    }));
  }, []);

  const handleRemoveSet = useCallback((exerciseIndex: number, setIndex: number) => {
    setExercises(prev => prev.map((ex, i) => {
      if (i !== exerciseIndex) return ex;
      if (ex.sets.length <= 1) return ex; // Keep at least one set
      return { ...ex, sets: ex.sets.filter((_, si) => si !== setIndex) };
    }));
  }, []);

  const handleUpdateSet = useCallback((exerciseIndex: number, setIndex: number, updates: Partial<RoutineSet>) => {
    setExercises(prev => prev.map((ex, i) => {
      if (i !== exerciseIndex) return ex;
      return {
        ...ex,
        sets: ex.sets.map((set, si) => si === setIndex ? { ...set, ...updates } : set),
      };
    }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      showAlert({
        title: 'Name required',
        message: 'Please enter a name for your routine.',
        type: 'warning',
      });
      return;
    }

    if (exercises.length === 0) {
      showAlert({
        title: 'Exercises required',
        message: 'Please add at least one exercise to your routine.',
        type: 'warning',
      });
      return;
    }

    setIsSaving(true);

    try {
      const routineToSave: Routine = {
        // Preserve original fields so editing a program day keeps its program link + progression.
        ...(routine ?? {}),
        id: routine?.id || `routine_${Date.now()}`,
        name: name.trim(),
        exercises,
        createdAt: routine?.createdAt || new Date(),
        lastUsed: routine?.lastUsed,
      };

      // New routine + a target program → add it as a program day.
      if (!routine && programId) {
        await storageService.addProgramDay(programId, routineToSave);
      } else {
        await storageService.saveRoutine(routineToSave);
      }
      onSave();
      onClose();
    } catch (error) {
      console.error('Error saving routine:', error);
      showAlert({
        title: 'Could not save',
        message: 'The routine was not saved. Please try again.',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  }, [name, exercises, routine, programId, onSave, onClose, showAlert]);

  const handleClose = useCallback(() => {
    if (name.trim() || exercises.length > 0) {
      showAlert({
        title: 'Discard changes?',
        message: 'Your unsaved changes will be lost.',
        type: 'confirm',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: onClose },
        ],
      });
    } else {
      onClose();
    }
  }, [name, exercises.length, onClose, showAlert]);

  const getExerciseName = useCallback((exercise: RoutineExercise) => {
    if (exercise.exerciseName) return exercise.exerciseName;
    const workout = EXERCISE_CATALOG.find(w => w.id === exercise.exerciseId);
    return workout?.name || exercise.exerciseId;
  }, []);

  const excludeIds = useMemo(() => exercises.map(e => e.exerciseId), [exercises]);

  return (
    <ScreenModal visible={visible} onClose={handleClose} title={routine ? 'Edit routine' : programId ? 'New day' : 'New routine'}>
      <KeyboardAvoidingView style={styles.flex1} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <RNView>
            <SectionLabel>Name</SectionLabel>
            <TextInput
              style={[styles.nameInput, { color: ink.primary }]}
              value={name}
              onChangeText={setName}
              placeholder="Push day"
              placeholderTextColor={ink.faint}
            />
          </RNView>

          {exercises.map((exercise, exerciseIndex) => (
            <Card key={`${exercise.exerciseId}-${exerciseIndex}`} style={styles.card}>
              <RNView style={styles.cardHeader}>
                <Text variant="emphasis" weight="semiBold" tone="primary" style={styles.flex1}>
                  {getExerciseName(exercise)}
                </Text>
                <TouchableOpacity
                  style={styles.iconTap}
                  onPress={() => handleRemoveExercise(exerciseIndex)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${getExerciseName(exercise)}`}
                >
                  <Ionicons name="trash-outline" size={20} color={ink.muted} />
                </TouchableOpacity>
              </RNView>

              {exercise.sets.map((set, setIndex) => {
                const setReps = (reps: number) => handleUpdateSet(exerciseIndex, setIndex, { reps: Math.max(1, reps) });
                const onlySet = exercise.sets.length <= 1;
                return (
                  <RNView key={setIndex} style={styles.setRow}>
                    {/* Tapping the set type switches it between working and warm-up. */}
                    <TouchableOpacity
                      style={styles.setType}
                      onPress={() => handleUpdateSet(exerciseIndex, setIndex, { isWarmup: !set.isWarmup })}
                      accessibilityRole="button"
                      accessibilityHint="Switches between a working set and a warm-up"
                    >
                      <Text variant="body" tone={set.isWarmup ? 'muted' : 'primary'}>{set.isWarmup ? 'Warm-up' : `Set ${setIndex + 1}`}</Text>
                      <Ionicons name="swap-vertical" size={14} color={ink.faint} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.stepper} onPress={() => setReps(set.reps - 1)} accessibilityRole="button" accessibilityLabel="One rep fewer">
                      <Ionicons name="remove" size={18} color={ink.primary} />
                    </TouchableOpacity>
                    <Text variant="body" weight="semiBold" tone="primary" style={styles.reps}>
                      {set.reps} <Text variant="meta" tone="muted">reps</Text>
                    </Text>
                    <TouchableOpacity style={styles.stepper} onPress={() => setReps(set.reps + 1)} accessibilityRole="button" accessibilityLabel="One rep more">
                      <Ionicons name="add" size={18} color={ink.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeSet}
                      onPress={() => handleRemoveSet(exerciseIndex, setIndex)}
                      disabled={onlySet}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove set ${setIndex + 1}`}
                    >
                      <Ionicons name="close" size={18} color={onlySet ? ink.ghost : ink.faint} />
                    </TouchableOpacity>
                  </RNView>
                );
              })}

              <RNView style={styles.addSetRow}>
                <Button title="Add set" size="small" variant="secondary" onPress={() => handleAddSet(exerciseIndex, false)} style={styles.addSet} />
                <Button title="Add warm-up" size="small" variant="secondary" onPress={() => handleAddSet(exerciseIndex, true)} style={styles.addSet} />
              </RNView>
            </Card>
          ))}

          <Button title={exercises.length ? 'Add more exercises' : 'Add exercises'} icon="add" variant="secondary" onPress={() => setShowExercisePicker(true)} />
        </ScrollView>
        <ModalFooter>
          <Button title="Save routine" onPress={handleSave} disabled={isSaving} />
        </ModalFooter>
      </KeyboardAvoidingView>

      <ExercisePicker
        visible={showExercisePicker}
        onSelect={handleAddExercises}
        onClose={() => setShowExercisePicker(false)}
        excludeIds={excludeIds}
        customExercises={customExercises}
      />
    </ScreenModal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  content: { padding: screenGutter, gap: space.lg },
  nameInput: {
    minHeight: 52,
    borderRadius: radius.control,
    paddingHorizontal: space.lg,
    backgroundColor: surface.card,
    fontSize: type.body,
  },
  card: { marginVertical: 0 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  iconTap: { width: 44, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs },
  setType: { flex: 1, height: 44, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  stepper: {
    width: 44,
    height: 44,
    borderRadius: radius.control,
    backgroundColor: surface.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reps: { minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
  removeSet: { width: 32, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  addSetRow: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  addSet: { flex: 1, minHeight: 44 },
  search: { marginHorizontal: screenGutter, marginVertical: space.md },
  exerciseList: { paddingHorizontal: screenGutter, paddingBottom: space.section },
  exerciseItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});

export default RoutineEditorModal;
