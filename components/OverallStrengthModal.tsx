// Overall strength in depth: rank and muscle balance (StrengthRadarCard), every
// logged lift, and the way into strength history.
import StrengthHistoryModal from "@/components/StrengthHistoryModal";
import StrengthRadarCard from "@/components/StrengthRadarCard";
import NavRow from "@/components/ui/NavRow";
import ScreenModal from "@/components/ui/ScreenModal";
import { useUser } from "@/contexts/UserContext";
import { userService } from "@/lib/services/userService";
import { userSyncService } from "@/lib/services/userSyncService";
import { screenGutter, space } from "@/lib/ui/tokens";
import { calculateOverallPercentile, roundedAverage } from "@/lib/utils/utils";
import { getCatalogExercise } from "@/lib/workout/exerciseCatalog";
import { MuscleGroupPercentiles, UserProgress } from "@/types";
import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";

interface OverallStrengthModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function OverallStrengthModal({ visible, onClose }: OverallStrengthModalProps) {
  const { userProfile } = useUser();
  const [lifts, setLifts] = useState<UserProgress[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!visible) return;
    userService
      .getAllFeaturedLifts()
      .then((all) => setLifts(all.filter((l) => l.percentileRanking > 0)))
      .catch((err) => console.error("Error loading lifts:", err));
  }, [visible]);

  useEffect(() => {
    if (!visible || lifts.length === 0) return;
    userSyncService.calculateAndSyncPercentiles().catch((err) => {
      console.error("Error syncing percentile data:", err);
    });
  }, [visible, lifts.length]);

  // Same average as the home screen: logged lifts only.
  const overallPercentile = useMemo(
    () => calculateOverallPercentile(lifts.map((l) => l.percentileRanking)),
    [lifts],
  );

  const muscleGroups = useMemo<MuscleGroupPercentiles>(() => {
    const average = (group: keyof MuscleGroupPercentiles) =>
      roundedAverage(
        lifts
          .filter((l) => getCatalogExercise(l.workoutId)?.primaryMuscles.includes(group))
          .map((l) => l.percentileRanking),
      );
    return {
      chest: average("chest"),
      back: average("back"),
      shoulders: average("shoulders"),
      arms: average("arms"),
      legs: average("legs"),
      glutes: average("glutes"),
    };
  }, [lifts]);

  const contributions = useMemo(
    () =>
      lifts.map((l) => ({
        exercise_id: l.workoutId,
        name: getCatalogExercise(l.workoutId)?.name ?? l.workoutId,
        percentile: l.percentileRanking,
        weight: l.personalRecord,
      })),
    [lifts],
  );

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Overall strength">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <StrengthRadarCard
          overallPercentile={overallPercentile}
          muscleGroups={muscleGroups}
          topContributions={contributions}
          maxContributions={contributions.length}
          weightUnit={userProfile?.weightUnitPreference || "lbs"}
        />
        <NavRow label="Strength history" onPress={() => setShowHistory(true)} />
      </ScrollView>
      <StrengthHistoryModal visible={showHistory} onClose={() => setShowHistory(false)} />
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.md, paddingBottom: space.section },
});
