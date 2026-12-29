// Full-screen workout clock: every timer verb in one place (pause/resume, start
// rest, restart).
import Button from '@/components/Button';
import { Text } from '@/components/Themed';
import TimerSheet from '@/components/workout/TimerSheet';
import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';

interface WorkoutClockSheetProps {
  visible: boolean;
  formatted: string;
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
  onStartRest: () => void;
  onRestart: () => void;
  onClose: () => void;
}

export default function WorkoutClockSheet({
  visible,
  formatted,
  isPaused,
  onPause,
  onResume,
  onStartRest,
  onRestart,
  onClose,
}: WorkoutClockSheetProps) {
  return (
    <TimerSheet
      visible={visible}
      label={isPaused ? 'Paused' : 'Workout time'}
      clock={formatted}
      dimmed={isPaused}
      onClose={onClose}
      actions={
        <>
          <Button
            title={isPaused ? 'Resume workout' : 'Pause workout'}
            size="large"
            hapticType="medium"
            onPress={isPaused ? onResume : onPause}
          />
          <Button
            title="Start rest"
            variant="secondary"
            hapticType="light"
            onPress={() => { onStartRest(); onClose(); }}
          />
          <TouchableOpacity onPress={onRestart} style={styles.restart} activeOpacity={0.7} accessibilityRole="button">
            <Text variant="body" tone="muted">Restart timer</Text>
          </TouchableOpacity>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  restart: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
