// Strength by muscle group: the rank for the whole body or the tapped muscle,
// the radar, and the lifts behind it.
import Card from '@/components/Card';
import RadarChart from '@/components/RadarChart';
import { Text } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import SoftBar from '@/components/ui/SoftBar';
import { getNextTierInfo, RADAR_TIER_THRESHOLDS } from '@/lib/data/strengthStandards';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import { convertWeightForPreference, getPercentileSuffix } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { MuscleGroup, MuscleGroupPercentiles, TopContribution, WeightUnit } from '@/types';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface StrengthRadarCardProps {
  overallPercentile: number;
  muscleGroups: MuscleGroupPercentiles;
  topContributions: TopContribution[];
  showContributions?: boolean;
  /** Most lifts listed at once. */
  maxContributions?: number;
  weightUnit?: WeightUnit;
}

const GROUPS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes'] as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function StrengthRadarCard({
  overallPercentile,
  muscleGroups,
  topContributions,
  showContributions = true,
  maxContributions = 5,
  weightUnit = 'lbs',
}: StrengthRadarCardProps) {
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const selected = selectedIdx >= 0 ? GROUPS[selectedIdx] : null;

  const chartData = useMemo(
    () => GROUPS.map(g => ({ label: cap(g), value: muscleGroups[g] || 0 })),
    [muscleGroups]
  );

  const contributions = useMemo(() => {
    const sorted = [...topContributions].sort((a, b) => b.percentile - a.percentile);
    if (!selected) return sorted;
    return sorted.filter(c => getCatalogExercise(c.exercise_id)?.primaryMuscles?.includes(selected as MuscleGroup));
  }, [topContributions, selected]);

  const percentile = selected ? muscleGroups[selected] || 0 : overallPercentile;
  const next = getNextTierInfo(percentile);

  return (
    <Card>
      <View style={styles.header}>
        <Text variant="body" weight="semiBold" tone="primary" style={styles.flex}>
          {selected ? cap(selected) : 'Overall'}
        </Text>
        {selected ? (
          <TouchableOpacity onPress={() => setSelectedIdx(-1)} hitSlop={12} accessibilityRole="button">
            <Text variant="meta" weight="semiBold" tone="secondary">
              Show overall
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {percentile > 0 ? (
        <View style={styles.summary}>
          <View style={styles.header}>
            <Text variant="title" weight="bold" tone="primary" style={styles.flex}>
              {percentile}
              {getPercentileSuffix(percentile)}
              <Text variant="meta" tone="muted">
                {' percentile'}
              </Text>
            </Text>
            <TierBadge percentile={percentile} size="large" variant="text" />
          </View>
          <SoftBar progress={percentile / 100} color={tierFoil(percentile).light} />
          <Text variant="meta" tone="muted">
            {next.next
              ? `${next.needed} more percentile ${next.needed === 1 ? 'point' : 'points'} to ${next.next.replace('-', '−')}`
              : 'Top rank reached'}
          </Text>
        </View>
      ) : (
        <Text variant="meta" tone="muted" style={styles.summary}>
          Not logged yet
        </Text>
      )}

      <RadarChart
        data={chartData}
        tiers={RADAR_TIER_THRESHOLDS}
        selectedIndex={selectedIdx}
        onPointPress={setSelectedIdx}
      />

      {showContributions && contributions.length > 0 && (
        <View style={styles.lifts}>
          <Text variant="body" weight="semiBold" tone="primary">
            {selected ? `${cap(selected)} lifts` : 'Lifts'}
          </Text>
          {contributions.slice(0, maxContributions).map(c => (
            <View key={c.exercise_id} style={styles.liftRow}>
              <Text variant="body" tone="primary" numberOfLines={1} style={styles.flex}>
                {c.name}
              </Text>
              {c.weight ? (
                <Text variant="meta" tone="muted" style={styles.tabular}>
                  {Math.round(convertWeightForPreference(c.weight, 'lbs', weightUnit))} {weightUnit}
                </Text>
              ) : null}
              <View style={styles.mark}>
                <TierBadge percentile={c.percentile} size="small" variant="text" showTooltip={false} />
              </View>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  summary: { gap: space.sm, marginTop: space.xs, marginBottom: space.md },
  lifts: { marginTop: space.md },
  liftRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  mark: { minWidth: 40, alignItems: 'flex-end' },
});
