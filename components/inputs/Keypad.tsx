// Digit grid shared by the set editor (NumberPad) and the profile number keyboard.
import { Text, useInk } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

/** A digit, "." or "back". */
export type KeypadKey = string;

const ROWS: KeypadKey[][] = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'back']];

// Module scope on purpose: defined inside a component it would get a fresh
// identity each render, remounting every key per keystroke and dropping touches.
function Key({ id, onKey }: { id: KeypadKey; onKey: (key: KeypadKey) => void }) {
  const ink = useInk();
  return (
    <TouchableOpacity
      style={[styles.key, styles.fill]}
      onPress={() => onKey(id)}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={id === 'back' ? 'Delete' : id}
    >
      {id === 'back' ? (
        <Ionicons name="backspace-outline" size={24} color={ink.primary} />
      ) : (
        <Text variant="heading" weight="medium" tone="primary">{id}</Text>
      )}
    </TouchableOpacity>
  );
}

export default function Keypad({ onKey, allowDecimal }: { onKey: (key: KeypadKey) => void; allowDecimal: boolean }) {
  return (
    <View style={styles.grid}>
      {ROWS.map(row => (
        <View key={row[0]} style={styles.row}>
          {row.map(id => (id === '.' && !allowDecimal ? <View key={id} style={styles.key} /> : <Key key={id} id={id} onKey={onKey} />))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  key: { flex: 1, height: 52, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  fill: { backgroundColor: surface.raised },
});
