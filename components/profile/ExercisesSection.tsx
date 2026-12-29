// Settings row that opens the built-in exercise library.
import ExerciseSearch, { exerciseDetail, useExerciseSearch } from '@/components/profile/ExerciseSearch';
import { SettingsRow } from '@/components/profile/SettingsList';
import { Text, useInk } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import { storageService } from '@/lib/storage/storage';
import { screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { EXERCISE_CATALOG } from '@/lib/workout/exerciseCatalog';
import { Exercise, ExerciseRecord } from '@/types';
import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

export default function ExercisesSection() {
  const ink = useInk();
  const [visible, setVisible] = useState(false);
  // Last real working set per exercise.
  const [records, setRecords] = useState<Record<string, ExerciseRecord>>({});
  const search = useExerciseSearch(EXERCISE_CATALOG);

  const open = () => {
    playHapticFeedback('selection', false);
    setVisible(true);
    storageService.getExerciseRecords().then(setRecords);
  };

  const close = () => {
    setVisible(false);
    search.reset();
  };

  const renderItem = ({ item }: { item: Exercise }) => {
    const record = records[item.id];
    return (
      <View style={[styles.item, { borderBottomColor: ink.hairline }]}>
        <Text variant="body" tone="primary">{item.name}</Text>
        <Text variant="meta" tone="muted">{exerciseDetail(item)}</Text>
        {record ? (
          <Text variant="meta" tone="secondary">
            Last top set: {record.weight} {record.unit} × {record.reps}
          </Text>
        ) : null}
      </View>
    );
  };

  return (
    <>
      <SettingsRow label="Exercise library" value={`${EXERCISE_CATALOG.length} exercises`} onPress={open} />
      <ScreenModal visible={visible} onClose={close} title="Exercise library">
        <ExerciseSearch {...search} />
        <FlatList
          data={search.results}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          extraData={records}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <EmptyState icon="search-outline" title="No exercises found" subtitle="Try a different search or equipment type." />
          }
        />
      </ScreenModal>
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: screenGutter, paddingBottom: space.section * 2 },
  item: { paddingVertical: space.md, gap: space.xs / 2, borderBottomWidth: StyleSheet.hairlineWidth },
});
