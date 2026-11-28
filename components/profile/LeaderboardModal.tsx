import IconButton from '@/components/IconButton';
import SkeletonCard from '@/components/SkeletonCard';
import TierBadge from '@/components/TierBadge';
import { Text, useInk, View } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import UserAvatar from '@/components/ui/UserAvatar';
import StatusChip from '@/components/ui/StatusChip';
import StatusLevelChip from '@/components/ui/StatusLevelChip';
import StatusPanel, { StatusFontContext } from '@/components/ui/StatusPanel';
import StatusSegmented from '@/components/ui/StatusSegmented';
import StatusTag from '@/components/ui/StatusTag';
import { statusAccent, statusFrame } from '@/lib/ui/status';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/contexts/ThemeContext';
import { getTierColor, StrengthTier, StrengthTierBase, TIER_COLORS } from '@/lib/data/strengthStandards';
import {
  cutoffDateISO,
  gapToAhead,
  groupByTierBand,
  liftMovement,
  percentileAsOf,
} from '@/lib/gamification/leaderboardInsights';
import { levelPlacement, LevelPlacement, rankLevelBoard, SyncedLevel } from '@/lib/gamification/levelSocial';
import { loadLocalLevel } from '@/lib/gamification/localLevel';
import { getCountryFlag, geoService } from '@/lib/services/geoService';
import { supabase } from '@/lib/services/supabase';
import { LEVEL_BOARD_LIMIT, LevelLeaderboardEntry, userSyncService } from '@/lib/services/userSyncService';
import { storageService } from '@/lib/storage/storage';
import { radius, screenGutter, space, tint, track, trend } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { LeaderboardEntry, MAIN_LIFTS, RemoteUser } from '@/types';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View as RNView,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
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

// Window for the ▲/▼ movement indicators (rank, 1RM, percentile).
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
  const { currentTheme } = useTheme();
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
      { key: 'global', label: 'Global' },
    ];
    if (userCountry) tabs.push({ key: 'country', label: `${getCountryFlag(userCountry)} Country` });
    tabs.push({ key: 'friends', label: 'Friends' });
    return tabs;
  }, [userCountry]);

  // Tier bands only make sense where the sort follows tier (the percentile
  // board). Lift boards sort by absolute 1RM while tiers are bodyweight-
  // relative, so there the tier shows per-row instead.
  const bands = useMemo(
    () => (isOverallSelected ? groupByTierBand(rows, r => r.tier) : null),
    [rows, isOverallSelected],
  );
  const maxValue = rows[0]?.value || 0;
  const unitSuffix = isOverallSelected ? '%' : isLevelSelected ? '' : ' lbs';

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

  const accent = statusAccent(currentTheme);
  const valueText = (v: number) => `${v}${unitSuffix}`;

  const renderAvatar = (user: RemoteUser, size: number) => (
    <UserAvatar uri={user.profile_picture_url} username={user.username} size={size} />
  );

  const renderMovement = (delta: number | null) => {
    if (delta == null || delta === 0) return null;
    const up = delta > 0;
    return (
      <Text variant="meta" weight="bold" style={{ color: up ? trend.up : trend.down }}>
        {up ? '▲' : '▼'}{Math.abs(delta)}
      </Text>
    );
  };

  // Value readout: level plate on the Level board, Orbitron number elsewhere.
  const renderValue = (row: BoardRow, big = false) =>
    isLevelSelected ? (
      <StatusLevelChip level={row.value} />
    ) : (
      <StatusFontContext.Provider value={true}>
        <Text variant={big ? 'title' : 'body'} weight="bold" tone="primary" style={styles.tabular}>
          {row.value}
          <Text variant="meta" tone="muted">{unitSuffix}</Text>
        </Text>
      </StatusFontContext.Provider>
    );

  // ---- Podium: top three, #1 raised in the center ----
  const PODIUM_ORDER = [1, 0, 2];
  const renderPodium = () => {
    const top = rows.slice(0, 3);
    if (top.length === 0) return null;
    return (
      <View style={styles.podium}>
        {PODIUM_ORDER.filter(i => top[i]).map(i => {
          const row = top[i];
          const first = i === 0;
          const hue = row.tier ? getTierColor(row.tier) : accent;
          const isYou = myUser != null && row.user.id === myUser.id;
          return (
            <Animated.View key={`p-${filter}-${selectedExercise}-${row.user.id}`} entering={FadeInDown.duration(260).delay(first ? 0 : 120)} style={styles.podiumSlot}>
              <TouchableOpacity activeOpacity={0.8} onPress={() => handleUserPress(row.user)}>
                <StatusPanel
                  title={first ? '1st' : i === 1 ? '2nd' : '3rd'}
                  strength={first ? 'full' : 'soft'}
                  color={first ? hue : undefined}
                  style={[styles.podiumCard, first && styles.podiumFirst, isYou && { borderColor: accent }]}
                >
                  <RNView style={styles.podiumBody}>
                    {first ? <Ionicons name="trophy" size={16} color={hue} /> : null}
                    {renderAvatar(row.user, first ? 48 : 36)}
                    <Text variant="meta" weight="semiBold" tone="primary" numberOfLines={1} style={styles.podiumName}>
                      {row.user.username}
                    </Text>
                    {renderValue(row, first)}
                    {renderMovement(row.delta)}
                  </RNView>
                </StatusPanel>
              </TouchableOpacity>
            </Animated.View>
          );
        })}
      </View>
    );
  };

  const renderRow = (row: BoardRow, globalIndex: number, last: boolean) => {
    const isYou = myUser != null && row.user.id === myUser.id;
    const barPct = maxValue > 0 ? Math.max(4, Math.round((row.value / maxValue) * 100)) : 0;
    return (
      <Animated.View
        key={`${filter}-${selectedExercise}-${row.user.id}`}
        entering={FadeInDown.duration(200).delay(Math.min(globalIndex, 12) * 30)}
      >
        <TouchableOpacity
          style={[
            styles.entryRow,
            !last && { borderBottomColor: accent + '26', borderBottomWidth: StyleSheet.hairlineWidth },
            isYou && [styles.youRow, statusFrame(accent, 'full')],
          ]}
          onPress={() => handleUserPress(row.user)}
          activeOpacity={0.7}
        >
          {/* Faint share-of-leader bar behind the row. */}
          <RNView pointerEvents="none" style={[styles.relativeBar, { width: `${barPct}%`, backgroundColor: accent + '0F' }]} />

          <RNView style={styles.rankCell}>
            <StatusFontContext.Provider value={true}>
              <Text variant="body" weight="bold" tone={isYou ? undefined : 'secondary'} style={[styles.tabular, isYou && { color: accent }]}>
                {String(globalIndex + 1).padStart(2, '0')}
              </Text>
            </StatusFontContext.Provider>
            {row.rankDelta != null && row.rankDelta !== 0 ? renderMovement(row.rankDelta) : null}
          </RNView>

          {renderAvatar(row.user, 30)}

          <RNView style={styles.userInfo}>
            <RNView style={styles.usernameRow}>
              <Text variant="body" weight={isYou ? 'bold' : 'medium'} tone="primary" numberOfLines={1} style={styles.usernameText}>
                {row.user.username}
              </Text>
              {row.user.country_code ? <Text variant="meta">{getCountryFlag(row.user.country_code)}</Text> : null}
              {isYou ? <StatusTag tag="You" /> : null}
            </RNView>
            {!isOverallSelected && !isLevelSelected && row.tier ? (
              <StatusFontContext.Provider value={true}>
                <Text variant="meta" weight="bold" style={{ color: getTierColor(row.tier) }}>
                  {row.tier.replace('-', '−')}
                </Text>
              </StatusFontContext.Provider>
            ) : null}
          </RNView>

          <RNView style={styles.valueCell}>
            {renderValue(row)}
            {renderMovement(row.delta)}
          </RNView>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const renderBandHeader = (tier: StrengthTierBase) => {
    const color = TIER_COLORS[tier];
    return (
      <RNView style={styles.bandHeader}>
        <StatusTag tag={`${tier} tier`} color={color} />
        <RNView style={[styles.bandRuleFill, { backgroundColor: color + '40' }]} />
      </RNView>
    );
  };

  // Rows after the podium (index ≥ 3), grouped into tier bands on the overall board.
  const boardRows = () => {
    const rest = rows.slice(3);
    if (rest.length === 0) return null;
    if (!bands) return rest.map((row, i) => renderRow(row, i + 3, i === rest.length - 1));
    return bands.map(band => {
      const entries = band.entries
        .map((row, i) => ({ row, idx: band.startIndex + i }))
        .filter(e => e.idx >= 3);
      if (entries.length === 0) return null;
      return (
        <React.Fragment key={`${band.tier ?? 'untiered'}-${band.startIndex}`}>
          {band.tier != null && renderBandHeader(band.tier)}
          {entries.map((e, i) => renderRow(e.row, e.idx, i === entries.length - 1))}
        </React.Fragment>
      );
    });
  };

  const renderEmpty = () => (
    <EmptyState
      art={require('@/assets/achievements/trophy.png')}
      title={filter === 'friends' && !hasFriends ? 'No friends yet' : 'No entries yet'}
      subtitle={
        filter === 'friends' && !hasFriends
          ? 'Add friends from your profile to compare strength'
          : filter === 'country'
          ? 'Be the first to post a lift from your country'
          : 'Complete workouts to appear on the leaderboard'
      }
    />
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <SafeAreaView style={[styles.container, { backgroundColor: currentTheme.colors.background }]}>
        <View style={styles.header}>
          <RNView>
            <StatusFontContext.Provider value={true}>
              <Text variant="screenTitle" weight="bold" tone="primary">Rankings</Text>
            </StatusFontContext.Provider>
            <Text variant="meta" tone="muted">
              {getExerciseName(selectedExercise)} · {filter === 'global' ? 'All lifters' : filter === 'country' ? 'Your country' : 'Friends'}
            </Text>
          </RNView>
          <IconButton icon="close" onPress={onClose} />
        </View>

        <View style={styles.controls}>
          <StatusSegmented tabs={scopeTabs} active={filter} onChange={setFilter} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {availableExercises.map(exerciseId => (
              <StatusChip
                key={exerciseId}
                label={getExerciseName(exerciseId)}
                selected={selectedExercise === exerciseId}
                onPress={() => setSelectedExercise(exerciseId)}
              />
            ))}
          </ScrollView>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {isLoading ? (
            <View style={styles.loading}>
              {[1, 2, 3, 4, 5, 6].map(i => (
                <SkeletonCard key={i} variant="leaderboard-row" />
              ))}
            </View>
          ) : rows.length === 0 ? (
            renderEmpty()
          ) : (
            <>
              {renderPodium()}
              {rows.length > 3 ? (
                <StatusPanel title="Board" strength="soft" style={styles.board}>
                  <StatusFontContext.Provider value={false}>{boardRows()}</StatusFontContext.Provider>
                </StatusPanel>
              ) : null}
            </>
          )}
        </ScrollView>

        {you && !isLoading && (
          <TouchableOpacity
            style={[styles.youBar, statusFrame(accent, 'full'), { backgroundColor: currentTheme.colors.background }]}
            onPress={() => myUser && handleUserPress(myUser)}
            activeOpacity={0.85}
          >
            <StatusFontContext.Provider value={true}>
              <Text variant="title" weight="bold" style={[styles.youRank, { color: accent }]}>
                {you.rank != null ? `#${you.rank}` : `${LEVEL_BOARD_LIMIT}+`}
              </Text>
            </StatusFontContext.Provider>
            {myUser && renderAvatar(myUser, 30)}
            <RNView style={styles.userInfo}>
              <StatusFontContext.Provider value={true}>
                <Text variant="meta" weight="bold" tone="primary" style={styles.caps}>YOUR STANDING</Text>
              </StatusFontContext.Provider>
              {you.rank === 1 ? (
                <StatusTag tag="Champion">Top of the board</StatusTag>
              ) : you.gap != null && you.aheadName ? (
                <StatusTag tag="Quest">
                  {isLevelSelected
                    ? `+${you.gap} EXP to pass @${you.aheadName}`
                    : `+${Math.max(1, Math.ceil(you.gap))}${unitSuffix} to pass @${you.aheadName}`}
                </StatusTag>
              ) : null}
            </RNView>
            {isLevelSelected ? (
              <StatusLevelChip level={you.value} />
            ) : (
              <StatusFontContext.Provider value={true}>
                <Text variant="body" weight="bold" tone="primary" style={styles.tabular}>{valueText(you.value)}</Text>
              </StatusFontContext.Provider>
            )}
          </TouchableOpacity>
        )}

        <UserProfileModal
          visible={showUserProfile}
          onClose={() => setShowUserProfile(false)}
          user={selectedUser}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenGutter,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  controls: { paddingHorizontal: screenGutter, paddingTop: space.sm, gap: space.md },
  chipRow: { gap: space.sm, paddingBottom: space.xs },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: screenGutter, paddingTop: space.xs, paddingBottom: space.section * 2 },
  loading: { gap: space.xs, marginTop: space.lg },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.sm },
  podiumSlot: { flex: 1 },
  podiumCard: { paddingHorizontal: space.sm, paddingBottom: space.md, marginTop: space.lg },
  podiumFirst: { paddingTop: space.xl + space.sm, paddingBottom: space.lg },
  podiumBody: { alignItems: 'center', gap: space.xs },
  podiumName: { maxWidth: '100%' },
  board: { paddingHorizontal: space.sm, paddingTop: space.lg, paddingBottom: space.xs, marginTop: space.lg },
  bandHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, marginBottom: space.xs, paddingHorizontal: space.sm },
  bandRuleFill: { flex: 1, height: StyleSheet.hairlineWidth },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.sm + 2,
    paddingHorizontal: space.sm,
    gap: space.md,
    overflow: 'hidden',
  },
  youRow: { marginVertical: space.xs },
  relativeBar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  rankCell: { width: 34, alignItems: 'center' },
  userInfo: { flex: 1, gap: 2 },
  usernameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  usernameText: { flexShrink: 1 },
  valueCell: { alignItems: 'flex-end', gap: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  caps: { letterSpacing: 1 },
  youBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginHorizontal: screenGutter,
    marginBottom: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  youRank: { minWidth: 44, fontVariant: ['tabular-nums'] },
});
