// Your ranked lifts: best e1RM and its strength letter. Tapping a lift opens
// its history.
import ExerciseHistoryModal from '@/components/history/ExerciseHistoryModal';
import { Text } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import StatRow from '@/components/ui/StatRow';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useUser } from '@/contexts/UserContext';
import { getTierColor, StrengthTier } from '@/lib/data/strengthStandards';
import { buildExerciseStats } from '@/lib/history/exerciseStats';
import { userService } from '@/lib/services/userService';
import { storageService } from '@/lib/storage/storage';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { convertWeight, ExerciseWithMax, UserProgress, WeightUnit } from '@/types';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';

const MAX_LIFTS = 5;

const liftName = (id: string) => (getExercise(id)?.name ?? id).replace(/\s*\([^)]*\)\s*$/, '').trim();

/** `version` changes when the lift visibility settings do, to reload the list. */
export default function ProfileStatSheet({ version }: { version: number }) {
  const { userProfile } = useUser();
  const { customExercises } = useCustomExercises();
  const unit: WeightUnit = userProfile?.weightUnitPreference || 'lbs';
  const [lifts, setLifts] = useState<UserProgress[] | null>(null);
  const [selected, setSelected] = useState<ExerciseWithMax | null>(null);

  const load = useCallback(() => {
    let active = true;
    Promise.all([userService.getAllFeaturedLifts(), storageService.getLiftDisplayFilters()])
      .then(([all, filters]) => {
        if (!active) return;
        setLifts(all.filter(l => !filters.hiddenLiftIds.includes(l.workoutId) && l.personalRecord > 0).slice(0, MAX_LIFTS));
      })
      .catch(error => console.error('Error loading profile lifts:', error));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version is the reload trigger
  }, [version]);

  useFocusEffect(load);

  const openLift = async (id: string) => {
    const history = await storageService.getWorkoutHistory();
    const stats = buildExerciseStats(history, customExercises, unit).find(e => e.id === id);
    if (stats) setSelected(stats);
  };

  if (!lifts) return null;

  return (
    <View>
      <SectionLabel>Lifts</SectionLabel>
      {lifts.map(l => (
        <StatRow
          key={l.workoutId}
          label={liftName(l.workoutId)}
          value={`${Math.round(convertWeight(l.personalRecord, 'lbs', unit))} ${unit}`}
          mark={l.strengthLevel}
          markColor={getTierColor(l.strengthLevel as StrengthTier)}
          onPress={() => openLift(l.workoutId)}
        />
      ))}
      {lifts.length === 0 ? (
        <Text variant="body" tone="muted">Not logged yet. Your ranked lifts show up here.</Text>
      ) : null}
      <ExerciseHistoryModal exercise={selected} weightUnit={unit} onClose={() => setSelected(null)} />
    </View>
  );
}
