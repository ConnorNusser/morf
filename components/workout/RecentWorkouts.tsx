// Workout tab before a session starts: start empty, generate, or repeat a past workout.
import Button from '@/components/Button';
import StartButton from '@/components/home/StartButton';
import RecentWorkoutRow from '@/components/workout/RecentWorkoutRow';
import EmptyState from '@/components/ui/EmptyState';
import SectionLabel from '@/components/ui/SectionLabel';
import { useWorkoutLaunch } from '@/contexts/WorkoutLaunchContext';
import { screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout } from '@/types';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface RecentWorkoutsProps {
  workouts: LoggedWorkout[];
  onPick: (w: LoggedWorkout) => void;
  onQuickStart: () => void;
  onGenerate: () => void;
  onImport: () => void;
  onScrollBeginDrag?: () => void;
  // Bottom padding so the last row clears the floating composer dock.
  bottomInset?: number;
}

function exerciseNames(w: LoggedWorkout): string[] {
  return (w.exercises || []).map(e => getExercise(e.id)?.name || e.id);
}

export default function RecentWorkouts({ workouts, onPick, onQuickStart, onGenerate, onImport, onScrollBeginDrag, bottomInset }: RecentWorkoutsProps) {
  const launch = useWorkoutLaunch();

  const startEmpty = () => {
    playHapticFeedback('medium', false);
    launch({ routineName: 'Empty workout', subtitle: 'Log as you go', onArrive: onQuickStart });
  };

  const repeat = (w: LoggedWorkout) => {
    playHapticFeedback('medium', false);
    launch({
      routineName: w.title || 'Repeat workout',
      exercises: exerciseNames(w),
      onArrive: () => onPick(w),
    });
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, bottomInset != null && { paddingBottom: bottomInset }]}
      keyboardShouldPersistTaps="always"
      onScrollBeginDrag={onScrollBeginDrag}
    >
      <StartButton label="Start empty workout" onPress={startEmpty} />
      <View style={styles.actionRow}>
        <Button title="Generate" icon="sparkles-outline" variant="secondary" size="small" hapticType="light" onPress={onGenerate} style={styles.secondary} />
        <Button title="Use a routine" icon="list-outline" variant="secondary" size="small" hapticType="light" onPress={onImport} style={styles.secondary} />
      </View>

      {workouts.length === 0 ? (
        <EmptyState
          art={require('@/assets/achievements/barbell.png')}
          title="No workouts yet"
          subtitle="Finished workouts show up here so you can repeat them."
        />
      ) : (
        <>
          <SectionLabel style={styles.title}>Recent workouts</SectionLabel>
          {workouts.map((w, i) => (
            <RecentWorkoutRow key={w.id} workout={w} separator={i > 0} onPress={() => repeat(w)} />
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: screenGutter, paddingTop: space.md, paddingBottom: space.section },
  actionRow: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  secondary: { flex: 1, minHeight: 44 },
  title: { marginTop: space.section, marginBottom: 0 },
});
