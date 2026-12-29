import { SettingsRow } from '@/components/profile/SettingsList';
import { Text } from '@/components/Themed';
import StatusChip from '@/components/ui/StatusChip';
import { useUser } from '@/contexts/UserContext';
import { useSound } from '@/hooks/useSound';
import { space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { ALL_EQUIPMENT, EQUIPMENT_DISPLAY_LABELS } from '@/lib/workout/equipment';
import { Equipment } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function EquipmentFilterSection() {
  const { userProfile, updateProfile } = useUser();
  const { play: playSound } = useSound('pop');
  const selected = userProfile?.equipmentFilter?.includedEquipment || ALL_EQUIPMENT;
  const allSelected = selected.length === ALL_EQUIPMENT.length;

  const save = async (next: Equipment[]) => {
    // Keep at least one type selected.
    if (!userProfile || next.length === 0) return;
    playHapticFeedback('selection', false);
    playSound();
    try {
      await updateProfile({
        ...userProfile,
        age: userProfile.age || 28,
        equipmentFilter: {
          mode: next.length === ALL_EQUIPMENT.length ? 'all' : 'custom',
          includedEquipment: next,
        },
      });
    } catch (error) {
      console.error('Error updating equipment filter:', error);
    }
  };

  const toggle = (type: Equipment) =>
    save(selected.includes(type) ? selected.filter(e => e !== type) : [...selected, type]);

  const summary = allSelected
    ? 'All equipment'
    : selected.length === 1
      ? `${EQUIPMENT_DISPLAY_LABELS[selected[0]]} only`
      : `${selected.length} types`;

  return (
    <SettingsRow label="Available equipment" value={summary}>
      <Text variant="meta" tone="muted">Generated workouts only use what you select.</Text>
      <View style={styles.chips}>
        <StatusChip label="All" selected={allSelected} onPress={() => save(ALL_EQUIPMENT)} />
        {ALL_EQUIPMENT.map(type => (
          <StatusChip key={type} label={EQUIPMENT_DISPLAY_LABELS[type]} selected={selected.includes(type)} onPress={() => toggle(type)} />
        ))}
      </View>
    </SettingsRow>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
