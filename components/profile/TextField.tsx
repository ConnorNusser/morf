// Single-line input used across Profile: an optional leading icon or prefix,
// the text, and an optional trailing slot (status icon, spinner, clear).
import { Text, useInk } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';

interface Props extends TextInputProps {
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  prefix?: string;
  right?: React.ReactNode;
  /** Shows a clear button while there is text. */
  clearable?: boolean;
}

export default function TextField({ icon, iconColor, prefix, right, clearable, ...input }: Props) {
  const ink = useInk();
  return (
    <View style={styles.field}>
      {icon ? <Ionicons name={icon} size={18} color={iconColor ?? ink.muted} /> : null}
      {prefix ? <Text variant="body" tone="muted">{prefix}</Text> : null}
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={ink.faint}
        {...input}
        style={[styles.input, { color: ink.primary }]}
      />
      {right}
      {clearable && input.value ? (
        <TouchableOpacity onPress={() => input.onChangeText?.('')} hitSlop={12} accessibilityLabel="Clear">
          <Ionicons name="close-circle" size={18} color={ink.muted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  input: { flex: 1, fontSize: type.body, paddingVertical: space.md },
});
