import ExerciseCard from "@/components/history/ExerciseCard";
import ExerciseHistoryModal from "@/components/history/ExerciseHistoryModal";
import YourLifts from "@/components/history/YourLifts";
import { buildPRDays } from "@/components/history/prSessions";
import TotalClubCard from "@/components/history/TotalClubCard";
import Card from "@/components/Card";
import MuscleMap from "@/components/gamification/MuscleMap";
import SessionsFeed from "@/components/history/SessionsFeed";
import WorkoutDetailModal from "@/components/history/WorkoutDetailModal";
import MonthlyTrendsModal from "@/components/MonthlyTrendsModal";
import OverallStatsCard from "@/components/OverallStatsCard";
import { Text, useInk, View } from "@/components/Themed";
import EmptyState from "@/components/ui/EmptyState";
import NavRow from "@/components/ui/NavRow";
import ScreenBackground from "@/components/ui/ScreenBackground";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import StatusChip from "@/components/ui/StatusChip";
import { useCustomExercises } from "@/contexts/CustomExercisesContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useUser } from "@/contexts/UserContext";
import { getStrengthTier } from "@/lib/data/strengthStandards";
import { computeBodyGraph, muscleRanks, muscleRankUps } from "@/lib/gamification/bodyGraph";
import { attributeAchievements } from "@/lib/history/achievementAttribution";
import { buildExerciseStats } from "@/lib/history/exerciseStats";
import { computeExerciseTrend } from "@/lib/history/exerciseTrend";
import { buildSessionRecaps } from "@/lib/history/sessionRecap";
import { userService } from "@/lib/services/userService";
import { storageService } from "@/lib/storage/storage";
import { surface } from "@/lib/ui/status";
import { layout } from "@/lib/ui/styles";
import {
  radius,
  screenGutter,
  scrollBottom,
  space,
} from "@/lib/ui/tokens";
import { type as typeScale } from "@/lib/ui/typography";
import { calculateOverallPercentile, DAY_MS } from "@/lib/utils/utils";
import {
  convertWeight,
  ExerciseWithMax,
  LoggedWorkout,
  UserProgress,
  WeightUnit,
} from "@/types";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import playHapticFeedback from "@/lib/utils/haptic";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";

type TabType = "overview" | "sessions" | "exercises";
type ExerciseSort = "1rm" | "recent" | "name" | "improved";

const TABS: { key: TabType; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "sessions", label: "Sessions" },
  { key: "exercises", label: "Exercises" },
];

const EXERCISE_SORTS: { key: ExerciseSort; label: string }[] = [
  { key: "1rm", label: "Top 1RM" },
  { key: "recent", label: "Recent" },
  { key: "improved", label: "Improved" },
  { key: "name", label: "A–Z" },
];

// Signed e1RM gain (shared trend def) so "Improved" sort agrees with the per-card delta.
function getImprovement(history: ExerciseWithMax["history"]): number {
  const trend = computeExerciseTrend(history, "lbs", "e1rm");
  return trend.isPositive ? trend.deltaDisplay : -trend.deltaDisplay;
}

export default function HistoryScreen() {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const { userProfile } = useUser();
  const router = useRouter();
  const { celebrate } = useLocalSearchParams<{ celebrate?: string }>();
  const { customExercises } = useCustomExercises();
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("overview");

  // Post-workout replay: bumping replayKey remounts the strength summary so bars
  // sweep up; replayFrom = pre-workout percentile to animate from (undefined = fresh fill).
  const [replayKey, setReplayKey] = useState(0);
  const [replayFrom, setReplayFrom] = useState<number | undefined>(undefined);

  const [workouts, setWorkouts] = useState<LoggedWorkout[]>([]);
  const [exerciseStats, setExerciseStats] = useState<ExerciseWithMax[]>([]);
  const [userProgress, setUserProgress] = useState<UserProgress[]>([]);

  const [selectedWorkout, setSelectedWorkout] =
    useState<LoggedWorkout | null>(null);
  const [selectedExercise, setSelectedExercise] =
    useState<ExerciseWithMax | null>(null);
  const [showMonthlyTrends, setShowMonthlyTrends] = useState(false);
  const [showAllWorkouts, setShowAllWorkouts] = useState(false);

  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseSort, setExerciseSort] = useState<ExerciseSort>("1rm");

  const weightUnit: WeightUnit = userProfile?.weightUnitPreference || "lbs";

  // Bodyweight (lbs) powers the aggregate Strength Index percentile in the hero.
  const bodyweightLbs = useMemo(
    () =>
      userProfile?.weight
        ? Math.round(
            convertWeight(
              userProfile.weight.value,
              userProfile.weight.unit,
              "lbs",
            ),
          )
        : undefined,
    [userProfile?.weight],
  );

  const loadHistory = useCallback(async () => {
    try {
      const history = await storageService.getWorkoutHistory();
      const sorted = history.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      setWorkouts(sorted);
    } catch (error) {
      console.error("Error loading workout history:", error);
    }
  }, []);

  const loadExerciseStats = useCallback(async () => {
    try {
      const workoutHistory = await storageService.getWorkoutHistory();
      // Keeps bodyweight (weight-0) lifts, scoring them on reps instead of dropping them.
      setExerciseStats(
        buildExerciseStats(workoutHistory, customExercises, weightUnit),
      );
    } catch (error) {
      console.error("Error loading exercise stats:", error);
    }
  }, [weightUnit, customExercises]);

  const loadStrength = useCallback(async () => {
    try {
      setUserProgress(await userService.getAllFeaturedLifts());
    } catch (error) {
      console.error("Error loading strength stats:", error);
    }
  }, []);

  // Pin achievements on the session that earned them — replayed deterministically
  // from history, so it works retroactively with no unlock timestamps.
  const achievementsByWorkout = useMemo(
    () => attributeAchievements(workouts, weightUnit),
    [workouts, weightUnit],
  );

  useEffect(() => {
    loadHistory();
    loadExerciseStats();
    loadStrength();
  }, [loadHistory, loadExerciseStats, loadStrength]);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
      loadExerciseStats();
      loadStrength();
    }, [loadHistory, loadExerciseStats, loadStrength]),
  );

  // Post-workout arrival (?celebrate=1): reload strength so cards hold new numbers,
  // then remount to sweep bars up from the pre-workout percentile. Consume-once.
  useFocusEffect(
    useCallback(() => {
      if (!celebrate) return;
      let cancelled = false;
      (async () => {
        await Promise.all([loadHistory(), loadStrength(), loadExerciseStats()]);
        if (cancelled) return;
        const progress = await storageService.getPendingStrengthProgress();
        setReplayFrom(progress?.previousPercentile);
        setReplayKey((k) => k + 1);
        playHapticFeedback("success", false);
        await storageService.clearPendingStrengthProgress();
        router.setParams({ celebrate: "" });
      })();
      return () => {
        cancelled = true;
      };
    }, [celebrate, router, loadHistory, loadStrength, loadExerciseStats]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadHistory(), loadExerciseStats(), loadStrength()]);
    setRefreshing(false);
  };

  // Reflective session feed, newest first. When the profile supports grading
  // (bodyweight + gender), the standout set also carries its strength tier.
  const gender = userProfile?.gender;
  const age = userProfile?.age;
  const sessionRecaps = useMemo(
    () =>
      buildSessionRecaps(
        workouts,
        customExercises,
        weightUnit,
        bodyweightLbs && gender ? { bodyweightLbs, gender, age } : null,
      ),
    [workouts, customExercises, weightUnit, bodyweightLbs, gender, age],
  );

  const overallStats = useMemo(() => {
    const pcts = userProgress.map((p) => p.percentileRanking);
    const pct = pcts.length ? calculateOverallPercentile(pcts) : 0;
    return {
      overallPercentile: pct,
      strengthLevel: pct > 0 ? getStrengthTier(pct) : "E-",
      improvementTrend: "improving" as const,
    };
  }, [userProgress]);

  // Usable signal = a weighted 1RM OR a bodyweight rep count (calisthenics has no 1RM).
  const trackedExercises = useMemo(
    () =>
      exerciseStats.filter(
        (ex) => ex.estimated1RM > 0 || (ex.bestReps ?? 0) > 0,
      ),
    [exerciseStats],
  );

  // Per-exercise day-keys that set a new all-time best — drives WorkoutCard PR chips
  // so the whole ascending progression shows, not just the record holder.
  const prDays = useMemo(() => buildPRDays(exerciseStats), [exerciseStats]);

  const grading = useMemo(
    () =>
      bodyweightLbs && gender
        ? { bodyweightLbs, gender, age: userProfile?.age }
        : null,
    [bodyweightLbs, gender, userProfile?.age],
  );

  // Muscle ranks, and which went up in the last 30 days.
  const [muscles, rankedUp] = useMemo(() => {
    if (!grading) return [[], []];
    const profile = {
      bodyWeightLbs: grading.bodyweightLbs,
      gender: grading.gender,
      age: grading.age,
    };
    const monthAgo = new Date(Date.now() - 30 * DAY_MS);
    const earlier = workouts.filter((w) => new Date(w.createdAt) < monthAgo);
    const regions = computeBodyGraph(workouts, profile);
    return [
      muscleRanks(regions, profile),
      muscleRankUps(computeBodyGraph(earlier, profile, monthAgo), regions, profile),
    ];
  }, [workouts, grading]);

  const liftsWithData = useMemo(() => {
    const query = exerciseSearch.trim().toLowerCase();
    const filtered = query
      ? trackedExercises.filter((ex) => ex.name.toLowerCase().includes(query))
      : trackedExercises;

    const sorted = [...filtered];
    switch (exerciseSort) {
      case "recent":
        sorted.sort(
          (a, b) => (b.lastUsed?.getTime() || 0) - (a.lastUsed?.getTime() || 0),
        );
        break;
      case "name":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "improved":
        sorted.sort(
          (a, b) => getImprovement(b.history) - getImprovement(a.history),
        );
        break;
      case "1rm":
      default:
        sorted.sort(
          (a, b) =>
            b.estimated1RM - a.estimated1RM || a.name.localeCompare(b.name),
        );
        break;
    }
    return sorted;
  }, [trackedExercises, exerciseSearch, exerciseSort]);

  return (
    <ScreenBackground>
    <SafeAreaView style={layout.flex1}>
      <View style={styles.header}>
        <Text
          variant="screenTitle"
          tone="primary"
          weight="bold"
          style={styles.headerTitle}
        >
          History
        </Text>

        <SegmentedTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
      </View>

      <ScrollView
        style={layout.flex1}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={currentTheme.colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
      >
        {activeTab === "overview" ? (
          <>
            {/* Keyed on replayKey so a post-workout arrival remounts and sweeps bars up. */}
            {workouts.length > 0 && (
              <React.Fragment key={replayKey}>
                <OverallStatsCard stats={overallStats} animateFrom={replayFrom} />
                <Card title="Muscle ranks">
                  <MuscleMap muscles={muscles} rankedUp={rankedUp} unit={weightUnit} />
                </Card>
                <TotalClubCard workouts={workouts} />
                {userProgress.length > 0 && (
                  <View style={styles.section}>
                    <YourLifts lifts={userProgress} />
                  </View>
                )}
                <View style={styles.section}>
                  <NavRow label="Monthly trends" onPress={() => setShowMonthlyTrends(true)} />
                </View>
              </React.Fragment>
            )}

            {workouts.length === 0 && (
              <EmptyState
                art={require("@/assets/achievements/barbell.png")}
                title="No workouts yet"
                subtitle="Start logging to track your progress"
                cta={{
                  label: "Start a workout",
                  icon: "add",
                  onPress: () => router.push("/workout"),
                }}
              />
            )}
          </>
        ) : activeTab === "sessions" ? (
          <>
            {sessionRecaps.length > 0 ? (
              <SessionsFeed
                recaps={sessionRecaps}
                unit={weightUnit}
                visibleCount={showAllWorkouts ? sessionRecaps.length : 8}
                totalCount={sessionRecaps.length}
                onPressSession={setSelectedWorkout}
                onToggleShowAll={
                  sessionRecaps.length > 8
                    ? () => setShowAllWorkouts((v) => !v)
                    : undefined
                }
                achievementsByWorkout={achievementsByWorkout}
              />
            ) : (
              <EmptyState
                art={require("@/assets/achievements/barbell.png")}
                title="No sessions yet"
                subtitle="Your workout log will show here"
                cta={{
                  label: "Start a workout",
                  icon: "add",
                  onPress: () => router.push("/workout"),
                }}
              />
            )}
          </>
        ) : (
          <>
            {trackedExercises.length > 0 ? (
              <>
                <View style={styles.searchBar}>
                  <Ionicons name="search" size={18} color={ink.muted} />
                  <TextInput
                    style={[styles.searchInput, { color: ink.primary }]}
                    placeholder="Search exercises"
                    placeholderTextColor={ink.faint}
                    value={exerciseSearch}
                    onChangeText={setExerciseSearch}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                  />
                  {exerciseSearch.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setExerciseSearch("")}
                      hitSlop={8}
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color={ink.muted}
                      />
                    </TouchableOpacity>
                  )}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sortRow}
                  keyboardShouldPersistTaps="handled"
                >
                  {EXERCISE_SORTS.map(({ key, label }) => (
                    <StatusChip
                      key={key}
                      label={label}
                      selected={exerciseSort === key}
                      onPress={() => setExerciseSort(key)}
                    />
                  ))}
                </ScrollView>

                {liftsWithData.length > 0 ? (
                  <View style={styles.section}>
                    <Text variant="meta" tone="muted">
                      {liftsWithData.length} {liftsWithData.length === 1 ? "exercise" : "exercises"} · best 1RM for each
                    </Text>
                    {liftsWithData.map((exercise) => (
                      <ExerciseCard
                        key={exercise.id}
                        exercise={exercise}
                        weightUnit={weightUnit}
                        grading={grading}
                        onPress={setSelectedExercise}
                      />
                    ))}
                  </View>
                ) : (
                  <EmptyState
                    art={require("@/assets/achievements/magnifier.png")}
                    title={`No matches for "${exerciseSearch.trim()}"`}
                  />
                )}
              </>
            ) : (
              <EmptyState
                art={require("@/assets/achievements/dumbbell.png")}
                title="No exercises yet"
                subtitle="Complete workouts to build your exercise history"
                cta={{
                  label: "Start a workout",
                  icon: "add",
                  onPress: () => router.push("/workout"),
                }}
              />
            )}
          </>
        )}
      </ScrollView>

      <WorkoutDetailModal
        workout={selectedWorkout}
        weightUnit={weightUnit}
        prDays={prDays}
        onClose={() => setSelectedWorkout(null)}
        onDelete={async (workout) => {
          await userService.deleteWorkoutAndLifts(workout.id);
          setSelectedWorkout(null);
          await loadHistory();
          await loadExerciseStats();
        }}
      />

      <MonthlyTrendsModal
        visible={showMonthlyTrends}
        onClose={() => setShowMonthlyTrends(false)}
        workoutHistory={workouts}
      />

      <ExerciseHistoryModal
        exercise={selectedExercise}
        weightUnit={weightUnit}
        grading={grading}
        onClose={() => setSelectedExercise(null)}
      />
    </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: screenGutter,
    paddingTop: space.xs,
  },
  headerTitle: {
    marginBottom: space.sm,
  },
  scrollContent: {
    paddingHorizontal: screenGutter,
    paddingTop: space.sm,
    paddingBottom: scrollBottom,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: surface.card,
    gap: space.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: typeScale.body,
    padding: 0,
  },
  sortRow: {
    flexDirection: "row",
    gap: space.sm,
    paddingTop: space.md,
  },
  section: {
    marginTop: space.section,
  },
});
