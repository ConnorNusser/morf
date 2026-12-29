// One session in full: totals, muscles worked, then every exercise with its sets.
import { prExerciseIdsForWorkout } from "@/components/history/prSessions";
import { Text, useInk } from "@/components/Themed";
import Badge from "@/components/ui/Badge";
import SectionLabel from "@/components/ui/SectionLabel";
import SoftBar from "@/components/ui/SoftBar";
import StatStrip from "@/components/ui/StatStrip";
import { MUSCLE_TO_PPL, PPL_COLORS } from "@/lib/data/pplCategories";
import { OneRMCalculator } from "@/lib/data/strengthStandards";
import { space } from "@/lib/ui/tokens";
import {
  calculateWorkoutStats,
  convertWeightForPreference,
  formatCompact,
  formatSet,
} from "@/lib/utils/utils";
import { getExercise } from "@/lib/workout/exerciseCatalog";
import {
  convertWeight,
  LoggedWorkout,
  MuscleGroup,
  TrackingType,
  WeightUnit,
} from "@/types";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

const nameOf = (id: string, info?: { name?: string } | null): string =>
  info?.name || id.replace("custom_", "").replace(/-/g, " ").split("_")[0];
const shortName = (name: string): string =>
  name.replace(/\s*\([^)]*\)\s*$/, "").trim();
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

interface SessionAnalysisProps {
  workout: LoggedWorkout;
  weightUnit: WeightUnit;
  prDays: Map<string, Set<string>>;
}

export default function SessionAnalysis({
  workout,
  weightUnit,
  prDays,
}: SessionAnalysisProps) {
  const ink = useInk();

  const toDisplay = (weight: number, unit: WeightUnit) =>
    Math.round(convertWeight(weight, unit, weightUnit));
  const e1rmDisplay = (weight: number, reps: number, unit: WeightUnit): number => {
    const lbs = unit === "kg" ? convertWeight(weight, "kg", "lbs") : weight;
    const e = OneRMCalculator.estimate(lbs, reps);
    return weightUnit === "kg"
      ? Math.round(convertWeight(e, "lbs", "kg"))
      : Math.round(e);
  };

  const stats = useMemo(
    () =>
      calculateWorkoutStats(
        workout.exercises,
        (id) => getExercise(id)?.trackingType,
      ),
    [workout],
  );

  const analysis = useMemo(() => {
    const prIds = prExerciseIdsForWorkout(workout, prDays);
    const rows = workout.exercises.map((ex) => {
      const info = getExercise(ex.id);
      const isReps = (info?.trackingType || "reps") === "reps";
      const sets = ex.completedSets || [];
      const best = isReps
        ? Math.max(0, ...sets.map((s) => e1rmDisplay(s.weight, s.reps, s.unit || "lbs")))
        : 0;
      return {
        id: ex.id,
        name: nameOf(ex.id, info),
        sets,
        trackingType: (info?.trackingType || "reps") as TrackingType,
        best,
        isPR: prIds.has(ex.id),
        muscles: info?.primaryMuscles ?? [],
      };
    });

    const muscle: Record<string, number> = {};
    for (const r of rows)
      for (const m of r.muscles) muscle[m] = (muscle[m] ?? 0) + r.sets.length;
    const muscles = Object.entries(muscle)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([m, n]) => ({ name: cap(m), sets: n, color: PPL_COLORS[MUSCLE_TO_PPL[m as MuscleGroup]] }));

    return { rows, muscles };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toDisplay/e1rmDisplay are pure, keyed by weightUnit
  }, [workout, prDays, weightUnit]);

  const volDisplay = Math.round(
    convertWeightForPreference(stats.totalVolumeLbs, "lbs", weightUnit),
  );

  return (
    <View>
      <StatStrip
        style={styles.kpis}
        items={[
          ...(volDisplay > 0
            ? [{ value: formatCompact(volDisplay), label: `Volume (${weightUnit})` }]
            : []),
          { value: stats.totalSets, label: stats.totalSets === 1 ? "Set" : "Sets" },
          {
            value: analysis.rows.length,
            label: analysis.rows.length === 1 ? "Lift" : "Lifts",
          },
        ]}
      />

      {analysis.muscles.length > 0 ? (
        <View style={styles.block}>
          <SectionLabel>Sets per muscle</SectionLabel>
          {analysis.muscles.map((m) => (
            <View key={m.name} style={styles.muscle}>
              <Text variant="meta" tone="secondary" numberOfLines={1} style={styles.muscleName}>{m.name}</Text>
              <SoftBar progress={m.sets / analysis.muscles[0].sets} color={m.color} height={8} style={styles.muscleBar} />
              <Text variant="meta" tone="primary" style={[styles.muscleSets, styles.tabular]}>{m.sets}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.block}>
        <SectionLabel>Exercises</SectionLabel>
        {analysis.rows.map((r) => (
          <View key={r.id} style={[styles.exRow, { borderBottomColor: ink.hairline }]}>
            <View style={styles.exHead}>
              <View style={styles.exNameRow}>
                <Text variant="body" tone="primary" weight="semiBold" numberOfLines={1} style={styles.flexShrink}>
                  {shortName(r.name)}
                </Text>
                {r.isPR && <Badge label="PR" color={ink.primary} />}
              </View>
              {r.best > 0 && (
                <Text variant="meta" tone="secondary" style={styles.tabular}>
                  {r.best} {weightUnit} 1RM
                </Text>
              )}
            </View>
            <Text variant="meta" tone="muted" style={[styles.setsLine, styles.tabular]}>
              {r.sets
                .map((s) =>
                  formatSet(
                    {
                      weight: toDisplay(s.weight, s.unit || "lbs"),
                      reps: s.reps,
                      unit: weightUnit,
                      duration: s.duration,
                      distance: s.distance,
                    },
                    { trackingType: r.trackingType },
                  ),
                )
                .join(", ")}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flexShrink: { flexShrink: 1 },
  tabular: { fontVariant: ["tabular-nums"] },
  kpis: { marginBottom: space.sm },
  block: { marginTop: space.lg },
  muscle: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.xs },
  muscleName: { width: 84 },
  muscleBar: { flex: 1 },
  muscleSets: { minWidth: 20, textAlign: "right" },
  exRow: { paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  exHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm },
  exNameRow: { flexDirection: "row", alignItems: "center", gap: space.sm, flex: 1 },
  setsLine: { marginTop: space.xs },
});
