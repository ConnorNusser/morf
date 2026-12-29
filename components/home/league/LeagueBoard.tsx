import Card from '@/components/Card';
import Collapse from '@/components/home/league/Collapse';
import LeagueAchievementsModal from '@/components/home/league/LeagueAchievementsModal';
import UserProfileModal from '@/components/profile/UserProfileModal';
import SkeletonCard from '@/components/SkeletonCard';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import StatStrip from '@/components/ui/StatStrip';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/contexts/ThemeContext';
import { StrengthTier } from '@/lib/data/strengthStandards';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { upForGrabs } from '@/lib/gamification/leagueAchievements';
import { recordClosedWeeks } from '@/lib/leagues/recordClosedWeeks';
import { LeagueWeekResult } from '@/lib/leagues/results';
import {
  buildStandings,
  LeagueStandings,
  leagueWinner,
  prPoints,
  weekBounds,
} from '@/lib/leagues/scoring';
import { LeagueStanding, LeagueTopLift, SCORING } from '@/lib/leagues/types';
import { userSyncService } from '@/lib/services/userSyncService';
import { plural } from '@/lib/ui/plural';
import { statusAccent } from '@/lib/ui/status';
import { screenGutter, space } from '@/lib/ui/tokens';
import { DAY_MS, formatCompact, formatVolume } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { RemoteUser } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

const EMBLEMS = {
  trophy: require('@/assets/achievements/trophy.png'),
  sword: require('@/assets/achievements/sword.png'),
};

interface LeagueBoardProps {
  visible: boolean;
  onClose: () => void;
  /** Member whose recap opens on load (defaults to the viewer). */
  initialExpandedUserId?: string | null;
}

const liftName = (exerciseId: string) => getCatalogExercise(exerciseId)?.name ?? exerciseId;

export default function LeagueBoard({ visible, onClose, initialExpandedUserId }: LeagueBoardProps) {
  const ink = useInk();
  const [isLoading, setIsLoading] = useState(false);
  const [standings, setStandings] = useState<LeagueStandings | null>(null);
  const [champion, setChampion] = useState<LeagueStanding | null>(null);
  const [myUser, setMyUser] = useState<RemoteUser | null>(null);
  const [selectedUser, setSelectedUser] = useState<RemoteUser | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [leagueResults, setLeagueResults] = useState<LeagueWeekResult[]>([]);

  const loadLeague = useCallback(async () => {
    setIsLoading(true);
    try {
      const now = new Date();
      const { start, end } = weekBounds(now);
      const prevStart = new Date(start);
      prevStart.setDate(prevStart.getDate() - 7);

      const [me, friends, rows, prevRows] = await Promise.all([
        userSyncService.getCurrentUser(),
        userSyncService.getFriends(),
        userSyncService.getLeagueWeek(start, end),
        userSyncService.getLeagueWeek(prevStart, start),
      ]);
      setMyUser(me);
      if (!me) {
        setStandings(null);
        return;
      }

      const built = buildStandings(rows, friends, me.id);
      setStandings(built);
      setChampion(leagueWinner(buildStandings(prevRows, [], me.id)));
      const target = initialExpandedUserId
        && built.active.some(a => a.userId === initialExpandedUserId)
        ? initialExpandedUserId
        : built.me?.rank != null ? me.id : null;
      setExpandedId(target);
    } catch (error) {
      console.error('Error loading league:', error);
    } finally {
      setIsLoading(false);
    }

    // Record any freshly-closed weeks so league achievements can unlock. Runs
    // after the board renders: it's up to four more RPCs and only feeds the
    // achievements card, so it shouldn't hold the standings behind skeletons.
    try {
      setLeagueResults(await recordClosedWeeks(new Date()));
    } catch (error) {
      console.error('Error recording closed league weeks:', error);
    }
  }, [initialExpandedUserId]);

  useEffect(() => {
    if (visible) loadLeague();
  }, [visible, loadLeague]);

  const daysLeft = useMemo(() => {
    const { end } = weekBounds(new Date());
    return Math.max(1, Math.ceil((end.getTime() - Date.now()) / DAY_MS));
  }, []);

  const me = standings?.me ?? null;
  const active = standings?.active ?? [];
  const grabs = useMemo(
    () => upForGrabs(leagueResults, me?.rank ?? null, active.length),
    [leagueResults, me?.rank, active.length],
  );

  const toggle = (userId: string) => setExpandedId(expandedId === userId ? null : userId);

  const renderBoard = () => {
    if (isLoading) {
      return [1, 2, 3, 4, 5].map(i => <SkeletonCard key={i} variant="leaderboard-row" />);
    }

    // A solo week still renders the board so its one member sees their score.
    if (active.length === 0) {
      return (
        <>
          <EmptyState
            art={EMBLEMS.sword}
            title="Nobody has trained yet"
            subtitle="Log a session to take the lead this week."
          />
          <Scoring />
        </>
      );
    }

    return (
      <>
        {me && <MyWeek me={me} active={active} />}

        <SectionLabel style={styles.section}>Standings</SectionLabel>
        {active.map(row => (
          <View key={row.userId}>
            <StandingRow
              row={row}
              isYou={row.userId === myUser?.id}
              isChampion={row.userId === champion?.userId}
              expanded={expandedId === row.userId}
              onPress={() => toggle(row.userId)}
              onAvatarPress={() =>
                setSelectedUser({
                  id: row.userId,
                  device_id: '',
                  username: row.username,
                  profile_picture_url: row.profilePictureUrl ?? undefined,
                })
              }
            />
            <Collapse open={expandedId === row.userId}>
              <Recap row={row} />
            </Collapse>
          </View>
        ))}

        {champion && (
          <Text variant="meta" tone="secondary" style={styles.note}>
            Last week&apos;s winner: {champion.username}, {formatCompact(champion.points)} points
          </Text>
        )}
        {standings != null && standings.restingFriends.length > 0 && (
          <Text variant="meta" tone="secondary" style={styles.note}>
            Not on the board yet: {standings.restingFriends.map(f => f.user.username).join(', ')}
          </Text>
        )}

        <TouchableOpacity
          style={[styles.line, styles.section]}
          onPress={() => setShowAchievements(true)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Image source={grabs ? emblemFor(grabs.id) : EMBLEMS.trophy} style={styles.emblem} />
          <View style={styles.flex}>
            <Text variant="body" weight="semiBold" tone="primary">League achievements</Text>
            <Text variant="meta" tone="secondary">
              {grabs ? `${grabs.title}: ${grabs.hint}` : 'All earned'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={ink.muted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.line, styles.section]}
          onPress={() => setShowRules(!showRules)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <Text variant="body" weight="semiBold" tone="primary" style={styles.flex}>How scoring works</Text>
          <Ionicons name={showRules ? 'chevron-up' : 'chevron-down'} size={16} color={ink.muted} />
        </TouchableOpacity>
        <Collapse open={showRules}>
          <Scoring />
        </Collapse>
      </>
    );
  };

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Weekly league">
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="meta" tone="secondary" style={styles.note}>
          Resets Monday, {plural(daysLeft, 'day')} left
        </Text>
        {renderBoard()}
      </ScrollView>

      <LeagueAchievementsModal
        visible={showAchievements}
        onClose={() => setShowAchievements(false)}
        results={leagueResults}
        upForGrabsId={grabs?.id}
      />

      <UserProfileModal
        visible={selectedUser !== null}
        onClose={() => setSelectedUser(null)}
        user={selectedUser}
      />
    </ScreenModal>
  );
}

/** Your place, your points, and how far off the lead you are. */
function MyWeek({ me, active }: { me: LeagueStanding; active: LeagueStanding[] }) {
  const { currentTheme } = useTheme();
  if (me.rank == null) {
    return (
      <Card>
        <Text variant="body" tone="secondary">Log a session to join this week.</Text>
      </Card>
    );
  }
  const leader = active[0];
  const status =
    me.rank > 1
      ? `${formatCompact(leader.points - me.points)} points behind ${leader.username}`
      : active.length > 1
        ? `Leading by ${formatCompact(me.points - active[1].points)} points`
        : 'First on the board';
  return (
    <Card style={styles.hero}>
      <View style={styles.line}>
        <Text variant="screenTitle" weight="bold" tone="primary" style={styles.flex}>
          #{me.rank}
          <Text variant="body" tone="secondary"> of {active.length}</Text>
        </Text>
        <Text variant="title" weight="semiBold" tone="primary" style={styles.tabular}>
          {formatCompact(me.points)} points
        </Text>
      </View>
      {me.rank > 1 && leader.points > 0 && (
        <SoftBar progress={me.points / leader.points} color={statusAccent(currentTheme)} />
      )}
      <Text variant="meta" tone="secondary">{status}</Text>
    </Card>
  );
}

interface StandingRowProps {
  row: LeagueStanding;
  isYou: boolean;
  isChampion: boolean;
  expanded: boolean;
  onPress: () => void;
  onAvatarPress: () => void;
}

function StandingRow({ row, isYou, isChampion, expanded, onPress, onAvatarPress }: StandingRowProps) {
  const ink = useInk();
  const { prCount, volumeLbs } = row.breakdown;
  return (
    <TouchableOpacity style={[styles.line, styles.row]} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <Text variant="body" weight="semiBold" tone="secondary" style={[styles.rank, styles.tabular]}>{row.rank}</Text>
      <TouchableOpacity onPress={onAvatarPress} activeOpacity={0.7} accessibilityLabel={`Open ${row.username}'s profile`}>
        <UserAvatar uri={row.profilePictureUrl} username={row.username} size={36} />
      </TouchableOpacity>
      <View style={styles.flex}>
        <View style={styles.name}>
          <Text variant="body" weight={isYou ? 'semiBold' : 'medium'} tone="primary" numberOfLines={1} style={styles.shrink}>
            {isYou ? 'You' : row.username}
          </Text>
          {isChampion && <Image source={EMBLEMS.trophy} style={styles.trophy} />}
        </View>
        <Text variant="meta" tone="secondary" numberOfLines={1}>
          {formatVolume(volumeLbs, 'lbs')}, {prCount > 0 ? plural(prCount, 'PR') : plural(row.sessions, 'session')}
        </Text>
      </View>
      <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>{formatCompact(row.points)}</Text>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={ink.muted} />
    </TouchableOpacity>
  );
}

/** Where a member's points came from: totals, then the lifts that made the week. */
function Recap({ row }: { row: LeagueStanding }) {
  const { volumePoints, prPoints: fromPrs, activeDays } = row.breakdown;
  // Top lifts, plus any PR that falls outside them.
  const lifts = row.topLifts.filter((lift, i) => i < 4 || lift.is_pr);
  return (
    <View style={styles.recap}>
      <StatStrip
        items={[
          { value: activeDays, label: activeDays === 1 ? 'Day' : 'Days' },
          { value: formatCompact(volumePoints), label: 'Volume pts' },
          { value: fromPrs > 0 ? formatCompact(fromPrs) : 'None', label: 'PR pts' },
        ]}
      />
      {lifts.map(lift => <LiftRow key={lift.exercise_id} lift={lift} />)}
    </View>
  );
}

function LiftRow({ lift }: { lift: LeagueTopLift }) {
  return (
    <View style={styles.line}>
      {lift.strength_tier != null && (
        <TierBadge tier={lift.strength_tier as StrengthTier} size="tiny" bordered={false} showTooltip={false} />
      )}
      <View style={styles.flex}>
        <Text variant="meta" tone="primary" numberOfLines={1}>{liftName(lift.exercise_id)}</Text>
        {lift.is_pr && (
          <Text variant="meta" tone="secondary">
            {lift.prior_best != null ? `PR, up from ${Math.round(lift.prior_best)} lbs` : 'First time logged'}
            {`, +${formatCompact(prPoints(lift))} points`}
          </Text>
        )}
      </View>
      <Text variant="meta" weight="semiBold" tone="primary" style={styles.tabular}>
        {Math.round(lift.week_best)} lbs
      </Text>
    </View>
  );
}

function Scoring() {
  return (
    <Text variant="meta" tone="secondary" style={styles.scoring}>
      Every pound you lift is worth {plural(SCORING.pointsPerLb, 'point')}. A PR is worth {SCORING.prMultiplier} times
      its estimated one-rep max, so a 600 lb PR adds {(600 * SCORING.prMultiplier).toLocaleString()} points.
    </Text>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.md, paddingBottom: space.section },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  note: { marginBottom: space.sm },
  section: { marginTop: space.section },
  hero: { gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { paddingVertical: space.md },
  rank: { width: 24 },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  trophy: { width: 14, height: 14 },
  recap: { gap: space.md, paddingBottom: space.lg },
  emblem: { width: 36, height: 36 },
  scoring: { paddingVertical: space.md },
});
