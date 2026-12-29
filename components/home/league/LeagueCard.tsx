import Card from '@/components/Card';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import NavRow from '@/components/ui/NavRow';
import { buildStandings, weekBounds } from '@/lib/leagues/scoring';
import { LeagueStanding } from '@/lib/leagues/types';
import { userSyncService } from '@/lib/services/userSyncService';
import { space } from '@/lib/ui/tokens';
import { formatCompact } from '@/lib/utils/utils';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface LeagueCardProps {
  /** Open the league board, optionally deep-opening a member's recap. */
  onOpen: (expandUserId?: string) => void;
  onOpenLeaderboard: () => void;
}

/** Home entry point: your weekly league place, and the all-time leaderboards. */
export default function LeagueCard({ onOpen, onOpenLeaderboard }: LeagueCardProps) {
  const ink = useInk();
  const [me, setMe] = useState<LeagueStanding | null>(null);
  const [leader, setLeader] = useState<LeagueStanding | null>(null);
  const [fieldSize, setFieldSize] = useState(0);

  useFocusEffect(
    useCallback(() => {
      const load = async () => {
        const { start, end } = weekBounds(new Date());
        const [user, rows] = await Promise.all([
          userSyncService.getCurrentUser(),
          userSyncService.getLeagueWeek(start, end),
        ]);
        if (!user) return;
        const standings = buildStandings(rows, [], user.id);
        setMe(standings.me);
        setLeader(standings.active[0] ?? null);
        setFieldSize(standings.active.length);
      };
      load().catch(error => console.error('Error loading league card:', error));
    }, []),
  );

  // On the board as soon as you've trained this week, even alone.
  const onBoard = me != null && me.rank != null;
  const status = !onBoard
    ? 'Log a session to join this week'
    : me.rank === 1
      ? fieldSize > 1 ? 'You lead this week' : 'First on the board'
      : `${formatCompact((leader?.points ?? 0) - me.points)} points behind ${leader?.username}`;

  return (
    <Card title="Weekly league">
      <TouchableOpacity
        style={styles.row}
        onPress={() => onOpen(onBoard ? me.userId : undefined)}
        activeOpacity={0.7}
        accessibilityRole="button"
      >
        {onBoard && (
          <Text variant="statHero" weight="bold" tone="primary" style={styles.tabular}>#{me.rank}</Text>
        )}
        <View style={styles.body}>
          {onBoard && (
            <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>
              {formatCompact(me.points)} points
            </Text>
          )}
          <Text variant={onBoard ? 'meta' : 'body'} tone="secondary" numberOfLines={2}>{status}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={ink.muted} />
      </TouchableOpacity>
      <Divider style={styles.divider} />
      <NavRow label="All-time leaderboards" onPress={onOpenLeaderboard} style={styles.lastRow} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { flex: 1, gap: 2 },
  divider: { marginTop: space.md },
  lastRow: { paddingBottom: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
});
