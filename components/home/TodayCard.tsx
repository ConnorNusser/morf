import Card from "@/components/Card";
import Button from "@/components/Button";
import StartButton from "@/components/home/StartButton";
import TodayOverviewModal from "@/components/home/TodayOverviewModal";
import IconButton from "@/components/IconButton";
import { Text, useInk } from "@/components/Themed";
import RecentWorkoutRow from "@/components/workout/RecentWorkoutRow";
import { useTheme } from "@/contexts/ThemeContext";
import { useUser } from "@/contexts/UserContext";
import { useWorkoutLaunch } from "@/contexts/WorkoutLaunchContext";
import { storageService } from "@/lib/storage/storage";
import { plural } from "@/lib/ui/plural";
import { radius, space } from "@/lib/ui/tokens";
import {
  getUpNextCandidates,
  getUpNextRoutine,
} from "@/lib/workout/activeRoutine";
import { loadExerciseRecords } from "@/lib/workout/exerciseRecordsStore";
import {
  setPendingQuickStart,
  setPendingRepeatWorkout,
  setPendingRoutine,
} from "@/lib/workout/pendingRoutine";
import { calculateRoutine } from "@/lib/workout/progressiveOverload";
import { getStreakState } from "@/lib/workout/retentionSignals";
import { getExercise } from "@/lib/workout/exerciseCatalog";
import { CalculatedRoutine, LoggedWorkout } from "@/types";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

const ROUTINE_ADVICE_COOLDOWN_MS = 5 * 24 * 60 * 60 * 1000;

const CARD_MIN_HEIGHT = 200;

// Longer routines collapse to these plus "+N more", so Start stays on screen.
const MAX_EXERCISES = 4;

function splitLabel(splitType?: string): string | null {
  if (!splitType || splitType === "custom") return null;
  return splitType
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// Drop the trailing equipment suffix, e.g. "Bench Press (Barbell)" -> "Bench Press".
function cleanName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export default function TodayCard() {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const { userProfile } = useUser();
  const router = useRouter();
  const launch = useWorkoutLaunch();

  const [calculated, setCalculated] = useState<CalculatedRoutine | null>(null);
  const [days, setDays] = useState<CalculatedRoutine[]>([]);
  const [trainedToday, setTrainedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showOverview, setShowOverview] = useState(false);
  const [adviceDismissed, setAdviceDismissed] = useState(false);
  const [recent, setRecent] = useState<LoggedWorkout[]>([]);

  const weightUnit = userProfile?.weightUnitPreference || "lbs";

  // Read routines fresh from storage on every focus: the routine context only loads once at startup, so pause/delete elsewhere would go stale.
  const load = useCallback(async () => {
    try {
      const [history, dismissedAt, routines, programs, pointerId] =
        await Promise.all([
          storageService.getWorkoutHistory(),
          storageService.getRoutineAdviceDismissedAt(),
          storageService.getRoutines(),
          storageService.getPrograms(),
          storageService.getUpNextPointerId(),
        ]);
      setTrainedToday(getStreakState(history).trainedToday);

      setAdviceDismissed(
        dismissedAt !== null &&
          Date.now() - dismissedAt < ROUTINE_ADVICE_COOLDOWN_MS,
      );

      setRecent(
        [...history]
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          )
          .slice(0, 3),
      );

      const records = await loadExerciseRecords(history);
      const candidates = getUpNextCandidates(routines, programs);
      setDays(
        candidates.map((rt) => calculateRoutine(rt, records, weightUnit, history)),
      );
      const today = getUpNextRoutine(routines, programs, pointerId);
      setCalculated(
        today ? calculateRoutine(today, records, weightUnit, history) : null,
      );
    } catch (err) {
      console.error("TodayCard: failed to load", err);
    } finally {
      setLoading(false);
    }
  }, [weightUnit]);

  const dismissAdvice = useCallback(() => {
    setAdviceDismissed(true);
    storageService.setRoutineAdviceDismissedAt(Date.now());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const flip = useCallback(
    (dir: -1 | 1) => {
      setCalculated((prev) => {
        if (days.length < 2 || !prev) return prev;
        const idx = days.findIndex((d) => d.id === prev.id);
        const base = idx < 0 ? 0 : idx;
        const next = days[(base + dir + days.length) % days.length];
        storageService.setUpNextPointerId(next.id);
        return next;
      });
    },
    [days],
  );

  const handleStart = useCallback(() => {
    if (!calculated) return;
    const sets = calculated.exercises.reduce((n, ex) => n + ex.sets.length, 0);
    launch({
      routineName: calculated.name,
      subtitle: `${plural(calculated.exercises.length, "exercise")} · ${plural(sets, "set")}`,
      exercises: calculated.exercises.map((ex) => cleanName(ex.exerciseName)),
      onArrive: () => {
        setPendingRoutine(calculated);
        router.push("/workout");
      },
    });
  }, [calculated, launch, router]);

  const startFreestyle = useCallback(() => {
    launch({
      routineName: "Empty workout",
      subtitle: "Log as you go",
      onArrive: () => {
        // Start the session on arrival, not just navigate: the workout tab consumes this on focus and opens the composer.
        setPendingQuickStart();
        router.push("/workout");
      },
    });
  }, [launch, router]);

  const repeatWorkout = useCallback(
    (w: LoggedWorkout) => {
      launch({
        routineName: w.title || "Repeat workout",
        exercises: (w.exercises || []).map((e) =>
          cleanName(getExercise(e.id)?.name || e.id),
        ),
        onArrive: () => {
          setPendingRepeatWorkout(w);
          router.push("/workout");
        },
      });
    },
    [launch, router],
  );

  if (loading) {
    return (
      <Card style={styles.loadingCard}>
        <ActivityIndicator color={currentTheme.colors.primary} />
      </Card>
    );
  }

  if (!calculated) {
    return (
      <Card style={styles.card}>
        <Text variant="heading" tone="primary" weight="bold">
          Ready to train?
        </Text>
        <StartButton label="Start workout" onPress={startFreestyle} />
        {!adviceDismissed && (
          <>
            <Button
              title="Build a routine"
              variant="secondary"
              size="large"
              onPress={() => router.push("/routines")}
            />
            <TouchableOpacity onPress={dismissAdvice} hitSlop={16} activeOpacity={0.7}>
              <Text variant="meta" tone="muted" style={styles.dismissText}>
                Don&apos;t suggest routines
              </Text>
            </TouchableOpacity>
          </>
        )}
        {recent.length > 0 && (
          <View>
            <Text variant="meta" weight="semiBold" tone="secondary">
              Recent
            </Text>
            {recent.map((w, i) => (
              <RecentWorkoutRow
                key={w.id}
                workout={w}
                separator={i > 0}
                maxExercises={3}
                onPress={() => repeatWorkout(w)}
              />
            ))}
          </View>
        )}
      </Card>
    );
  }

  const { exercises } = calculated;
  const totalSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const hidden = exercises.length - MAX_EXERCISES;

  return (
    <>
      <TouchableOpacity activeOpacity={0.9} onPress={() => setShowOverview(true)}>
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.flex}>
              <Text numberOfLines={1} variant="heading" tone="primary" weight="bold">
                {calculated.name}
              </Text>
              <Text variant="meta" tone="secondary">
                {plural(exercises.length, "exercise")} · {plural(totalSets, "set")}
              </Text>
            </View>
            {days.length > 1 && (
              <>
                <IconButton icon="chevron-back" onPress={() => flip(-1)} />
                <IconButton icon="chevron-forward" onPress={() => flip(1)} />
              </>
            )}
          </View>

          <View style={styles.exerciseList}>
            {exercises.slice(0, MAX_EXERCISES).map((ex, i) => {
              const workingSets = ex.sets.filter((s) => !s.isWarmup);
              const setCount = workingSets.length || ex.sets.length;
              const reps = (workingSets[0] ?? ex.sets[0])?.reps;
              return (
                <View key={`${ex.exerciseId}-${i}`} style={styles.exerciseRow}>
                  <Text variant="body" tone="primary" style={styles.flex} numberOfLines={1}>
                    {cleanName(ex.exerciseName)}
                  </Text>
                  <Text variant="meta" tone="secondary">
                    {setCount}×{reps}
                    {ex.workingWeight > 0 ? ` · ${ex.workingWeight} ${ex.unit}` : ""}
                  </Text>
                </View>
              );
            })}
            {hidden > 0 && (
              <Text variant="meta" tone="muted">
                +{hidden} more
              </Text>
            )}
          </View>

          <StartButton
            label={trainedToday ? "Train again" : "Start workout"}
            variant={trainedToday ? "outlined" : "solid"}
            onPress={handleStart}
          />

          {days.length > 1 && (
            <View style={styles.dots}>
              {days.map((d) => (
                <View
                  key={d.id}
                  style={[
                    styles.dot,
                    { backgroundColor: d.id === calculated.id ? ink.primary : ink.ghost },
                  ]}
                />
              ))}
            </View>
          )}
        </Card>
      </TouchableOpacity>

      <TodayOverviewModal
        visible={showOverview}
        onClose={() => setShowOverview(false)}
        routine={calculated}
        splitLabel={splitLabel(calculated.splitType)}
        onStart={() => {
          setShowOverview(false);
          handleStart();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  loadingCard: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: CARD_MIN_HEIGHT,
  },
  flex: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  exerciseList: { gap: space.sm },
  exerciseRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  dots: { flexDirection: "row", justifyContent: "center", gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
  dismissText: { textAlign: "center" },
});
