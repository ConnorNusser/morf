import Button from '@/components/Button';
import IconButton from '@/components/IconButton';
import { Text } from '@/components/Themed';
import BottomSheet from '@/components/ui/BottomSheet';
import Divider from '@/components/ui/Divider';
import { plural } from '@/lib/ui/plural';
import { space } from '@/lib/ui/tokens';
import { CalculatedRoutine } from '@/types';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  routine: CalculatedRoutine;
  splitLabel?: string | null;
  onStart: () => void;
}

// Read-only overview of today's session: every exercise and its target sets.
export default function TodayOverviewModal({ visible, onClose, routine, splitLabel, onStart }: Props) {
  const totalSets = routine.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  return (
    <BottomSheet visible={visible} onClose={onClose} showGrabber={false}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="title" tone="primary" weight="semiBold">{routine.name}</Text>
            <Text variant="meta" tone="secondary">
              {splitLabel ? `${splitLabel} · ` : ''}
              {plural(routine.exercises.length, 'exercise')} · {plural(totalSets, 'set')}
            </Text>
          </View>
          <IconButton icon="close" onPress={onClose} />
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {routine.exercises.map((ex, i) => {
            let working = 0;
            return (
              <View key={`${ex.exerciseId}-${i}`}>
                {i > 0 && <Divider spacing={space.md} />}
                <Text variant="body" tone="primary" weight="semiBold">{ex.exerciseName}</Text>
                {ex.sets.map((set, si) => (
                  <View key={si} style={styles.setRow}>
                    <Text variant="meta" tone="secondary">{set.isWarmup ? 'Warmup' : `Set ${++working}`}</Text>
                    <Text variant="body" tone="primary">
                      {set.targetWeight > 0 ? `${set.targetWeight} ${ex.unit} × ${set.reps}` : plural(set.reps, 'rep')}
                    </Text>
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>

        <Button title="Start workout" size="large" onPress={onStart} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { flexShrink: 1, paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  headerText: { flex: 1, gap: space.xs },
  scroll: { flexGrow: 0, flexShrink: 1 },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: space.xs,
  },
});
