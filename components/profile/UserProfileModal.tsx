// Another lifter's public profile: who they are, their strength, how you
// compare, then lifts, achievements and recent workouts.
import AchievementBadge from '@/components/gamification/AchievementBadge';
import AchievementModal, { AchievementModalItem } from '@/components/gamification/AchievementModal';
import IconButton from '@/components/IconButton';
import InteractiveProgressChart from '@/components/InteractiveProgressChart';
import PercentileSparkline from '@/components/profile/PercentileSparkline';
import SkeletonCard from '@/components/SkeletonCard';
import StrengthRadarCard from '@/components/StrengthRadarCard';
import { Text, useInk } from '@/components/Themed';
import Badge from '@/components/ui/Badge';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import StatRow from '@/components/ui/StatRow';
import StatStrip from '@/components/ui/StatStrip';
import StatusButton from '@/components/ui/StatusButton';
import StatusSegmented from '@/components/ui/StatusSegmented';
import UserAvatar from '@/components/ui/UserAvatar';
import { usePauseVideosWhileOpen } from '@/contexts/VideoPlayerContext';
import { calculateStrengthPercentile, getStrengthTier, getTierColor, StrengthTier } from '@/lib/data/strengthStandards';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { achievementMeta, AchievementMeta } from '@/lib/gamification/achievementMeta';
import { loadLocalLevel } from '@/lib/gamification/localLevel';
import { rarityRank } from '@/lib/gamification/rarity';
import { WorkoutFeedData, WorkoutSummary } from '@/lib/services/feedService';
import { getCountryName } from '@/lib/services/geoService';
import { supabase } from '@/lib/services/supabase';
import { userService } from '@/lib/services/userService';
import { userSyncService } from '@/lib/services/userSyncService';
import { formatDurationWords, formatRelativeTime } from '@/lib/ui/formatters';
import { formatOrdinal } from '@/lib/ui/profileHero';
import { surface } from '@/lib/ui/status';
import { radius, screenGutter, space, trend } from '@/lib/ui/tokens';
import { convertWeightToLbs, formatVolume } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { formatHeight, isFeaturedLift, MAIN_LIFTS, RemoteUser, RemoteUserData, UserPercentileData, UserProgress } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

interface UserLiftData {
  exercise_id: string;
  estimated_1rm: number;
  recorded_at: string;
}

interface UserProfileModalProps {
  visible: boolean;
  onClose: () => void;
  user: RemoteUser | null;
}

// Aggregated from every workout's feed_data: career PRs + earned achievements.
interface AchievementShowcase {
  totalPRs: number;
  totalAchievements: number;
  rarest: AchievementMeta[];
}

type ComparisonMode = 'weight' | 'percentile';

const BIG_3: string[] = [MAIN_LIFTS.BENCH_PRESS, MAIN_LIFTS.SQUAT, MAIN_LIFTS.DEADLIFT];

const CLUB_LBS = 1000;
const COMPARISON_PREVIEW = 4;
const MODES: { key: ComparisonMode; label: string }[] = [
  { key: 'weight', label: 'By weight' },
  { key: 'percentile', label: 'By percentile' },
];

const getExerciseName = (id: string) => getCatalogExercise(id)?.name || id;

export default function UserProfileModal({ visible, onClose, user }: UserProfileModalProps) {
  const ink = useInk();
  usePauseVideosWhileOpen(visible);
  const [lifts, setLifts] = useState<UserLiftData[]>([]);
  const [userData, setUserData] = useState<RemoteUserData | null>(null);
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);
  const [percentileData, setPercentileData] = useState<UserPercentileData | null>(null);
  const [recentWorkouts, setRecentWorkouts] = useState<WorkoutSummary[]>([]);
  const [workoutCount, setWorkoutCount] = useState<number>(0);
  const [showcase, setShowcase] = useState<AchievementShowcase | null>(null);
  const [myLifts, setMyLifts] = useState<UserLiftData[]>([]);
  const [myUserData, setMyUserData] = useState<RemoteUserData | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [memberSince, setMemberSince] = useState<Date | null>(null);
  const [comparisonMode, setComparisonMode] = useState<ComparisonMode>('weight');
  const [showAllComparisons, setShowAllComparisons] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isFriend, setIsFriend] = useState(false);
  const [isFriendLoading, setIsFriendLoading] = useState(false);
  const [showFullScreenPicture, setShowFullScreenPicture] = useState(false);
  const [selectedLiftId, setSelectedLiftId] = useState<string | null>(null);
  const [liftHistory, setLiftHistory] = useState<UserProgress[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [expandedWorkoutId, setExpandedWorkoutId] = useState<string | null>(null);
  // Synced for others, local for yourself.
  const [level, setLevel] = useState<number | null>(null);

  const checkFriendStatus = useCallback(async () => {
    if (!user) return;
    const friendStatus = await userSyncService.isFriend(user.id);
    setIsFriend(friendStatus);
  }, [user]);

  const loadLiftHistory = useCallback(async (exerciseId: string) => {
    if (!user) return;

    if (selectedLiftId === exerciseId) {
      setSelectedLiftId(null);
      setLiftHistory([]);
      return;
    }

    setSelectedLiftId(exerciseId);
    setIsLoadingHistory(true);

    try {
      const history = await userSyncService.getUserLiftHistory(user.id, exerciseId);

      const progressData: UserProgress[] = history.map(lift => ({
        workoutId: exerciseId,
        personalRecord: lift.estimated_1rm,
        lastUpdated: lift.recorded_at,
        percentileRanking: 0,
        strengthLevel: '',
      }));

      setLiftHistory(progressData);
    } catch (error) {
      console.error('Error loading lift history:', error);
      setLiftHistory([]);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [user, selectedLiftId]);

  const handleToggleFriend = async () => {
    if (!user) return;
    setIsFriendLoading(true);
    try {
      if (isFriend) {
        await userSyncService.removeFriend(user.id);
        setIsFriend(false);
      } else {
        await userSyncService.addFriend(user.id);
        setIsFriend(true);
      }
    } catch (error) {
      console.error('Error toggling friend:', error);
    } finally {
      setIsFriendLoading(false);
    }
  };

  const loadUserData = useCallback(async () => {
    if (!user || !supabase) return;

    setIsLoading(true);
    setLevel(null);
    try {
      const currentUser = await userSyncService.getCurrentUser();
      setCurrentUserId(currentUser?.id || null);

      const [liftsResult, userResult, percentileResult, workoutsResult, workoutCountResult, feedDataResult] = await Promise.all([
        supabase
          .from('user_best_lifts')
          .select('exercise_id, estimated_1rm, recorded_at')
          .eq('user_id', user.id),
        supabase
          .from('users')
          .select('user_data, country_code, created_at')
          .eq('id', user.id)
          .single(),
        userSyncService.getUserPercentileData(user.id),
        userSyncService.getUserWorkouts(user.id, 5),
        supabase
          .from('user_workouts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id),
        // Just the gamification snapshots — aggregated below into career PRs
        // and the rarest-achievements showcase.
        supabase
          .from('user_workouts')
          .select('feed_data')
          .eq('user_id', user.id)
      ]);

      if (liftsResult.error) {
        console.error('Error loading user lifts:', liftsResult.error);
        setLifts([]);
      } else {
        setLifts(liftsResult.data || []);
      }

      if (userResult.data) {
        if (userResult.data.user_data) {
          setUserData(userResult.data.user_data as RemoteUserData);
        } else {
          setUserData(null);
        }
        if (userResult.data.country_code && user) {
          user.country_code = userResult.data.country_code;
        }
        if (userResult.data.created_at) {
          setMemberSince(new Date(userResult.data.created_at));
        }
      } else {
        setUserData(null);
        setMemberSince(null);
      }

      setPercentileData(percentileResult);

      setRecentWorkouts(workoutsResult);

      setWorkoutCount(workoutCountResult.count || 0);

      let totalPRs = 0;
      const earnedIds = new Set<string>();
      for (const row of feedDataResult.data || []) {
        const fd = row.feed_data as WorkoutFeedData | null;
        totalPRs += fd?.pr_count || 0;
        (fd?.achievement_ids || []).forEach(id => earnedIds.add(id));
      }
      // Unknown ids (older app versions) resolve to undefined and drop out.
      const rarest = [...earnedIds]
        .map(achievementMeta)
        .filter((m): m is AchievementMeta => m != null)
        .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))
        .slice(0, 6);
      setShowcase({ totalPRs, totalAchievements: earnedIds.size, rarest });

      const isSelf = currentUser?.id === user.id;
      const lvl = isSelf
        ? await loadLocalLevel().then(l => l.level).catch(() => null)
        : (await userSyncService.getUserLevels([user.id]))[user.id]?.level ?? null;
      setLevel(lvl);

      // Current user's lifts and profile, for the comparison
      if (currentUser && currentUser.id !== user.id) {
        const [myLiftsResult, myProfile] = await Promise.all([
          supabase
            .from('user_best_lifts')
            .select('exercise_id, estimated_1rm, recorded_at')
            .eq('user_id', currentUser.id),
          userService.getUserProfileOrDefault()
        ]);
        setMyLifts(myLiftsResult.data || []);
        setMyUserData({
          height: myProfile.height,
          weight: myProfile.weight,
          gender: myProfile.gender,
        });
      } else {
        setMyLifts([]);
        setMyUserData(null);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      setLifts([]);
      setUserData(null);
      setPercentileData(null);
      setRecentWorkouts([]);
      setWorkoutCount(0);
      setShowcase(null);
      setMyLifts([]);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (visible && user) {
      loadUserData();
      checkFriendStatus();
    }
  }, [visible, user, loadUserData, checkFriendStatus]);

  // Must be before early return to maintain consistent hook order
  const enhancedTopContributions = useMemo(() => {
    if (!percentileData?.top_contributions) return [];

    const liftWeightMap: Record<string, number> = {};
    lifts.forEach(lift => {
      liftWeightMap[lift.exercise_id] = lift.estimated_1rm;
    });

    return percentileData.top_contributions.map(c => ({
      ...c,
      weight: c.weight || liftWeightMap[c.exercise_id] || undefined,
    }));
  }, [percentileData?.top_contributions, lifts]);

  // Must be before early return to maintain consistent hook order
  const liftComparison = useMemo(() => {
    if (!currentUserId || currentUserId === user?.id || myLifts.length === 0 || lifts.length === 0) {
      return null;
    }

    const myBodyWeight = myUserData?.weight ? convertWeightToLbs(myUserData.weight.value, myUserData.weight.unit) : 0;
    const myGender = myUserData?.gender === 'male' || myUserData?.gender === 'female' ? myUserData.gender : 'male';
    const theirBodyWeight = userData?.weight ? convertWeightToLbs(userData.weight.value, userData.weight.unit) : 0;
    const theirGender = userData?.gender === 'male' || userData?.gender === 'female' ? userData.gender : 'male';

    const myLiftMap: Record<string, number> = {};
    myLifts.forEach(lift => {
      myLiftMap[lift.exercise_id] = lift.estimated_1rm;
    });

    const theirLiftMap: Record<string, number> = {};
    lifts.forEach(lift => {
      theirLiftMap[lift.exercise_id] = lift.estimated_1rm;
    });

    let commonExercises = Object.keys(myLiftMap).filter(id => id in theirLiftMap);
    if (comparisonMode === 'percentile') {
      commonExercises = commonExercises.filter(id => isFeaturedLift(id));
    }
    if (commonExercises.length === 0) return null;

    const comparisons = commonExercises
      .map(exerciseId => {
        const myWeight = myLiftMap[exerciseId];
        const theirWeight = theirLiftMap[exerciseId];

        const myPercentile = myBodyWeight > 0 && isFeaturedLift(exerciseId)
          ? Math.round(calculateStrengthPercentile(myWeight, myBodyWeight, myGender, exerciseId))
          : 0;
        const theirPercentile = theirBodyWeight > 0 && isFeaturedLift(exerciseId)
          ? Math.round(calculateStrengthPercentile(theirWeight, theirBodyWeight, theirGender, exerciseId))
          : 0;

        const usePercentile = comparisonMode === 'percentile';
        const myValue = usePercentile ? myPercentile : Math.round(myWeight);
        const theirValue = usePercentile ? theirPercentile : Math.round(theirWeight);

        return {
          exerciseId,
          name: getCatalogExercise(exerciseId)?.name || exerciseId,
          myValue,
          theirValue,
          myWeight: Math.round(myWeight),
          theirWeight: Math.round(theirWeight),
          myPercentile,
          theirPercentile,
          iWin: myValue > theirValue,
          isTie: myValue === theirValue,
        };
      })
      .filter(c => comparisonMode !== 'percentile' || (c.myPercentile > 0 && c.theirPercentile > 0))
      .sort((a, b) => b.theirValue - a.theirValue);

    if (comparisons.length === 0) return null;

    const myWins = comparisons.filter(c => c.iWin && !c.isTie).length;
    const theirWins = comparisons.filter(c => !c.iWin && !c.isTie).length;

    return { comparisons, myWins, theirWins };
  }, [currentUserId, user?.id, myLifts, lifts, comparisonMode, myUserData, userData]);

  // Squat, bench and deadlift first, then their next strongest lifts.
  const { big3Total, shownLifts } = useMemo(() => {
    const big3 = BIG_3.flatMap(id => lifts.filter(l => l.exercise_id === id));
    const others = lifts
      .filter(l => !BIG_3.includes(l.exercise_id) && getCatalogExercise(l.exercise_id) !== null)
      .sort((x, y) => y.estimated_1rm - x.estimated_1rm)
      .slice(0, 5);
    return {
      big3Total: big3.reduce((sum, l) => sum + Math.round(l.estimated_1rm), 0),
      shownLifts: [...big3, ...others],
    };
  }, [lifts]);

  if (!user) return null;

  const overallPercentile = percentileData?.overall_percentile ?? null;
  const overallTier = (percentileData?.strength_level as StrengthTier | undefined)
    ?? (overallPercentile !== null ? getStrengthTier(overallPercentile) : undefined);
  const tierColor = overallTier ? getTierColor(overallTier) : undefined;

  const sparkHistory = percentileData?.percentile_history?.slice(-30) ?? [];
  const sparkDelta = sparkHistory.length >= 2
    ? Math.round(sparkHistory[sparkHistory.length - 1].percentile - sparkHistory[0].percentile)
    : 0;
  const sparkSince = sparkHistory.length >= 2
    ? new Date(sparkHistory[0].date).toLocaleDateString('en-US', { month: 'short' })
    : '';

  const isSelf = currentUserId === user.id;
  const about = [
    user.country_code ? getCountryName(user.country_code) : null,
    userData?.height ? formatHeight(userData.height) : null,
    userData?.weight ? `${Math.round(userData.weight.value)} ${userData.weight.unit}` : null,
  ].filter(Boolean).join(' · ');
  const activity = [
    recentWorkouts.length > 0 ? `Last workout ${formatRelativeTime(recentWorkouts[0].created_at)}` : null,
    memberSince ? `Joined ${memberSince.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : null,
  ].filter(Boolean).join(' · ');
  const featured = userData?.featured_achievement_id ? achievementMeta(userData.featured_achievement_id) : undefined;
  const instagram = userData?.instagram_username;
  const tiktok = userData?.tiktok_username;
  const discord = userData?.discord_username;
  const showAchievement = (m: AchievementMeta) => setSpotlight({ ...m, earnedLabel: `@${user.username}` });

  const totals = [
    { value: workoutCount, label: workoutCount === 1 ? 'Workout' : 'Workouts' },
    { value: showcase?.totalPRs ?? 0, label: 'PRs' },
    { value: lifts.length, label: lifts.length === 1 ? 'Exercise' : 'Exercises' },
  ].filter(t => t.value > 0);

  const renderIdentity = () => (
    <View style={styles.identity}>
      <TouchableOpacity
        onPress={() => setShowFullScreenPicture(true)}
        disabled={!user.profile_picture_url}
        activeOpacity={0.8}
        accessibilityLabel={`${user.username}'s profile picture`}
      >
        <UserAvatar uri={user.profile_picture_url} username={user.username} size={72} />
      </TouchableOpacity>
      <View style={styles.identityText}>
        <Text variant="title" weight="semiBold" tone="primary" numberOfLines={1}>@{user.username}</Text>
        {level != null ? <Text variant="meta" tone="secondary">Level {level}</Text> : null}
        {about ? <Text variant="meta" tone="muted">{about}</Text> : null}
        {activity ? <Text variant="meta" tone="muted">{activity}</Text> : null}
      </View>
    </View>
  );

  const renderLinks = () =>
    instagram || tiktok || discord ? (
      <View style={styles.links}>
        {instagram ? <IconButton icon="logo-instagram" onPress={() => Linking.openURL(`https://instagram.com/${instagram}`)} /> : null}
        {tiktok ? <IconButton icon="logo-tiktok" onPress={() => Linking.openURL(`https://tiktok.com/@${tiktok}`)} /> : null}
        {discord ? (
          <View style={styles.discord}>
            <Ionicons name="logo-discord" size={20} color={ink.primary} />
            <Text variant="meta" tone="secondary">{discord}</Text>
          </View>
        ) : null}
      </View>
    ) : null;

  const renderLiftChart = (liftId: string) =>
    isLoadingHistory ? (
      <ActivityIndicator size="small" color={ink.muted} style={styles.chartLoading} />
    ) : liftHistory.length >= 2 ? (
      <InteractiveProgressChart
        data={liftHistory}
        selectedMetric="oneRM"
        weightUnit="lbs"
        title={`${getExerciseName(liftId)} progress`}
        description="Tap a point to see its value"
      />
    ) : (
      <Text variant="meta" tone="muted" style={styles.note}>Not enough history for a chart yet.</Text>
    );

  const renderComparison = () => {
    if (!liftComparison) return null;
    const { comparisons, myWins, theirWins } = liftComparison;
    const shown = showAllComparisons ? comparisons : comparisons.slice(0, COMPARISON_PREVIEW);
    const format = (v: number) => (comparisonMode === 'percentile' ? formatOrdinal(v) : `${v}`);
    return (
      <View>
        <View style={styles.sectionHeader}>
          <SectionLabel style={styles.sectionTitle}>You and @{user.username}</SectionLabel>
          <Text variant="meta" tone="muted">
            {myWins === theirWins ? 'Even' : myWins > theirWins ? `You lead ${myWins} to ${theirWins}` : `They lead ${theirWins} to ${myWins}`}
          </Text>
        </View>
        <StatusSegmented
          tabs={MODES}
          active={comparisonMode}
          onChange={mode => {
            setComparisonMode(mode);
            setShowAllComparisons(false);
          }}
        />
        <View style={[styles.comparisonRow, { borderBottomColor: ink.hairline }]}>
          <Text variant="meta" tone="muted" style={styles.comparisonName}>
            {comparisonMode === 'percentile' ? 'Percentile' : 'Best 1RM, lbs'}
          </Text>
          <Text variant="meta" tone="muted" style={styles.comparisonValue}>You</Text>
          <Text variant="meta" tone="muted" style={styles.comparisonValue}>Them</Text>
        </View>
        {shown.map(c => (
          <View key={c.exerciseId} style={[styles.comparisonRow, { borderBottomColor: ink.hairline }]}>
            <Text variant="body" tone="primary" numberOfLines={1} style={styles.comparisonName}>{c.name}</Text>
            <Text
              variant="body"
              weight={c.iWin ? 'bold' : 'regular'}
              tone={c.iWin || c.isTie ? 'primary' : 'muted'}
              style={styles.comparisonValue}
            >
              {format(c.myValue)}
            </Text>
            <Text
              variant="body"
              weight={!c.iWin && !c.isTie ? 'bold' : 'regular'}
              tone={!c.iWin ? 'primary' : 'muted'}
              style={styles.comparisonValue}
            >
              {format(c.theirValue)}
            </Text>
          </View>
        ))}
        {comparisons.length > COMPARISON_PREVIEW ? (
          <StatusButton
            title={showAllComparisons ? 'Show less' : `Show ${comparisons.length - COMPARISON_PREVIEW} more`}
            variant="secondary"
            size="small"
            onPress={() => setShowAllComparisons(!showAllComparisons)}
            style={styles.more}
          />
        ) : null}
      </View>
    );
  };

  const renderWorkout = (workout: WorkoutSummary) => {
    const isExpanded = expandedWorkoutId === workout.id;
    return (
      <View key={workout.id} style={[styles.workout, { borderBottomColor: ink.hairline }]}>
        <TouchableOpacity
          style={styles.workoutHeader}
          onPress={() => setExpandedWorkoutId(isExpanded ? null : workout.id)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
        >
          <View style={styles.identityText}>
            <Text variant="body" weight="medium" tone="primary">{workout.title}</Text>
            <Text variant="meta" tone="muted">
              {[
                formatRelativeTime(workout.created_at),
                `${workout.exercise_count} ${workout.exercise_count === 1 ? 'exercise' : 'exercises'}`,
                formatDurationWords(workout.duration_seconds),
                formatVolume(workout.total_volume, 'lbs'),
              ].join(' · ')}
            </Text>
          </View>
          <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={ink.muted} />
        </TouchableOpacity>
        {isExpanded
          ? workout.exercises?.map((exercise, i) => (
              <View key={i} style={styles.workoutExercise}>
                <Text variant="meta" tone="secondary" style={styles.identityText}>{exercise.name}</Text>
                {exercise.isPR ? <Badge label="PR" /> : null}
                <Text variant="meta" tone="muted">
                  {exercise.sets} {exercise.sets === 1 ? 'set' : 'sets'} · {exercise.bestSet}
                </Text>
              </View>
            ))
          : null}
      </View>
    );
  };

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Profile">
      <ScrollView contentContainerStyle={styles.content}>
        {isLoading ? (
          <>
            <SkeletonCard variant="profile-header" />
            <SkeletonCard variant="stats" />
            <SkeletonCard variant="stats" />
          </>
        ) : (
          <>
            <View style={styles.header}>
              {renderIdentity()}
              {featured ? (
                <TouchableOpacity
                  style={styles.featured}
                  activeOpacity={0.7}
                  onPress={() => showAchievement(featured)}
                  accessibilityRole="button"
                  accessibilityLabel={featured.title}
                >
                  <AchievementBadge icon={featured.icon} emblem={emblemFor(featured.id)} rarity={featured.rarity} size={28} />
                  <Text variant="meta" weight="medium" tone="primary">{featured.title}</Text>
                </TouchableOpacity>
              ) : null}
              {renderLinks()}
              {/* No friend button on your own profile (reachable via the feed header). */}
              {!isSelf ? (
                <StatusButton
                  title={isFriend ? 'Friends' : 'Add friend'}
                  icon={isFriend ? 'checkmark' : 'person-add'}
                  variant={isFriend ? 'secondary' : 'primary'}
                  onPress={handleToggleFriend}
                  disabled={isFriendLoading}
                />
              ) : null}
            </View>

            {percentileData && overallPercentile !== null ? (
              <StrengthRadarCard
                overallPercentile={Math.round(overallPercentile)}
                muscleGroups={percentileData.muscle_groups}
                topContributions={enhancedTopContributions}
              />
            ) : null}

            {sparkHistory.length >= 2 && tierColor ? (
              <View>
                <View style={styles.sectionHeader}>
                  <SectionLabel style={styles.sectionTitle}>Strength over time</SectionLabel>
                  {sparkDelta !== 0 ? (
                    <Text variant="meta" weight="medium" style={{ color: sparkDelta > 0 ? trend.up : trend.down }}>
                      {sparkDelta > 0 ? '+' : ''}{sparkDelta} since {sparkSince}
                    </Text>
                  ) : null}
                </View>
                <PercentileSparkline history={sparkHistory} color={tierColor} />
              </View>
            ) : null}

            {totals.length > 0 ? <StatStrip items={totals} /> : null}

            {renderComparison()}

            {shownLifts.length > 0 ? (
              <View>
                <SectionLabel>Best lifts</SectionLabel>
                {big3Total > 0 ? (
                  <View style={styles.club}>
                    <Text variant="meta" tone="muted">
                      {big3Total >= CLUB_LBS
                        ? `${big3Total} lbs total. In the 1,000 lb club.`
                        : `${big3Total} of 1,000 lbs across squat, bench and deadlift`}
                    </Text>
                    <SoftBar progress={big3Total / CLUB_LBS} color={ink.secondary} />
                  </View>
                ) : null}
                {shownLifts.map(lift => {
                  const isSelected = selectedLiftId === lift.exercise_id;
                  return (
                    <View key={lift.exercise_id}>
                      <StatRow
                        label={getExerciseName(lift.exercise_id)}
                        value={`${Math.round(lift.estimated_1rm)} lbs`}
                        expanded={isSelected}
                        onPress={() => loadLiftHistory(lift.exercise_id)}
                      />
                      {isSelected ? renderLiftChart(lift.exercise_id) : null}
                    </View>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                art={require('@/assets/achievements/barbell.png')}
                title="No lifts yet"
                subtitle={`@${user.username} has not logged any tracked lifts.`}
              />
            )}

            {showcase && showcase.rarest.length > 0 ? (
              <View>
                <View style={styles.sectionHeader}>
                  <SectionLabel style={styles.sectionTitle}>Rarest achievements</SectionLabel>
                  <Text variant="meta" tone="muted">{showcase.totalAchievements} earned</Text>
                </View>
                <View style={styles.showcase}>
                  {showcase.rarest.map(m => (
                    <TouchableOpacity
                      key={m.id}
                      style={styles.showcaseCell}
                      activeOpacity={0.7}
                      onPress={() => showAchievement(m)}
                      accessibilityRole="button"
                      accessibilityLabel={m.title}
                    >
                      <AchievementBadge icon={m.icon} emblem={emblemFor(m.id)} rarity={m.rarity} size={48} />
                      <Text variant="meta" tone="secondary" numberOfLines={2} style={styles.showcaseTitle}>{m.title}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}

            {recentWorkouts.length > 0 ? (
              <View>
                <SectionLabel>Recent workouts</SectionLabel>
                {recentWorkouts.map(renderWorkout)}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {user.profile_picture_url ? (
        <Modal
          visible={showFullScreenPicture}
          transparent
          animationType="fade"
          onRequestClose={() => setShowFullScreenPicture(false)}
        >
          <TouchableOpacity
            style={styles.fullScreen}
            activeOpacity={1}
            onPress={() => setShowFullScreenPicture(false)}
            accessibilityLabel="Close picture"
          >
            <Image source={{ uri: user.profile_picture_url }} style={styles.fullScreenImage} resizeMode="contain" />
          </TouchableOpacity>
        </Modal>
      ) : null}

      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} />
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingVertical: space.section, gap: space.section },
  header: { gap: space.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  identityText: { flex: 1, gap: space.xs / 2 },
  featured: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start' },
  links: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  discord: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: surface.raised,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.sm },
  sectionTitle: { flex: 1, marginBottom: 0 },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  comparisonName: { flex: 1 },
  comparisonValue: { width: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
  more: { marginTop: space.md },
  club: { gap: space.sm, marginBottom: space.sm },
  chartLoading: { paddingVertical: space.section },
  note: { paddingVertical: space.lg },
  showcase: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg, marginTop: space.sm },
  showcaseCell: { width: '33.33%', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  showcaseTitle: { textAlign: 'center' },
  workout: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.md, gap: space.md },
  workoutHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  workoutExercise: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fullScreen: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenImage: { width: '100%', height: '100%' },
});
