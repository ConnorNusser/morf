// Leaderboards: one board at a time (overall strength, level, or a lift) for
// everyone, your country, or friends. Your own standing stays pinned below.
import SkeletonCard from '@/components/SkeletonCard';
import { Text, useInk } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import StatusChip from '@/components/ui/StatusChip';
import StatusSegmented from '@/components/ui/StatusSegmented';
import UserAvatar from '@/components/ui/UserAvatar';
import { getTierColor, StrengthTier } from '@/lib/data/strengthStandards';
import {
  cutoffDateISO,
  gapToAhead,
  liftMovement,
  percentileAsOf,
} from '@/lib/gamification/leaderboardInsights';
import { levelPlacement, LevelPlacement, rankLevelBoard, SyncedLevel } from '@/lib/gamification/levelSocial';
import { loadLocalLevel } from '@/lib/gamification/localLevel';
import { getCountryFlag, geoService } from '@/lib/services/geoService';
import { supabase } from '@/lib/services/supabase';
import { LEVEL_BOARD_LIMIT, LevelLeaderboardEntry, userSyncService } from '@/lib/services/userSyncService';
import { storageService } from '@/lib/storage/storage';
import { formatOrdinal } from '@/lib/ui/profileHero';
import { surface } from '@/lib/ui/status';
import { radius, screenGutter, space, trend } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { LeaderboardEntry, MAIN_LIFTS, RemoteUser } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import UserProfileModal from './UserProfileModal';

const FEATURED_EXERCISES: string[] = [
  MAIN_LIFTS.BENCH_PRESS,
  MAIN_LIFTS.SQUAT,
  MAIN_LIFTS.DEADLIFT,
  MAIN_LIFTS.OVERHEAD_PRESS,
  'hip-thrust-barbell',
];

// Pseudo-exercise ids for the non-lift boards in the chip row.
const OVERALL_BOARD = 'overall';
const LEVEL_BOARD = 'level';

// Window for the movement indicators (rank, 1RM, percentile).
const DELTA_DAYS = 90;

type LeaderboardFilter = 'friends' | 'country' | 'global';

/** Both board types normalized to one renderable row. */
interface BoardRow {
  user: RemoteUser;
  /** estimated 1RM (lift boards), overall percentile, or level. */
  value: number;
  /** Level board only: lifetime XP (the tiebreak, and the "to pass" gap). */
  totalXp?: number;
  tier?: StrengthTier;
  /** 90-day change in `value`; null = no data old enough. */
  delta: number | null;
  /** 90-day rank movement (global lift boards only — the one scope where history covers everyone). */
  rankDelta: number | null;
}

interface LeaderboardModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function LeaderboardModal({ visible, onClose }: LeaderboardModalProps) {
  const ink = useInk();
  const [filter, setFilter] = useState<LeaderboardFilter>('global');
  const [selectedExercise, setSelectedExercise] = useState<string>('overall');
  const [userCountry, setUserCountry] = useState<string | null>(null);
  const [rows, setRows] = useState<BoardRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasFriends, setHasFriends] = useState(false);
  const [availableExercises, setAvailableExercises] = useState<string[]>([]);
  const [selectedUser, setSelectedUser] = useState<RemoteUser | null>(null);
  const [showUserProfile, setShowUserProfile] = useState(false);
  const [myUser, setMyUser] = useState<RemoteUser | null>(null);
  // Own standing fetched separately so the You bar works below the top 50.
  const [myStanding, setMyStanding] = useState<{ rank: number; value: number } | null>(null);
  // Level board: the viewer's locally computed level (truth, fresher than the synced copy).
  const [myLevel, setMyLevel] = useState<SyncedLevel | null>(null);
  // Exercise ids the user has a record for (drives the exercise chip list).
  const [trackedRecordIds, setTrackedRecordIds] = useState<string[]>([]);

  useEffect(() => {
    if (visible) storageService.getExerciseRecords().then(r => setTrackedRecordIds(Object.keys(r)));
  }, [visible]);

  const isOverallSelected = selectedExercise === OVERALL_BOARD;
  const isLevelSelected = selectedExercise === LEVEL_BOARD;

  const getTrackedExerciseIds = useCallback(() => {
    const trackedIds = new Set(trackedRecordIds.filter(id => getCatalogExercise(id) !== null));

    const orderedIds: string[] = [...FEATURED_EXERCISES];

    trackedIds.forEach(id => {
      if (!FEATURED_EXERCISES.includes(id)) {
        orderedIds.push(id);
      }
    });

    return [OVERALL_BOARD, LEVEL_BOARD, ...orderedIds];
  }, [trackedRecordIds]);

  const loadLeaderboard = useCallback(async () => {
    setIsLoading(true);
    try {
      const [friends, myCountry, me] = await Promise.all([
        userSyncService.getFriends(),
        geoService.getStoredCountryCode(),
        userSyncService.getCurrentUser(),
      ]);
      setHasFriends(friends.length > 0);
      setUserCountry(myCountry);
      setMyUser(me);
      setAvailableExercises(getTrackedExerciseIds());

      const countryFilter = filter === 'country' ? myCountry : null;
      const now = new Date();
      const cutoffDate = cutoffDateISO(now, DELTA_DAYS);
      const cutoffIso = new Date(now.getTime() - DELTA_DAYS * 24 * 60 * 60 * 1000).toISOString();

      if (isLevelSelected) {
        const [entries, local] = await Promise.all([
          userSyncService.getLevelLeaderboard(filter === 'friends' ? 'friends' : 'global', countryFilter),
          loadLocalLevel().catch(() => null),
        ]);
        // Swap in the viewer's local level; Friends is a complete board, so the
        // viewer is added even before their first sync. Top-N boards never insert.
        const mine: LevelLeaderboardEntry | null = local && me
          ? { userId: me.id, username: me.username, user: me, ...local }
          : null;
        const ranked = rankLevelBoard(entries, mine, { insertMe: filter === 'friends' });
        setRows(ranked.map(entry => ({
          user: entry.user,
          value: entry.level,
          totalXp: entry.totalXp,
          delta: null,
          rankDelta: null,
        })));
        setMyLevel(local);
        setMyStanding(null);
        return;
      }

      if (isOverallSelected) {
        const data = filter === 'friends'
          ? await userSyncService.getFriendsOverallLeaderboard()
          : await userSyncService.getOverallLeaderboard(countryFilter);

        const sorted = [...data].sort((a, b) => b.overall_percentile - a.overall_percentile);
        const [histories, standing] = await Promise.all([
          userSyncService.getPercentileHistories(sorted.map(e => e.user.id)),
          filter === 'friends' ? null : userSyncService.getMyOverallStanding(countryFilter),
        ]);

        setRows(sorted.map(entry => {
          const asOf = percentileAsOf(histories[entry.user.id], cutoffDate);
          return {
            user: entry.user,
            value: Math.round(entry.overall_percentile),
            tier: entry.strength_level as StrengthTier | undefined,
            delta: asOf == null ? null : Math.round(entry.overall_percentile) - asOf,
            rankDelta: null,
          };
        }));
        setMyStanding(standing ? { rank: standing.rank, value: Math.round(standing.percentile) } : null);
        return;
      }

      let entries: LeaderboardEntry[] = [];
      if (filter === 'friends') {
        entries = await userSyncService.getLeaderboard([selectedExercise]);
      } else if (supabase) {
        let query = supabase
          .from('exercise_leaderboard')
          .select('*')
          .eq('exercise_id', selectedExercise)
          .order('estimated_1rm', { ascending: false })
          .limit(50);

        if (countryFilter) {
          query = query.eq('country_code', countryFilter);
        }

        const { data, error } = await query;
        if (error) {
          console.error('Error loading global leaderboard:', error);
        } else {
          entries = (data || []).map((row: {
            user_id: string;
            username: string;
            country_code?: string;
            profile_picture_url?: string;
            exercise_id: string;
            estimated_1rm: number;
            recorded_at: string;
            rank: number;
            strength_tier?: string;
          }) => ({
            user: {
              id: row.user_id,
              device_id: '',
              username: row.username,
              country_code: row.country_code,
              profile_picture_url: row.profile_picture_url,
            },
            exercise_id: row.exercise_id,
            estimated_1rm: row.estimated_1rm,
            weight: 0,
            reps: 0,
            recorded_at: new Date(row.recorded_at),
            rank: row.rank,
            strength_tier: row.strength_tier,
          }));
        }
      }

      const sorted = [...entries].sort((a, b) => (b.estimated_1rm || 0) - (a.estimated_1rm || 0));
      const [oldRows, standing] = await Promise.all([
        userSyncService.getLiftRowsAsOf(selectedExercise, cutoffIso),
        filter === 'friends' ? null : userSyncService.getMyLiftStanding(selectedExercise, countryFilter),
      ]);

      // Rank movement is only meaningful when the visible board covers the same
      // population as the history (global). Country/friends still get 1RM deltas.
      const movement = liftMovement(
        sorted.map((e, i) => ({
          userId: e.user.id,
          oneRm: e.estimated_1rm,
          rank: filter === 'global' ? i + 1 : undefined,
        })),
        oldRows,
      );

      setRows(sorted.map(entry => {
        const m = movement[entry.user.id];
        const rmDelta = m?.rmDelta == null ? null : Math.round(m.rmDelta);
        return {
          user: entry.user,
          value: Math.round(entry.estimated_1rm),
          tier: entry.strength_tier as StrengthTier | undefined,
          delta: rmDelta,
          rankDelta: m?.rankDelta ?? null,
        };
      }));
      setMyStanding(standing ? { rank: standing.rank, value: Math.round(standing.oneRm) } : null);
    } catch (error) {
      console.error('Error loading leaderboard:', error);
    } finally {
      setIsLoading(false);
    }
  }, [filter, selectedExercise, isOverallSelected, isLevelSelected, getTrackedExerciseIds]);

  useEffect(() => {
    if (visible) {
      loadLeaderboard();
    }
  }, [visible, loadLeaderboard]);

  const getExerciseName = (id: string) => {
    if (id === OVERALL_BOARD) return 'Overall';
    if (id === LEVEL_BOARD) return 'Level';
    const workout = getCatalogExercise(id);
    return workout?.name || id;
  };

  const handleUserPress = (user: RemoteUser) => {
    setSelectedUser(user);
    setShowUserProfile(true);
  };

  const scopeTabs = useMemo(() => {
    const tabs: { key: LeaderboardFilter; label: string }[] = [
      { key: 'global', label: 'Everyone' },
    ];
    if (userCountry) tabs.push({ key: 'country', label: 'Country' });
    tabs.push({ key: 'friends', label: 'Friends' });
    return tabs;
  }, [userCountry]);

  // The viewer's line at the bottom: in-list position wins (it knows who's ahead);
  // the fetched standing covers ranks below the visible top 50.
  const you = useMemo((): { rank: number | null; value: number; gap: number | null; aheadName: string | null } | null => {
    if (isLevelSelected) {
      // Always the local level; rank comes from where it lands on the loaded board.
      if (!myLevel || rows.length === 0) return null;
      const placement: LevelPlacement = levelPlacement(
        rows.map(r => ({ userId: r.user.id, username: r.user.username, level: r.value, totalXp: r.totalXp ?? 0 })),
        { userId: myUser?.id ?? '', ...myLevel },
        filter === 'friends' ? undefined : LEVEL_BOARD_LIMIT,
      );
      return { rank: placement.rank, value: myLevel.level, gap: placement.xpToPass, aheadName: placement.aheadName };
    }
    if (!myUser) return null;
    const index = rows.findIndex(r => r.user.id === myUser.id);
    if (index >= 0) {
      const gap = gapToAhead(rows, index, r => r.value);
      return {
        rank: index + 1,
        value: rows[index].value,
        gap,
        aheadName: index > 0 ? rows[index - 1].user.username : null,
      };
    }
    if (myStanding) {
      return { rank: myStanding.rank, value: myStanding.value, gap: null, aheadName: null };
    }
    return null;
  }, [rows, myUser, myStanding, isLevelSelected, myLevel, filter]);

  const formatValue = (v: number) =>
    isOverallSelected ? formatOrdinal(v) : isLevelSelected ? `Level ${v}` : `${v} lbs`;

  const formatGap = (gap: number) => {
    if (isLevelSelected) return `${gap} XP`;
    const n = Math.max(1, Math.ceil(gap));
    return isOverallSelected ? `${n} percentile ${n === 1 ? 'point' : 'points'}` : `${n} lbs`;
  };

  const renderMovement = (delta: number | null) =>
    delta ? (
      <View style={styles.movement}>
        <Ionicons name={delta > 0 ? 'caret-up' : 'caret-down'} size={12} color={delta > 0 ? trend.up : trend.down} />
        <Text variant="meta" weight="medium" style={{ color: delta > 0 ? trend.up : trend.down }}>{Math.abs(delta)}</Text>
      </View>
    ) : null;

  const renderRow = (row: BoardRow, index: number) => {
    const isYou = myUser != null && row.user.id === myUser.id;
    return (
      <TouchableOpacity
        key={row.user.id}
        style={[styles.row, { borderBottomColor: ink.hairline }, isYou && styles.youRow]}
        onPress={() => handleUserPress(row.user)}
        activeOpacity={0.7}
      >
        <View style={styles.rank}>
          <Text variant="body" weight={index < 3 ? 'bold' : 'regular'} tone={index < 3 ? 'primary' : 'muted'} style={styles.tabular}>
            {index + 1}
          </Text>
          {renderMovement(row.rankDelta)}
        </View>
        <UserAvatar uri={row.user.profile_picture_url} username={row.user.username} size={36} />
        <View style={styles.name}>
          <Text variant="body" weight="medium" tone="primary" numberOfLines={1}>
            {row.user.username}
            {row.user.country_code ? ` ${getCountryFlag(row.user.country_code)}` : ''}
          </Text>
          {isYou ? <Text variant="meta" tone="muted">You</Text> : null}
        </View>
        <View style={styles.value}>
          <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>{formatValue(row.value)}</Text>
          {renderMovement(row.delta)}
        </View>
        {row.tier ? (
          <Text variant="body" weight="bold" style={[styles.tier, { color: getTierColor(row.tier) }]}>{row.tier}</Text>
        ) : null}
      </TouchableOpacity>
    );
  };

  const noFriends = filter === 'friends' && !hasFriends;

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Leaderboards">
      <View style={styles.scope}>
        <StatusSegmented tabs={scopeTabs} active={filter} onChange={setFilter} />
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {availableExercises.map(id => (
            <StatusChip key={id} label={getExerciseName(id)} selected={selectedExercise === id} onPress={() => setSelectedExercise(id)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {isLoading ? (
          [1, 2, 3, 4, 5, 6].map(i => <SkeletonCard key={i} variant="leaderboard-row" />)
        ) : rows.length === 0 ? (
          <EmptyState
            art={require('@/assets/achievements/trophy.png')}
            title={noFriends ? 'No friends yet' : 'No entries yet'}
            subtitle={
              noFriends
                ? 'Add friends from your profile to compare strength.'
                : filter === 'country'
                  ? 'Be the first to post a lift from your country.'
                  : 'Complete workouts to appear here.'
            }
          />
        ) : (
          rows.map(renderRow)
        )}
      </ScrollView>

      {you && !isLoading ? (
        <TouchableOpacity
          style={[styles.youBar, { borderTopColor: ink.hairline }]}
          onPress={() => myUser && handleUserPress(myUser)}
          activeOpacity={0.8}
        >
          <Text variant="title" weight="bold" tone="primary" style={styles.tabular}>
            {you.rank != null ? `#${you.rank}` : `${LEVEL_BOARD_LIMIT}+`}
          </Text>
          <View style={styles.name}>
            <Text variant="body" weight="medium" tone="primary">Your standing</Text>
            {you.rank === 1 ? (
              <Text variant="meta" tone="muted">Top of the board</Text>
            ) : you.gap != null && you.aheadName ? (
              <Text variant="meta" tone="muted">{formatGap(you.gap)} to pass @{you.aheadName}</Text>
            ) : null}
          </View>
          <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>{formatValue(you.value)}</Text>
        </TouchableOpacity>
      ) : null}

      <UserProfileModal visible={showUserProfile} onClose={() => setShowUserProfile(false)} user={selectedUser} />
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  scope: { paddingHorizontal: screenGutter, paddingTop: space.md },
  chips: { gap: space.sm, paddingHorizontal: screenGutter, paddingVertical: space.md },
  list: { paddingHorizontal: screenGutter, paddingBottom: space.section },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Your row: a neutral fill that reaches past the text on both sides.
  youRow: { marginHorizontal: -space.sm, paddingHorizontal: space.sm, borderRadius: radius.control, borderBottomWidth: 0, backgroundColor: surface.raised },
  rank: { width: 32, alignItems: 'center' },
  movement: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
  value: { alignItems: 'flex-end' },
  tier: { minWidth: 32, textAlign: 'right' },
  tabular: { fontVariant: ['tabular-nums'] },
  youBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: screenGutter,
    paddingVertical: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
