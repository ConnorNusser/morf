import { useInk } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, TextInput, TouchableOpacity, View, ViewStyle } from 'react-native';

interface SearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}

export default function SearchField({ value, onChangeText, placeholder, autoFocus, style }: SearchFieldProps) {
  const ink = useInk();
  return (
    <View style={[styles.field, style]}>
      <Ionicons name="search" size={18} color={ink.faint} />
      <TextInput
        style={[styles.input, { color: ink.primary }]}
        placeholder={placeholder}
        placeholderTextColor={ink.faint}
        value={value}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChangeText('')} hitSlop={14} accessibilityRole="button" accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={ink.faint} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  input: { flex: 1, fontSize: type.body, paddingVertical: 0 },
});
