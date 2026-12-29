import { SettingsRow, SettingsSwitch } from '@/components/profile/SettingsList';
import { Text } from '@/components/Themed';
import StatusButton from '@/components/ui/StatusButton';
import { userService } from '@/lib/services/userService';
import { storageService } from '@/lib/storage/storage';
import { formatOrdinal } from '@/lib/ui/profileHero';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { UserProgress } from '@/types';
import React, { useEffect, useState } from 'react';

interface Props {
  /** Called after each change is saved. */
  onPreferencesUpdate?: () => void;
}

/** Which lifts count toward strength and show on Home. Saves as you toggle. */
export default function LiftDisplayPreferencesSection({ onPreferencesUpdate }: Props) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [lifts, setLifts] = useState<UserProgress[]>([]);

  useEffect(() => {
    Promise.all([storageService.getLiftDisplayFilters(), userService.getAllFeaturedLifts()])
      .then(([filters, all]) => {
        setHidden(filters.hiddenLiftIds);
        setLifts(all);
      })
      .catch(error => console.error('Error loading lift display preferences:', error));
  }, []);

  if (lifts.length === 0) return null;

  const save = async (hiddenLiftIds: string[]) => {
    setHidden(hiddenLiftIds);
    try {
      await storageService.saveLiftDisplayFilters({ hiddenLiftIds });
      onPreferencesUpdate?.();
    } catch (error) {
      console.error('Error saving lift display preferences:', error);
    }
  };

  return (
    <SettingsRow label="Lifts shown" value={hidden.length === 0 ? 'All lifts' : `${hidden.length} hidden`}>
      <Text variant="meta" tone="muted">Hidden lifts do not count toward your overall strength.</Text>
      {lifts.map(lift => (
        <SettingsSwitch
          key={lift.workoutId}
          label={getCatalogExercise(lift.workoutId)?.name || lift.workoutId}
          description={
            lift.personalRecord > 0
              ? `${lift.strengthLevel} · ${formatOrdinal(lift.percentileRanking)} percentile`
              : 'Not logged yet'
          }
          value={!hidden.includes(lift.workoutId)}
          onChange={on => save(on ? hidden.filter(id => id !== lift.workoutId) : [...hidden, lift.workoutId])}
        />
      ))}
      {hidden.length > 0 ? (
        <StatusButton title="Show all" variant="secondary" size="small" onPress={() => save([])} />
      ) : null}
    </SettingsRow>
  );
}
