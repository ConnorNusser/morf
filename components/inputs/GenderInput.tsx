import { Text } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import { useTheme } from '@/contexts/ThemeContext';
import { Gender } from '@/lib/storage/userProfile';
import { statusAccent, surface } from '@/lib/ui/status';
import { radius, space, tint } from '@/lib/ui/tokens';
import React from 'react';
import { StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';

interface GenderInputProps {
  value: Gender;
  onChange: (gender: Gender) => void;
  style?: ViewStyle;
}

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer-not-to-say', label: 'Prefer not to say' },
];

export default function GenderInput({ value, onChange, style }: GenderInputProps) {
  const accent = statusAccent(useTheme().currentTheme);

  return (
    <View style={[styles.container, style]}>
      <SectionLabel>Gender</SectionLabel>
      <View style={styles.options}>
        {GENDER_OPTIONS.map(option => {
          const selected = value === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              style={[styles.option, selected && { backgroundColor: tint(accent) }]}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text variant="body" weight="medium" tone="primary" style={selected && { color: accent }}>
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: space.section },
  options: { gap: space.sm },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.raised,
  },
});
