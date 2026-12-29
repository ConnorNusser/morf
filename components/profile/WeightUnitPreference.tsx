import { SettingsRow } from '@/components/profile/SettingsList';
import StatusSegmented from '@/components/ui/StatusSegmented';
import { useUser } from '@/contexts/UserContext';
import { useSound } from '@/hooks/useSound';
import { WeightUnit } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const UNITS: { key: WeightUnit; label: string }[] = [
  { key: 'lbs', label: 'lbs' },
  { key: 'kg', label: 'kg' },
];

export default function WeightUnitPreferenceSection() {
  const { userProfile, updateProfile } = useUser();
  const { play: playSound } = useSound('pop');
  const unit = userProfile?.weightUnitPreference || 'lbs';

  const change = async (next: WeightUnit) => {
    if (!userProfile || next === unit) return;
    playSound();
    try {
      await updateProfile({ ...userProfile, age: userProfile.age || 28, weightUnitPreference: next });
    } catch (error) {
      console.error('Error updating weight unit preference:', error);
    }
  };

  return (
    <SettingsRow
      label="Weight units"
      right={
        <View style={styles.toggle}>
          <StatusSegmented tabs={UNITS} active={unit} onChange={change} />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({ toggle: { width: 128 } });
