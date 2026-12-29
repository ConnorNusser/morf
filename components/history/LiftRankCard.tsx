// The rank of one lift: letter, the E to S ladder and what the next rank takes.
import Card from '@/components/Card';
import { Text } from '@/components/Themed';
import RankLadder from '@/components/ui/RankLadder';
import RankTargets from '@/components/ui/RankTargets';
import SectionLabel from '@/components/ui/SectionLabel';
import { formatBest, formatGain, ordinal } from '@/lib/gamification/bodyGraphDisplay';
import { prettyTier } from '@/lib/gamification/strengthDisplay';
import { isRankable, LiftRank, RankProfile } from '@/lib/history/liftRank';
import { STATUS_FONT } from '@/lib/ui/status';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { WeightUnit } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

// Display glyph for the rank letter: beyond the type scale on purpose.
const LETTER_SIZE = 56;

function estimateNote(rank: LiftRank): string {
  const source = rank.basedOn ? getCatalogExercise(rank.basedOn)?.name : null;
  return source
    ? `Estimated from ${source} standards.`
    : 'Estimated. Weights differ between machine brands.';
}

interface Props {
  exerciseId: string;
  rank: LiftRank | null;
  profile: RankProfile | null;
  unit: WeightUnit;
}

export default function LiftRankCard({ exerciseId, rank, profile, unit }: Props) {
  if (!rank || !profile) {
    const reason = !isRankable(exerciseId)
      ? "There's no reliable data to rank this lift against, so it tracks your own progress."
      : profile
        ? 'Log a set to get a rank.'
        : 'Add your bodyweight in Profile to see your rank.';
    return (
      <Card title="Rank">
        <Text variant="body" tone="secondary">{reason}</Text>
      </Card>
    );
  }

  return (
    <>
      <Card title="Rank">
        <View style={styles.row}>
          <Text style={[styles.letter, { color: tierFoil(Math.max(1, rank.percentile)).light }]} numberOfLines={1}>
            {prettyTier(rank.tier)}
          </Text>
          <View style={styles.flex}>
            <Text variant="title" weight="semiBold" tone="primary" style={styles.tabular}>
              {formatBest(rank.metric, rank.best, unit)}
            </Text>
            <Text variant="meta" tone="secondary">{ordinal(rank.percentile)} percentile</Text>
          </View>
        </View>
        <RankLadder percentile={rank.percentile} />
        <Text variant="body" weight="medium" tone="primary">
          {rank.next
            ? `${formatGain(rank.metric, rank.next.delta, unit)} to ${prettyTier(rank.next.tier)}`
            : "You've reached the top rank"}
        </Text>
        {rank.estimate ? (
          <Text variant="meta" tone="muted" style={styles.note}>{estimateNote(rank)}</Text>
        ) : null}
      </Card>
      <SectionLabel style={styles.heading}>What each rank takes</SectionLabel>
      <RankTargets exerciseId={exerciseId} rank={rank} profile={profile} unit={unit} />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  letter: { fontFamily: STATUS_FONT.black, fontSize: LETTER_SIZE, lineHeight: LETTER_SIZE * 1.15 },
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  note: { marginTop: space.xs },
  heading: { marginTop: space.section, marginBottom: space.xs },
});
