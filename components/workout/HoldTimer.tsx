// Full-screen count-up for timed holds (dead hang, plank…). Wall-clock derived
// so backgrounding doesn't drift it; Stop logs the elapsed seconds into the set.
import Button from '@/components/Button';
import TimerSheet from '@/components/workout/TimerSheet';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useEffect, useRef, useState } from 'react';

interface HoldTimerProps {
  visible: boolean;
  exerciseName: string;
  setNumber: number;
  /** Elapsed seconds land in the set (done). */
  onStop: (seconds: number) => void;
  onCancel: () => void;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function HoldTimer({ visible, exerciseName, setNumber, onStop, onCancel }: HoldTimerProps) {
  const startRef = useRef(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!visible) return;
    startRef.current = Date.now();
    setElapsed(0);
    playHapticFeedback('medium', false);
    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 250);
    return () => clearInterval(interval);
  }, [visible]);

  return (
    <TimerSheet
      visible={visible}
      presentation="full"
      title={exerciseName}
      label={`Set ${setNumber}`}
      clock={fmt(elapsed)}
      onClose={onCancel}
      actions={
        <>
          <Button
            title="Stop and log"
            size="large"
            hapticType="medium"
            onPress={() => onStop(Math.max(1, Math.floor((Date.now() - startRef.current) / 1000)))}
          />
          <Button title="Cancel" variant="secondary" onPress={onCancel} />
        </>
      }
    />
  );
}
