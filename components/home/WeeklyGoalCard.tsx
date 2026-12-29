import Card from "@/components/Card";
import { Text, useInk } from "@/components/Themed";
import BottomSheet from "@/components/ui/BottomSheet";
import WeeklyOverviewModal from "@/components/WeeklyOverviewModal";
import { useTheme } from "@/contexts/ThemeContext";
import { storageService } from "@/lib/storage/storage";
import { readableInkOn } from "@/lib/ui/contrast";
import { plural } from "@/lib/ui/plural";
import { statusAccent, surface } from "@/lib/ui/status";
import { radius, space, trend } from "@/lib/ui/tokens";
import { formatVolume } from "@/lib/utils/utils";
import {
  DEFAULT_WEEKLY_GOAL,
  getWeeklyLoad,
  getWeekProgress,
  WEEKLY_GOAL_MAX,
  WEEKLY_GOAL_MIN,
} from "@/lib/workout/weeklyGoal";
import { LoggedWorkout, WeightUnit } from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useMemo, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"]; // Monday-start

const GOAL_OPTIONS = Array.from(
  { length: WEEKLY_GOAL_MAX - WEEKLY_GOAL_MIN + 1 },
  (_, i) => WEEKLY_GOAL_MIN + i,
);

/** This week's training days against your goal. Tap for the week, tap the count for the goal. */
export default function WeeklyGoalCard() {
  const { currentTheme } = useTheme();
  const accent = statusAccent(currentTheme);
  const onAccent = readableInkOn(accent);
  const ink = useInk();
  const [history, setHistory] = useState<LoggedWorkout[] | null>(null);
  const [goal, setGoal] = useState(DEFAULT_WEEKLY_GOAL);
  const [unit, setUnit] = useState<WeightUnit>("lbs");
  const [picking, setPicking] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        storageService.getWorkoutHistory(),
        storageService.getWeeklyGoal(),
        storageService.getUserProfile(),
      ]).then(([h, g, profile]) => {
        if (!active) return;
        setHistory(h);
        setGoal(g);
        setUnit(profile?.weightUnitPreference || "lbs");
      });
      return () => {
        active = false;
      };
    }, []),
  );

  const progress = useMemo(
    () => (history ? getWeekProgress(history, goal) : null),
    [history, goal],
  );
  const load = useMemo(
    () => (history ? getWeeklyLoad(history) : null),
    [history],
  );

  if (!progress) return null;

  const { daysTrained, metGoal, trainedDays, workoutsByDay, weekStart } = progress;
  const today = (new Date().getDay() + 6) % 7;

  const selectGoal = (next: number) => {
    setGoal(next);
    storageService.saveWeeklyGoal(next);
    setPicking(false);
  };

  return (
    <>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setOverviewOpen(true)} accessibilityRole="button">
        <Card style={styles.card}>
          <View style={styles.header}>
            <Text variant="meta" weight="semiBold" tone="secondary">This week</Text>
            <TouchableOpacity
              style={styles.goalButton}
              activeOpacity={0.7}
              hitSlop={14}
              onPress={() => setPicking(true)}
              accessibilityRole="button"
              accessibilityLabel={`${daysTrained} of ${plural(goal, "day")}, change weekly goal`}
            >
              {metGoal && <Ionicons name="checkmark" size={16} color={ink.primary} />}
              <Text variant="meta" weight="semiBold" tone="primary">
                {daysTrained} of {plural(goal, "day")}
              </Text>
              <Ionicons name="pencil" size={14} color={ink.muted} />
            </TouchableOpacity>
          </View>

          <View style={styles.days}>
            {trainedDays.map((trained, i) => (
              <View key={i} style={styles.day}>
                <View style={[styles.dot, { backgroundColor: trained ? accent : surface.raised }]}>
                  {trained && <Ionicons name="checkmark" size={16} color={onAccent} />}
                </View>
                <Text variant="meta" weight={i === today ? "bold" : "regular"} tone={i === today ? "primary" : "muted"}>
                  {DAY_LABELS[i]}
                </Text>
              </View>
            ))}
          </View>

          {load && load.sets > 0 && (
            <View style={styles.header}>
              <Text variant="meta" tone="secondary">
                {load.volumeLbs > 0 ? `${formatVolume(load.volumeLbs, unit)} lifted, ` : ""}
                {plural(load.sets, "set")}
              </Text>
              {load.deltaPct !== null && (
                <Text
                  variant="meta"
                  tone="secondary"
                  style={load.deltaPct ? { color: load.deltaPct > 0 ? trend.up : trend.down } : undefined}
                >
                  {load.deltaPct > 0 ? "+" : ""}
                  {load.deltaPct}% vs last week
                </Text>
              )}
            </View>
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
        onWeeklyGoalChange={setGoal}
      />

      <BottomSheet visible={picking} onClose={() => setPicking(false)}>
        <View style={styles.sheet}>
          <Text variant="title" tone="primary" weight="semiBold">Weekly goal</Text>
          <Text variant="body" tone="secondary">How many days a week do you want to train?</Text>
          <View style={styles.options}>
            {GOAL_OPTIONS.map((value) => {
              const selected = value === goal;
              return (
                <TouchableOpacity
                  key={value}
                  onPress={() => selectGoal(value)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.option, { backgroundColor: selected ? accent : surface.raised }]}
                >
                  <Text variant="emphasis" tone="primary" weight="semiBold" style={selected && { color: onAccent }}>
                    {value}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  goalButton: { flexDirection: "row", alignItems: "center", gap: space.xs },
  days: { flexDirection: "row", justifyContent: "space-between" },
  day: { alignItems: "center", gap: space.xs },
  dot: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: { paddingHorizontal: space.xl, paddingVertical: space.md, gap: space.sm },
  options: { flexDirection: "row", justifyContent: "space-between", marginTop: space.md },
  option: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
