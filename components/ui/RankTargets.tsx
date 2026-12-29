// What a lift needs for each rank from C to S.
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import { StrengthTierBase, tierFloorPercentile } from '@/lib/data/strengthStandards';
import { formatBest, formatGain } from '@/lib/gamification/bodyGraphDisplay';
import { LiftRank, RankProfile, valueForPercentile } from '@/lib/history/liftRank';
import { space } from '@/lib/ui/tokens';
import { WeightUnit } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const TIERS: StrengthTierBase[] = ['C', 'B', 'A', 'S'];

interface Props {
  exerciseId: string;
  rank: Pick<LiftRank, 'metric' | 'best'>;
  profile: RankProfile;
  unit: WeightUnit;
}

export default function RankTargets({ exerciseId, rank, profile, unit }: Props) {
  const ink = useInk();
  return (
    <View>
      {TIERS.map(tier => {
        const target = valueForPercentile(exerciseId, rank.metric, tierFloorPercentile(tier), profile);
        if (target === null) return null;
        return (
          <View key={tier} style={[styles.row, { borderBottomColor: ink.hairline }]}>
            <View style={styles.mark}>
              <TierBadge tier={tier} variant="text" showTooltip={false} />
            </View>
            <Text variant="body" tone="primary" weight="medium" style={styles.target}>
              {formatBest(rank.metric, target, unit)}
            </Text>
            <Text variant="meta" tone="muted">
              {rank.best >= target ? 'Reached' : `${formatGain(rank.metric, target - rank.best, unit)} to go`}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  mark: { width: 32, alignItems: 'flex-start' },
  target: { flex: 1, fontVariant: ['tabular-nums'] },
});
