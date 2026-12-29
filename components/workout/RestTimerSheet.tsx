// Full-screen rest countdown. Dismissing never cancels the rest: the RestBar
// keeps counting.
import Button from '@/components/Button';
import SoftBar from '@/components/ui/SoftBar';
import TimerSheet from '@/components/workout/TimerSheet';
import { useTheme } from '@/contexts/ThemeContext';
import { statusAccent } from '@/lib/ui/status';
import { space } from '@/lib/ui/tokens';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

interface RestTimerSheetProps {
  visible: boolean;
  formatted: string;
  remaining: number;
  duration: number;
  onAdjust: (seconds: number) => void;
  onSkip: () => void;
  onClose: () => void;
}

export default function RestTimerSheet({
  visible,
  formatted,
  remaining,
  duration,
  onAdjust,
  onSkip,
  onClose,
}: RestTimerSheetProps) {
  const { currentTheme } = useTheme();

  // The rest finishing closes the sheet on its own.
  useEffect(() => {
    if (visible && remaining <= 0) onClose();
  }, [visible, remaining, onClose]);

  return (
    <TimerSheet
      visible={visible}
      label="Rest"
      clock={formatted}
      onClose={onClose}
      actions={
        // onSkip plays its own haptic.
        <Button title="Skip rest" size="large" onPress={() => { onSkip(); onClose(); }} />
      }
    >
      <SoftBar progress={duration > 0 ? remaining / duration : 0} color={statusAccent(currentTheme)} style={styles.bar} />
      <View style={styles.adjustRow}>
        <Button title="−15 sec" variant="secondary" hapticType="light" onPress={() => onAdjust(-15)} style={styles.adjust} />
        <Button title="+15 sec" variant="secondary" hapticType="light" onPress={() => onAdjust(15)} style={styles.adjust} />
      </View>
    </TimerSheet>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'stretch' },
  adjustRow: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  adjust: { flex: 1 },
});
