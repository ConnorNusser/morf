// The featured lifts as compact rows. Lifts with no record are named in one
// quiet line at the end instead of being shown as zeros.
import LiftDisplayFilter from "@/components/LiftDisplayFilter";
import { Text } from "@/components/Themed";
import WorkoutStatsCard from "@/components/WorkoutStatsCard";
import { storageService } from "@/lib/storage/storage";
import { space } from "@/lib/ui/tokens";
import { getCatalogExercise } from "@/lib/workout/exerciseCatalog";
import { LiftDisplayFilters, UserProgress } from "@/types";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

function YourLifts({ lifts }: { lifts: UserProgress[] }) {
  const [filters, setFilters] = useState<LiftDisplayFilters>({ hiddenLiftIds: [] });

  useEffect(() => {
    storageService
      .getLiftDisplayFilters()
      .then(setFilters)
      .catch(() => {});
  }, []);

  const isVisible = (l: UserProgress) => !filters.hiddenLiftIds.includes(l.workoutId);
  const logged = lifts.filter((l) => l.personalRecord > 0);
  const notLogged = lifts
    .filter((l) => l.personalRecord <= 0 && isVisible(l))
    .map((l) => getCatalogExercise(l.workoutId)?.name ?? l.workoutId);

  return (
    <View>
      <LiftDisplayFilter
        title="Your lifts"
        availableLifts={logged}
        filters={filters}
        onFiltersChanged={setFilters}
      />
      {logged.filter(isVisible).map((lift, i) => (
        <WorkoutStatsCard key={lift.workoutId} stats={lift} delay={i * 90} />
      ))}
      {notLogged.length > 0 && (
        <Text variant="meta" tone="muted" style={styles.notLogged}>
          Not logged yet: {notLogged.join(", ")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notLogged: { paddingVertical: space.md },
});

export default React.memo(YourLifts);
