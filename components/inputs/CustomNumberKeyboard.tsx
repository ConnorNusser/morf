// Number entry sheet for profile fields (height, weight).
import Button from '@/components/Button';
import { Text } from '@/components/Themed';
import Keypad, { type KeypadKey } from '@/components/inputs/Keypad';
import { useTheme } from '@/contexts/ThemeContext';
import { space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import React from 'react';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface CustomNumberKeyboardProps {
  visible: boolean;
  value: string;
  onValueChange: (value: string) => void;
  onDone: () => void;
  onCancel: () => void;
  placeholder?: string;
  maxLength?: number;
  allowDecimal?: boolean;
  title?: string;
}

export default function CustomNumberKeyboard({
  visible,
  value,
  onValueChange,
  onDone,
  onCancel,
  placeholder = "0",
  maxLength = 6,
  allowDecimal = true,
  title = "Enter a value",
}: CustomNumberKeyboardProps) {
  const { currentTheme } = useTheme();
  const insets = useSafeAreaInsets();

  const handleKeyPress = (key: KeypadKey) => {
    if (key === 'back') {
      onValueChange(value.slice(0, -1));
      playHapticFeedback('medium', false);
      return;
    }

    if (key === '.' && (!allowDecimal || value.includes('.'))) {
      return;
    }

    if (value.length >= maxLength) {
      return;
    }

    if (key === '0' && value === '0') {
      return;
    }

    // Replace leading zero with typed digit, but keep it before a decimal point
    if (value === '0' && key !== '.') {
      onValueChange(key);
      playHapticFeedback('light', false);
      return;
    }

    onValueChange(value + key);
    playHapticFeedback('light', false);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      {/* box-none lets taps pass through to the content above the keyboard */}
      <View style={styles.flex} pointerEvents="box-none" />
      <View style={[styles.sheet, { backgroundColor: currentTheme.colors.surface, paddingBottom: insets.bottom + space.sm }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onCancel} style={styles.side} hitSlop={12} accessibilityRole="button">
            <Text variant="body" tone="secondary">Cancel</Text>
          </TouchableOpacity>
          <Text variant="body" weight="semiBold" tone="primary">{title}</Text>
          <View style={styles.side} />
        </View>
        <Text variant="header" weight="bold" tone={value ? 'primary' : 'faint'} style={styles.value}>
          {value || placeholder}
        </Text>
        <Keypad onKey={handleKeyPress} allowDecimal={allowDecimal} />
        <Button title="Done" size="large" onPress={onDone} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: {
    // Same corners as BottomSheet.
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: 64 },
  value: { textAlign: 'center', fontVariant: ['tabular-nums'] },
});
