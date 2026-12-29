import Card from '@/components/Card';
import Podium from '@/components/home/league/Podium';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/contexts/ThemeContext';
import { daysLeftInWeek, buildStandings, LeagueStandings, weekBounds } from '@/lib/leagues/scoring';
import { userSyncService } from '@/lib/services/userSyncService';
import { formatOrdinal } from '@/lib/ui/profileHero';
import { plural } from '@/lib/ui/plural';
import { space } from '@/lib/ui/tokens';
import { formatCompact } from '@/lib/utils/utils';
import { RemoteUser } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native';

const TROPHY = require('@/assets/achievements/ornatetrophy.png');
const FACE = 28;

interface LeagueCardProps {
  /** Open the league board, optionally deep-opening a member's recap. */
  onOpen: (expandUserId?: string) => void;
  onOpenLeaderboard: () => void;
}

export interface AllTime {
  leaders: RemoteUser[]; // top three
  myRank: number | null;
}

/** Home entry point: this week's podium, and the all-time leaderboards. */
export default function LeagueCard(props: LeagueCardProps) {
  const [week, setWeek] = useState<LeagueStandings | null | undefined>(undefined);
  const [allTime, setAllTime] = useState<AllTime | null>(null);

  useFocusEffect(
    useCallback(() => {
      const loadWeek = async () => {
        const { start, end } = weekBounds(new Date());
        const [user, rows] = await Promise.all([
          userSyncService.getCurrentUser(),
          userSyncService.getLeagueWeek(start, end),
        ]);
        setWeek(user ? buildStandings(rows, [], user.id) : null);
      };
      const loadAllTime = async () => {
        const [board, mine] = await Promise.all([
          userSyncService.getOverallLeaderboard(),
          userSyncService.getMyOverallStanding(),
        ]);
        setAllTime({ leaders: board.slice(0, 3).map(e => e.user), myRank: mine?.rank ?? null });
      };
      loadWeek().catch(error => console.error('Error loading league card:', error));
      loadAllTime().catch(error => console.error('Error loading all-time standing:', error));
    }, []),
  );

  return <LeagueSummary {...props} week={week} allTime={allTime} />;
}

/** What to say under the podium: your gap, or an invitation. */
function weekStatus({ active, me }: LeagueStandings): string {
  if (active.length === 0) return 'Nobody has trained yet. Log a session to take the lead.';
  if (me?.rank == null) return 'Log a session to join this week.';
  const ahead = me.gapToAhead ? [...active].reverse().find(s => s.points > me.points) : undefined;
  if (ahead) {
    const place = me.rank > 3 ? `You're ${formatOrdinal(me.rank)} of ${active.length}. ` : '';
    return `${place}${formatCompact(ahead.points - me.points)} points to pass ${ahead.username}.`;
  }
  const behind = active.find(s => s.userId !== me.userId);
  if (!behind) return "You're first on the board.";
  return behind.points === me.points ? `Tied with ${behind.username}.` : `You lead by ${formatCompact(me.points - behind.points)} points.`;
}

export function LeagueSummary({ onOpen, onOpenLeaderboard, week, allTime }: LeagueCardProps & {
  /** Undefined while loading, null before you have a league account (made on your first synced session). */
  week: LeagueStandings | null | undefined;
  allTime: AllTime | null;
}) {
  const ink = useInk();
  const { currentTheme } = useTheme();
  const me = week?.me ?? null;

  return (
    <Card>
      <TouchableOpacity
        onPress={() => onOpen(me?.rank != null ? me.userId : undefined)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Weekly league"
      >
        <View style={styles.row}>
          <Text variant="meta" weight="semiBold" tone="secondary" style={styles.flex}>Weekly league</Text>
          <Text variant="meta" tone="secondary">{plural(daysLeftInWeek(), 'day')} left</Text>
        </View>
        <Podium standings={week?.active ?? []} myUserId={me?.userId ?? null} />
        <View style={[styles.floor, { backgroundColor: ink.ghost }]} />
        <View style={styles.row}>
          <Text variant="body" weight="medium" tone="primary" style={styles.flex}>
            {week ? weekStatus(week) : week === null ? 'Log a session to join this week.' : ' '}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={ink.muted} />
        </View>
      </TouchableOpacity>

      <Divider spacing={space.md} />

      <TouchableOpacity style={styles.row} onPress={onOpenLeaderboard} activeOpacity={0.7} accessibilityRole="button">
        <Image source={TROPHY} style={styles.trophy} />
        <View style={styles.flex}>
          <Text variant="body" weight="semiBold" tone="primary" numberOfLines={1}>Leaderboards</Text>
          <Text variant="meta" tone="secondary" numberOfLines={1}>
            {allTime?.myRank != null
              ? `You're ${formatOrdinal(allTime.myRank)} all time`
              : 'All-time strength and lifts'}
          </Text>
        </View>
        {allTime && allTime.leaders.length > 0 ? (
          <View style={styles.faces}>
            {allTime.leaders.map((u, i) => (
              <View key={u.id} style={[styles.face, i > 0 && styles.overlap, { backgroundColor: currentTheme.colors.surface, zIndex: 3 - i }]}>
                <UserAvatar uri={u.profile_picture_url} username={u.username} size={FACE} />
              </View>
            ))}
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={16} color={ink.muted} />
      </TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  floor: { height: 2, marginBottom: space.md },
  trophy: { width: 36, height: 36 },
  faces: { flexDirection: 'row' },
  face: { borderRadius: FACE },
  overlap: { marginLeft: -space.xs },
});
