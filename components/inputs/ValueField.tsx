// Tappable number box with its unit; opens the number keyboard.
import { Text } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';

interface ValueFieldProps {
  value: string;
  unit: string;
  onPress: () => void;
}

export default function ValueField({ value, unit, onPress }: ValueFieldProps) {
  return (
    <TouchableOpacity
      style={styles.field}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${unit}`}
    >
      <Text variant="emphasis" weight="semiBold" tone="primary" style={styles.value}>
        {value} <Text variant="body" weight="regular" tone="muted">{unit}</Text>
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.raised,
  },
  value: { fontVariant: ['tabular-nums'] },
});
