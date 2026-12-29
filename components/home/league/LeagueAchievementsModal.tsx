import { Text } from '@/components/Themed';
import ScreenModal from '@/components/ui/ScreenModal';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { computeLeagueAchievements } from '@/lib/gamification/leagueAchievements';
import { LeagueWeekResult } from '@/lib/leagues/results';
import { screenGutter, space } from '@/lib/ui/tokens';
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';

interface LeagueAchievementsModalProps {
  visible: boolean;
  onClose: () => void;
  results: LeagueWeekResult[];
  /** The achievement the current week is playing for. */
  upForGrabsId?: string | null;
}

/** Everything the league can pay out: earned, in progress, and this week's target. */
export default function LeagueAchievementsModal({ visible, onClose, results, upForGrabsId }: LeagueAchievementsModalProps) {
  const achievements = useMemo(() => computeLeagueAchievements(results), [results]);
  const earned = achievements.filter(a => a.unlocked).length;

  return (
    <ScreenModal visible={visible} onClose={onClose} title="League achievements" presentation="pageSheet">
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="meta" tone="secondary">
          {earned} of {achievements.length} earned
        </Text>
        {achievements.map(a => {
          const isTarget = a.id === upForGrabsId && !a.unlocked;
          return (
            <View key={a.id} style={styles.row}>
              <Image source={emblemFor(a.id)} style={[styles.emblem, !a.unlocked && !isTarget && styles.locked]} />
              <View style={styles.body}>
                <Text variant="body" weight="semiBold" tone="primary">{a.title}</Text>
                <Text variant="meta" tone="secondary">{a.description}</Text>
                {isTarget && <Text variant="meta" weight="semiBold" tone="primary">Within reach this week</Text>}
              </View>
              <Text variant="meta" weight="semiBold" tone="secondary" style={styles.tabular}>
                {a.unlocked ? 'Earned' : `${a.current}/${a.target}`}
              </Text>
            </View>
          );
        })}
        <Text variant="meta" tone="muted" style={styles.footnote}>
          Wins count with 3 or more people on the board, podiums with 4 or more. The board resets Monday.
        </Text>
      </ScrollView>
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.md, paddingBottom: space.section },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  emblem: { width: 36, height: 36 },
  locked: { opacity: 0.35 },
  body: { flex: 1, gap: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  footnote: { marginTop: space.lg },
});
