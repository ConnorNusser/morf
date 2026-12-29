// Settings row that opens the custom exercise list: search, add, edit, delete.
import { useAlert } from '@/components/CustomAlert';
import IconButton from '@/components/IconButton';
import ExerciseSearch, { exerciseDetail, useExerciseSearch } from '@/components/profile/ExerciseSearch';
import { SettingsRow } from '@/components/profile/SettingsList';
import TextField from '@/components/profile/TextField';
import { Text, useInk } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import StatusButton from '@/components/ui/StatusButton';
import StatusChip from '@/components/ui/StatusChip';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useSound } from '@/hooks/useSound';
import { aiWorkoutGenerator } from '@/lib/ai/aiWorkoutGenerator';
import { layout } from '@/lib/ui/styles';
import { danger, screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { ALL_EQUIPMENT, EQUIPMENT_LABELS, formatEquipmentLabel } from '@/lib/workout/equipment';
import { CustomExercise, Equipment } from '@/types';
import React, { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

const generateFullExerciseName = (baseName: string, equipment: Equipment): string => {
  const trimmedName = baseName.trim();
  const titleCased = trimmedName
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  return `${titleCased} (${formatEquipmentLabel(equipment)})`;
};

const generateExerciseId = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

const extractBaseName = (fullName: string): string => fullName.replace(/\s*\([^)]+\)\s*$/, '').trim();

const countLabel = (n: number): string => `${n} custom ${n === 1 ? 'exercise' : 'exercises'}`;

interface ExerciseFormProps {
  name: string;
  setName: (v: string) => void;
  equipment: Equipment;
  setEquipment: (v: Equipment) => void;
  onCancel: () => void;
  onSave: () => void;
  saveLabel: string;
  saving?: boolean;
}

// Name and equipment, shared by add and edit.
function ExerciseForm({ name, setName, equipment, setEquipment, onCancel, onSave, saveLabel, saving = false }: ExerciseFormProps) {
  return (
    <View style={styles.form}>
      <TextField
        value={name}
        onChangeText={setName}
        placeholder="Exercise name"
        autoCapitalize="words"
        autoFocus
      />
      <View style={styles.chips}>
        {ALL_EQUIPMENT.map(value => (
          <StatusChip key={value} label={EQUIPMENT_LABELS[value]} selected={equipment === value} onPress={() => setEquipment(value)} />
        ))}
      </View>
      {name.trim() ? (
        <Text variant="meta" tone="muted">Saved as {generateFullExerciseName(name, equipment)}</Text>
      ) : null}
      <View style={styles.formActions}>
        <StatusButton title="Cancel" variant="secondary" onPress={onCancel} disabled={saving} style={layout.flex1} />
        <StatusButton title={saving ? 'Saving...' : saveLabel} onPress={onSave} disabled={!name.trim() || saving} style={layout.flex1} />
      </View>
    </View>
  );
}

export default function CustomExercisesSection() {
  const ink = useInk();
  const { showAlert } = useAlert();
  const { play: playSound } = useSound('pop');
  const { customExercises, addExercise, updateExercise, deleteExercise, clearAll, getByName } = useCustomExercises();
  const search = useExerciseSearch(customExercises);
  const [visible, setVisible] = useState(false);
  const [editingExercise, setEditingExercise] = useState<CustomExercise | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment>('machine');
  const [isGenerating, setIsGenerating] = useState(false);

  const closeForm = () => {
    Keyboard.dismiss();
    setIsAdding(false);
    setEditingExercise(null);
    setEditedName('');
    setSelectedEquipment('machine');
  };

  const openModal = () => {
    playHapticFeedback('selection', false);
    setVisible(true);
  };

  const closeModal = () => {
    setVisible(false);
    search.reset();
    closeForm();
  };

  const startEdit = (exercise: CustomExercise) => {
    playHapticFeedback('selection', false);
    setIsAdding(false);
    setEditingExercise(exercise);
    setEditedName(extractBaseName(exercise.name));
    setSelectedEquipment(exercise.equipment?.[0] ?? 'machine');
  };

  const startAdd = () => {
    playHapticFeedback('selection', false);
    closeForm();
    setIsAdding(true);
  };

  const handleSaveEdit = async () => {
    if (!editingExercise || !editedName.trim()) return;

    const fullName = generateFullExerciseName(editedName, selectedEquipment);
    const newId = generateExerciseId(fullName);

    try {
      playHapticFeedback('medium', false);
      playSound();

      const updatedExercise: CustomExercise = {
        ...editingExercise,
        id: newId,
        name: fullName,
        equipment: [selectedEquipment],
      };

      await updateExercise(editingExercise.id, updatedExercise);

      closeForm();
    } catch (error) {
      console.error('Error updating exercise:', error);
      showAlert({
        title: 'Could not update exercise',
        message: 'Please try again.',
        type: 'error',
      });
    }
  };

  const handleSaveAdd = async () => {
    if (!editedName.trim()) return;

    const fullName = generateFullExerciseName(editedName, selectedEquipment);

    try {
      const existingCustom = getByName(fullName);
      if (existingCustom) {
        showAlert({
          title: 'Exercise exists',
          message: `An exercise named "${fullName}" already exists.`,
          type: 'warning',
        });
        return;
      }

      setIsGenerating(true);
      playHapticFeedback('medium', false);
      playSound();

      const newExercise = await aiWorkoutGenerator.generateCustomExerciseMetadata(fullName);
      newExercise.equipment = [selectedEquipment];

      await addExercise(newExercise);

      closeForm();
    } catch (error) {
      console.error('Error adding exercise:', error);
      showAlert({
        title: 'Could not add exercise',
        message: 'Please try again.',
        type: 'error',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteExercise = (exercise: CustomExercise) => {
    showAlert({
      title: 'Delete exercise?',
      message: `"${exercise.name}" will no longer be suggested. Your workout history stays the same.`,
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              playHapticFeedback('medium', false);
              playSound();
              await deleteExercise(exercise.id);
            } catch (error) {
              console.error('Error deleting custom exercise:', error);
              showAlert({
                title: 'Could not delete exercise',
                message: 'Please try again.',
                type: 'error',
              });
            }
          }
        },
      ],
    });
  };

  const handleClearAll = () => {
    if (customExercises.length === 0) return;

    showAlert({
      title: 'Clear all custom exercises?',
      message: `This deletes ${countLabel(customExercises.length)}. It cannot be undone.`,
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all',
          style: 'destructive',
          onPress: async () => {
            try {
              playHapticFeedback('heavy', false);
              await clearAll();
            } catch (error) {
              console.error('Error clearing custom exercises:', error);
              showAlert({
                title: 'Could not clear exercises',
                message: 'Please try again.',
                type: 'error',
              });
            }
          }
        },
      ],
    });
  };

  const formProps = {
    name: editedName,
    setName: setEditedName,
    equipment: selectedEquipment,
    setEquipment: setSelectedEquipment,
    onCancel: closeForm,
  };
  const isFormOpen = isAdding || !!editingExercise;
  const isFiltered = !!search.query || search.equipment !== 'all';

  return (
    <>
      <SettingsRow
        label="Custom exercises"
        value={customExercises.length === 0 ? 'None yet' : countLabel(customExercises.length)}
        onPress={openModal}
      />
      <ScreenModal visible={visible} onClose={closeModal} title="Custom exercises">
        <KeyboardAvoidingView style={layout.flex1} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {customExercises.length > 0 ? <ExerciseSearch {...search} /> : null}
          <ScrollView
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            {isAdding ? <ExerciseForm {...formProps} onSave={handleSaveAdd} saveLabel="Add" saving={isGenerating} /> : null}

            {search.results.map(exercise =>
              editingExercise?.id === exercise.id ? (
                <ExerciseForm key={exercise.id} {...formProps} onSave={handleSaveEdit} saveLabel="Save" />
              ) : (
                <View key={exercise.id} style={[styles.item, { borderBottomColor: ink.hairline }]}>
                  <View style={styles.itemText}>
                    <Text variant="body" tone="primary">{exercise.name}</Text>
                    <Text variant="meta" tone="muted">{exerciseDetail(exercise)}</Text>
                  </View>
                  <IconButton icon="pencil" onPress={() => startEdit(exercise)} />
                  <IconButton icon="trash-outline" onPress={() => handleDeleteExercise(exercise)} />
                </View>
              ),
            )}

            {search.results.length === 0 && !isAdding ? (
              isFiltered ? (
                <EmptyState icon="search-outline" title="No exercises found" subtitle="Try a different search or equipment type." />
              ) : (
                <EmptyState
                  icon="barbell-outline"
                  title="No custom exercises yet"
                  subtitle="They are added when you log a new exercise, or you can add one here."
                />
              )
            ) : null}

            {customExercises.length > 0 && !isFiltered && !isFormOpen ? (
              <StatusButton title="Clear all" variant="secondary" color={danger} onPress={handleClearAll} style={styles.clear} />
            ) : null}
          </ScrollView>
          {!isFormOpen ? (
            <View style={styles.footer}>
              <StatusButton title="Add exercise" icon="add" onPress={startAdd} />
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </ScreenModal>
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: screenGutter, paddingBottom: space.section },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  itemText: { flex: 1, gap: space.xs / 2 },
  form: { gap: space.md, paddingVertical: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  formActions: { flexDirection: 'row', gap: space.md },
  clear: { marginTop: space.section },
  footer: { paddingHorizontal: screenGutter, paddingVertical: space.md },
});
