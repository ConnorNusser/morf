import DashboardHeader from "@/components/DashboardHeader";
import { FeedView } from "@/components/feed";
import CareerModal from "@/components/gamification/CareerModal";
import LevelIntroModal from "@/components/gamification/LevelIntroModal";
import LevelSheet from "@/components/gamification/LevelSheet";
import Last14DaysGrid from "@/components/home/Last14DaysGrid";
import LeagueBoard from "@/components/home/league/LeagueBoard";
import LeagueCard from "@/components/home/league/LeagueCard";
import StrengthLevelCard from "@/components/home/StrengthLevelCard";
import TodayCard from "@/components/home/TodayCard";
import WeeklyGoalCard from "@/components/home/WeeklyGoalCard";
import LeaderboardModal from "@/components/profile/LeaderboardModal";
import UserProfileModal from "@/components/profile/UserProfileModal";
import SkeletonCard from "@/components/SkeletonCard";
import StrengthProgressOverlay from "@/components/StrengthProgressOverlay";
import ScreenBackground from "@/components/ui/ScreenBackground";
import { useTheme } from "@/contexts/ThemeContext";
import useLevel from "@/hooks/useLevel";
import { userService } from "@/lib/services/userService";
import { userSyncService } from "@/lib/services/userSyncService";
import {
  HomeViewMode,
  PendingStrengthProgress,
  storageService,
} from "@/lib/storage/storage";
import { layout } from "@/lib/ui/styles";
import { screenGutter, scrollBottom, space } from "@/lib/ui/tokens";
import { calculateOverallPercentile } from "@/lib/utils/utils";
import { RemoteUser } from "@/types";
import { useFocusEffect } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { setUserPercentile } = useTheme();
  const router = useRouter();
  const { feed: feedParam, league: leagueParam } = useLocalSearchParams<{ feed?: string; league?: string }>();
  const [viewMode, setViewMode] = useState<HomeViewMode>("home");
  const [pendingProgress, setPendingProgress] =
    useState<PendingStrengthProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showLeague, setShowLeague] = useState(false);
  const [leagueExpandTarget, setLeagueExpandTarget] = useState<string | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showCareer, setShowCareer] = useState(false);
  const [showLevel, setShowLevel] = useState(false);
  const [selectedUser, setSelectedUser] = useState<RemoteUser | null>(null);
  const [overallPercentile, setOverallPercentile] = useState(0);
  // The viewer's own backend user, for the feed header's profile button.
  const [currentUser, setCurrentUser] = useState<RemoteUser | null>(null);
  // Account level (recomputed on focus) + the one-time intro.
  const { level, intro: levelIntro, dismissIntro } = useLevel();

  useEffect(() => {
    storageService.getHomeViewMode().then(setViewMode);
    userSyncService.getCurrentUser().then(setCurrentUser);
  }, []);

  const loadUserData = useCallback(async () => {
    try {
      // Ensure a profile exists before reading user-scoped data.
      await userService.getUserProfileOrDefault();
      const [lifts, savedFilters] = await Promise.all([
        userService.getAllFeaturedLifts(),
        storageService.getLiftDisplayFilters(),
      ]);
      const overall = calculateOverallPercentile(
        lifts
          .filter((p) => !savedFilters.hiddenLiftIds.includes(p.workoutId))
          .map((p) => p.percentileRanking),
      );
      setOverallPercentile(overall);
      setUserPercentile(overall);
    } catch (error) {
      console.error("Error loading user data:", error);
    } finally {
      setIsLoading(false);
    }
  }, [setUserPercentile]);

  useFocusEffect(
    useCallback(() => {
      loadUserData();
      storageService.getPendingStrengthProgress().then((progress) => {
        if (progress) setPendingProgress(progress);
      });
    }, [loadUserData]),
  );

  // Post-workout (no strength win) arrival (?feed=1): show feed without persisting
  // the preference, then clear the param so a later visit respects the saved default.
  useFocusEffect(
    useCallback(() => {
      if (!feedParam) return;
      setViewMode("feed");
      router.setParams({ feed: "" });
    }, [feedParam, router]),
  );

  // League deep link (?league=1): overtake pushes land here.
  useFocusEffect(
    useCallback(() => {
      if (!leagueParam) return;
      setViewMode("home");
      setShowLeague(true);
      router.setParams({ league: "" });
    }, [leagueParam, router]),
  );

  const handleViewModeChange = (mode: HomeViewMode) => {
    setViewMode(mode);
    storageService.saveHomeViewMode(mode);
  };

  const dismissProgress = () => {
    setPendingProgress(null);
    storageService.clearPendingStrengthProgress();
  };

  if (isLoading) {
    return (
      <ScreenBackground>
        <View style={[styles.content, { paddingTop: insets.top }]}>
          <DashboardHeader />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      </ScreenBackground>
    );
  }

  return (
    <>
      <ScreenBackground>
        {viewMode === "feed" ? (
          // Feed mode uses its own FlatList for infinite scrolling.
          <>
            <View style={[styles.feedHeader, { paddingTop: insets.top }]}>
              <DashboardHeader
                viewMode={viewMode}
                onViewModeChange={handleViewModeChange}
                onProfilePress={
                  currentUser ? () => setSelectedUser(currentUser) : undefined
                }
                profileImageUrl={currentUser?.profile_picture_url}
                profileUsername={currentUser?.username}
                level={level}
                onLevelPress={() => setShowLevel(true)}
              />
            </View>
            <FeedView onUserPress={setSelectedUser} refreshTrigger={0} />
          </>
        ) : (
          <ScrollView
            style={layout.flex1}
            contentContainerStyle={[
              styles.content,
              { paddingTop: insets.top, paddingBottom: scrollBottom },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <DashboardHeader
              viewMode={viewMode}
              onViewModeChange={handleViewModeChange}
              level={level}
              onLevelPress={() => setShowLevel(true)}
            />
            <TodayCard />
            <WeeklyGoalCard />
            <StrengthLevelCard percentile={overallPercentile} level={level} />
            <LeagueCard
              onOpen={(expandUserId) => {
                setLeagueExpandTarget(expandUserId ?? null);
                setShowLeague(true);
              }}
              onOpenLeaderboard={() => setShowLeaderboard(true)}
            />
            <Last14DaysGrid />
          </ScrollView>
        )}
      </ScreenBackground>

      <LeagueBoard
        visible={showLeague}
        onClose={() => {
          setShowLeague(false);
          setLeagueExpandTarget(null);
        }}
        initialExpandedUserId={leagueExpandTarget}
      />

      <LeaderboardModal
        visible={showLeaderboard}
        onClose={() => setShowLeaderboard(false)}
      />

      <LevelSheet visible={showLevel} onClose={() => setShowLevel(false)} level={level} />

      <CareerModal
        visible={showCareer}
        onClose={() => {
          setShowCareer(false);
          loadUserData();
        }}
      />

      <UserProfileModal
        visible={selectedUser !== null}
        onClose={() => setSelectedUser(null)}
        user={selectedUser}
      />

      {viewMode === "home" && pendingProgress && (
        <StrengthProgressOverlay
          progress={pendingProgress}
          visible
          onDismiss={dismissProgress}
        />
      )}

      {/* One-time "You're level N" for existing users. */}
      <LevelIntroModal
        level={levelIntro}
        visible={viewMode === "home" && levelIntro !== null && !pendingProgress}
        onDismiss={dismissIntro}
        onViewCareer={() => setShowCareer(true)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenGutter,
    gap: space.xs,
  },
  feedHeader: {
    paddingHorizontal: screenGutter,
    paddingBottom: space.sm,
  },
});
