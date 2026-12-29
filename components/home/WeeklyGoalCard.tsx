import Card from "@/components/Card";
import { Text, useInk } from "@/components/Themed";
import WeeklyOverviewModal from "@/components/WeeklyOverviewModal";
import { dominantPPL, PPL_COLORS, PPL_LABELS, PPLCategory } from "@/lib/data/pplCategories";
import { storageService } from "@/lib/storage/storage";
import { readableInkOn } from "@/lib/ui/contrast";
import { plural } from "@/lib/ui/plural";
import { surface } from "@/lib/ui/status";
import { radius, space } from "@/lib/ui/tokens";
import { formatVolume } from "@/lib/utils/utils";
import { getWeeklyLoad, getWeekProgress } from "@/lib/workout/weeklyGoal";
import { LoggedWorkout, WeightUnit } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"]; // Monday-start
// Hex alpha of the split colors washed over the card.
const WASH = "38";

/** The days you trained this week, colored by push, pull or legs. Tap for the week (and your goal). */
export default function WeeklyGoalCard() {
  const ink = useInk();
  const [history, setHistory] = useState<LoggedWorkout[] | null>(null);
  const [unit, setUnit] = useState<WeightUnit>("lbs");
  const [overviewOpen, setOverviewOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        storageService.getWorkoutHistory(),
        storageService.getUserProfile(),
      ]).then(([h, profile]) => {
        if (!active) return;
        setHistory(h);
        setUnit(profile?.weightUnitPreference || "lbs");
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const progress = useMemo(
    () => (history ? getWeekProgress(history) : null),
    [history],
  );
  const load = useMemo(
    () => (history ? getWeeklyLoad(history) : null),
    [history],
  );

  if (!progress) return null;

  const { daysTrained, trainedDays, workoutsByDay, weekStart } = progress;
  const today = (new Date().getDay() + 6) % 7;

  const splits = workoutsByDay.map((day) => dominantPPL(day));
  // The week's splits in the order you did them: the card's wash and its key.
  const done = splits.filter((s, i): s is PPLCategory => s !== null && splits.indexOf(s) === i);
  const wash = done.map((s) => PPL_COLORS[s] + WASH);

  return (
    <>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setOverviewOpen(true)} accessibilityRole="button">
        <Card style={styles.card}>
          {wash.length > 0 ? (
            <LinearGradient
              pointerEvents="none"
              colors={[wash[0], wash[1] ?? wash[0], ...wash.slice(2)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0.6 }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={styles.header}>
            <View>
              <Text variant="meta" weight="semiBold" tone="secondary">This week</Text>
              <Text variant="title" weight="bold" tone="primary">
                {daysTrained > 0 ? `${plural(daysTrained, "day")} trained` : "No workouts yet"}
              </Text>
            </View>
            <View style={styles.key}>
              {done.map((s) => (
                <View key={s} style={styles.keyItem}>
                  <View style={[styles.keyDot, { backgroundColor: PPL_COLORS[s] }]} />
                  <Text variant="meta" tone="secondary">{PPL_LABELS[s]}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.days}>
            {trainedDays.map((trained, i) => {
              const split = splits[i];
              const fill = split ? PPL_COLORS[split] : ink.primary;
              return (
                <View key={i} style={styles.day}>
                  <View style={[styles.dot, { backgroundColor: trained ? fill : surface.raised }]}>
                    {trained && <Ionicons name="checkmark" size={16} color={readableInkOn(fill.slice(0, 7))} />}
                  </View>
                  <Text variant="meta" weight={i === today ? "bold" : "regular"} tone={i === today ? "primary" : "muted"}>
                    {DAY_LABELS[i]}
                  </Text>
                </View>
              );
            })}
          </View>

          {load && load.sets > 0 && (
            <Text variant="meta" tone="secondary">
              {load.volumeLbs > 0 ? `${formatVolume(load.volumeLbs, unit)} lifted, ` : ""}
              {plural(load.sets, "set")}
            </Text>
          )}
        </Card>
      </TouchableOpacity>

      <WeeklyOverviewModal
        visible={overviewOpen}
        onClose={() => setOverviewOpen(false)}
        invocationType="week"
        workouts={workoutsByDay.flat()}
        weekStartDate={weekStart}
        allWorkouts={history ?? undefined}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, overflow: "hidden" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  key: { flexDirection: "row", gap: space.md },
  keyItem: { flexDirection: "row", alignItems: "center", gap: space.xs },
  keyDot: { width: 8, height: 8, borderRadius: radius.pill },
  days: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: space.xs },
  dot: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
