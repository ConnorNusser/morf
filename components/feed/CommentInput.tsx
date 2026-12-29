// The comment field and its send button.
import { useInk } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { readableInkOn } from '@/lib/ui/contrast';
import { statusAccent, surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

interface CommentInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  autoFocus?: boolean;
}

export default function CommentInput({ value, onChangeText, onSubmit, submitting, autoFocus }: CommentInputProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const accent = statusAccent(currentTheme);
  const canSend = value.trim().length > 0 && !submitting;

  return (
    <View style={styles.field}>
      <TextInput
        style={[styles.input, { color: ink.primary }]}
        placeholder="Add a comment"
        placeholderTextColor={ink.faint}
        value={value}
        onChangeText={onChangeText}
        multiline
        maxLength={500}
        editable={!submitting}
        autoFocus={autoFocus}
      />
      <TouchableOpacity
        style={[styles.send, canSend && { backgroundColor: accent }]}
        onPress={onSubmit}
        disabled={!canSend}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Send comment"
      >
        {submitting ? (
          <ActivityIndicator size="small" color={accent} />
        ) : (
          <Ionicons name="arrow-up" size={20} color={canSend ? readableInkOn(accent) : ink.muted} />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    borderRadius: radius.card,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    backgroundColor: surface.card,
  },
  input: { flex: 1, fontSize: type.body, maxHeight: 100, paddingVertical: space.sm },
  send: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
