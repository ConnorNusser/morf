// Controlled number pad for editing one set's weight or reps: big gym-friendly keys, quick +/- increments, "Next" jumps weight → reps.
import Button from '@/components/Button';
import Keypad, { type KeypadKey } from '@/components/inputs/Keypad';
import { Text } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { radius, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, TouchableOpacity, View as RNView } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface NumberPadProps {
  visible: boolean;
  seedKey: string; // changes when the target field changes → reseed the buffer
  label: string; // "Weight" / "Reps"
  unit?: string; // shown after the value for weight
  value: number;
  allowDecimal: boolean;
  increments: number[]; // quick +/- chips, e.g. [-5, -2.5, 2.5, 5]
  hasNext: boolean;
  onChange: (n: number) => void;
  onLiveChange?: (n: number) => void; // fires on every keystroke, for live preview
  onNext: () => void;
  onDone: () => void; // final "Done" — commits and auto-completes the set
  onClose: () => void; // dismissed (backdrop / hardware back) — commits, no complete
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(parseFloat(n.toFixed(2)));
}

export default function NumberPad({ visible, seedKey, label, unit, value, allowDecimal, increments, hasNext, onChange, onLiveChange, onNext, onDone, onClose }: NumberPadProps) {
  const { currentTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [buffer, setBuffer] = useState(fmt(value));

  // Reseed only when the field changes (weight↔reps), NOT on mount: the useState initializer already seeds, and a mount-time reseed could land after the first keystroke and wipe it.
  const lastSeed = useRef(seedKey);
  useEffect(() => {
    if (lastSeed.current !== seedKey) {
      lastSeed.current = seedKey;
      setBuffer(fmt(value));
    }
  }, [seedKey, value]);

  // onChange commits on move-on (Next/Done/dismiss); onLiveChange reports every keystroke so the workout behind the pad mirrors targets live (persistence is debounced upstream).
  const flush = () => onChange(parseFloat(buffer) || 0);
  const commitBuffer = (next: string) => {
    setBuffer(next);
    onLiveChange?.(parseFloat(next) || 0);
  };

  const press = (key: KeypadKey) => {
    if (key === '.' && buffer.includes('.')) return;
    playHapticFeedback('light', false);
    if (key === 'back') commitBuffer(buffer.length > 1 ? buffer.slice(0, -1) : '0');
    else commitBuffer(buffer === '0' && key !== '.' ? key : buffer + key);
  };
  const bump = (delta: number) => {
    playHapticFeedback('light', false);
    commitBuffer(fmt(Math.max(0, (parseFloat(buffer) || 0) + delta)));
  };

  // Dismissing (backdrop / hardware back) keeps what was typed.
  const dismiss = () => { flush(); onClose(); };

  return (
    // animationType="none": the native slide (~300ms) eats the first touch, dropping the first digit tap; we slide with Reanimated (UI thread, doesn't block the JS touch handler) instead.
    <Modal visible={visible} transparent animationType="none" onRequestClose={dismiss}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={dismiss} />
      <Animated.View
        entering={SlideInDown.duration(220)}
        style={[styles.sheet, { backgroundColor: currentTheme.colors.surface, paddingBottom: insets.bottom + space.sm }]}
      >
        <RNView style={styles.readout}>
          <Text variant="meta" tone="secondary">{label}</Text>
          <Text variant="header" weight="bold" tone="primary" style={styles.value}>
            {buffer}{unit ? <Text variant="emphasis" tone="muted"> {unit}</Text> : null}
          </Text>
        </RNView>

        <RNView style={styles.bumpRow}>
          {increments.map(inc => (
            <TouchableOpacity
              key={inc}
              style={styles.bump}
              onPress={() => bump(inc)}
              activeOpacity={0.6}
              accessibilityRole="button"
            >
              <Text variant="body" weight="medium" tone="secondary">{inc > 0 ? `+${fmt(inc)}` : `−${fmt(-inc)}`}</Text>
            </TouchableOpacity>
          ))}
        </RNView>

        <Keypad onKey={press} allowDecimal={allowDecimal} />

        <Button
          title={hasNext ? 'Next: reps' : 'Done'}
          size="large"
          hapticType="medium"
          onPress={() => { flush(); if (hasNext) onNext(); else onDone(); }}
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // Same corners as BottomSheet.
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    gap: space.md,
  },
  readout: { alignItems: 'center' },
  value: { fontVariant: ['tabular-nums'] },
  bumpRow: { flexDirection: 'row', gap: space.sm },
  bump: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control },
});
