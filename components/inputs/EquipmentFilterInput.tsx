import Button from '@/components/Button';
import { Text, useInk } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { statusAccent, surface } from '@/lib/ui/status';
import { radius, space, tint } from '@/lib/ui/tokens';
import { Equipment } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';

interface EquipmentFilterInputProps {
  value: Equipment[];
  onChange: (equipment: Equipment[]) => void;
  style?: ViewStyle;
}

const EQUIPMENT_OPTIONS: { type: Equipment; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { type: 'barbell', label: 'Barbell', icon: 'barbell-outline' },
  { type: 'dumbbell', label: 'Dumbbells', icon: 'fitness-outline' },
  { type: 'machine', label: 'Machines', icon: 'cog-outline' },
  { type: 'smith-machine', label: 'Smith machine', icon: 'apps-outline' },
  { type: 'cable', label: 'Cables', icon: 'git-branch-outline' },
  { type: 'kettlebell', label: 'Kettlebell', icon: 'ellipse-outline' },
  { type: 'bodyweight', label: 'Bodyweight', icon: 'body-outline' },
];

export default function EquipmentFilterInput({ value, onChange, style }: EquipmentFilterInputProps) {
  const ink = useInk();
  const accent = statusAccent(useTheme().currentTheme);

  const toggleEquipment = (equipment: Equipment) => {
    if (value.includes(equipment)) {
      // Keep at least one selected
      if (value.length > 1) {
        onChange(value.filter(e => e !== equipment));
      }
    } else {
      onChange([...value, equipment]);
    }
  };

  const selectAll = () => {
    onChange(EQUIPMENT_OPTIONS.map(e => e.type));
  };

  const allSelected = value.length === EQUIPMENT_OPTIONS.length;

  return (
    <View style={[styles.container, style]}>
      {EQUIPMENT_OPTIONS.map(equipment => {
        const selected = value.includes(equipment.type);
        return (
          <TouchableOpacity
            key={equipment.type}
            style={[styles.option, selected && { backgroundColor: tint(accent) }]}
            onPress={() => toggleEquipment(equipment.type)}
            activeOpacity={0.7}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selected }}
          >
            <Ionicons name={equipment.icon} size={20} color={selected ? accent : ink.secondary} />
            <Text variant="body" weight="medium" tone="primary" style={styles.label}>{equipment.label}</Text>
            {selected && <Ionicons name="checkmark" size={20} color={accent} />}
          </TouchableOpacity>
        );
      })}
      {!allSelected && <Button title="Select all" variant="secondary" onPress={selectAll} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: space.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  label: { flex: 1 },
});
