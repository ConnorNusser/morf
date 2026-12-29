// Muscle ranks: the body map by strength or by training, what's closest to
// ranking up, the full list, and a detail sheet on tap. Used by History and Career.
import BodyGraph from '@/components/gamification/BodyGraph';
import MuscleDetailSheet from '@/components/gamification/MuscleDetailSheet';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import SectionLabel from '@/components/ui/SectionLabel';
import SegmentedTabs from '@/components/ui/SegmentedTabs';
import SoftBar from '@/components/ui/SoftBar';
import { useTheme } from '@/contexts/ThemeContext';
import { useTrainRegion } from '@/hooks/useTrainRegion';
import { regionMeta } from '@/lib/data/bodyRegions';
import { closestRankUps, rankUpsSince, RegionState } from '@/lib/gamification/bodyGraph';
import { formatGain, formatSetsPerWeek, SETS_TARGET } from '@/lib/gamification/bodyGraphDisplay';
import { getTierBandProgress } from '@/lib/gamification/tierTimeline';
import { plural } from '@/lib/ui/plural';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space, trend } from '@/lib/ui/tokens';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

type Mode = 'rank' | 'training';
const MODES: { key: Mode; label: string }[] = [
  { key: 'rank', label: 'Strength' },
  { key: 'training', label: 'Training' },
];

const shortName = (id: string) => (getExercise(id)?.name ?? id).replace(/\s*\([^)]*\)$/, '');

interface Props {
  /** Empty when the profile has no bodyweight. */
  regions: RegionState[];
  /** The same muscles 30 days ago, to show what ranked up. */
  previous?: RegionState[];
  unit: WeightUnit;
  /** Close the surrounding modal before navigating away. */
  onLeave?: () => void;
}

export default function MuscleMap({ regions, previous, unit, onLeave }: Props) {
  const ink = useInk();
  const { currentTheme } = useTheme();
  const router = useRouter();
  const trainRegion = useTrainRegion();
  const [selected, setSelected] = useState<RegionState | null>(null);
  const [mode, setMode] = useState<Mode>('rank');
  const [expanded, setExpanded] = useState(false);

  if (regions.length === 0) {
    return (
      <EmptyState
        icon="body-outline"
        title="Add your bodyweight"
        subtitle="Muscle ranks are relative to bodyweight. Set it in Profile to see yours."
        cta={{
          label: 'Open Profile',
          onPress: () => {
            onLeave?.();
            router.push('/profile');
          },
        }}
      />
    );
  }

  const training = mode === 'training';
  const ranked = regions.filter(r => r.percentile !== null);
  const onTarget = regions.filter(r => r.setsPerWeek >= SETS_TARGET.min).length;
  const rankUps = new Map(previous ? rankUpsSince(previous, regions).map(u => [u.region, u.from]) : []);
  const nextUp = closestRankUps(regions, 3);
  const all = [...regions].sort((a, b) =>
    training ? b.setsPerWeek - a.setsPerWeek : (b.percentile ?? -1) - (a.percentile ?? -1),
  );

  const summary = training
    ? `${onTarget} of ${regions.length} muscles at ${SETS_TARGET.min}+ sets a week`
    : rankUps.size > 0
      ? `${plural(rankUps.size, 'muscle')} ranked up in the last 30 days`
      : `${ranked.length} of ${regions.length} muscles ranked`;

  return (
    <View>
      <SegmentedTabs tabs={MODES} active={mode} onChange={setMode} />
      <Text variant="body" weight="medium" tone="primary" style={styles.summary}>{summary}</Text>
      <BodyGraph regions={regions} mode={mode} onRegionPress={setSelected} />

      {!training && nextUp.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel>Closest to ranking up</SectionLabel>
          {nextUp.map(r => (
            <TouchableOpacity key={r.region} style={styles.next} activeOpacity={0.7} onPress={() => setSelected(r)} accessibilityRole="button">
              <View style={styles.line}>
                <Text variant="body" weight="medium" tone="primary" style={styles.flex}>{regionMeta(r.region).label}</Text>
                <TierBadge tier={r.tier!} variant="text" showTooltip={false} />
                <Ionicons name="arrow-forward" size={14} color={ink.muted} />
                <TierBadge tier={r.next.tier} variant="text" showTooltip={false} />
              </View>
              <SoftBar
                progress={getTierBandProgress(r.percentile ?? 0).progress}
                color={tierFoil(Math.max(1, r.percentile ?? 0)).light}
              />
              <Text variant="meta" tone="secondary">
                {formatGain(r.next.metric, r.next.delta, unit)} more on {shortName(r.next.exerciseId)}{r.next.metric === 'e1rm' ? ' 1RM' : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {expanded ? (
        <View style={styles.section}>
          <SectionLabel>{training ? 'Sets per week' : 'All muscles'}</SectionLabel>
          {all.map(r => (
            <TouchableOpacity key={r.region} style={[styles.row, { borderBottomColor: ink.hairline }]} activeOpacity={0.7} onPress={() => setSelected(r)} accessibilityRole="button">
              <Text variant="body" tone="primary" numberOfLines={1} style={styles.name}>{regionMeta(r.region).label}</Text>
              <SoftBar
                style={styles.flex}
                progress={training ? r.setsPerWeek / SETS_TARGET.min : (r.percentile ?? 0) / 100}
                color={training ? currentTheme.colors.primary : tierFoil(Math.max(1, r.percentile ?? 0)).light}
              />
              <View style={styles.value}>
                {training ? (
                  <Text variant="body" weight="medium" tone="primary" style={styles.tabular}>{formatSetsPerWeek(r.setsPerWeek)}</Text>
                ) : r.tier ? (
                  <>
                    {rankUps.has(r.region) ? <Ionicons name="arrow-up" size={14} color={trend.up} /> : null}
                    <TierBadge tier={r.tier} variant="text" showTooltip={false} />
                  </>
                ) : (
                  <Text variant="meta" tone="muted">None</Text>
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <TouchableOpacity style={styles.toggle} activeOpacity={0.7} onPress={() => setExpanded(v => !v)} accessibilityRole="button">
        <Text variant="meta" weight="semiBold" tone="secondary">
          {expanded ? 'Show less' : `See all ${regions.length} muscles`}
        </Text>
      </TouchableOpacity>

      <MuscleDetailSheet
        region={selected}
        unit={unit}
        onClose={() => setSelected(null)}
        onTrain={r => {
          setSelected(null);
          onLeave?.();
          trainRegion(r.region);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  summary: { marginTop: space.lg, marginBottom: space.md },
  section: { marginTop: space.section },
  next: { gap: space.sm, paddingVertical: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { width: 96 },
  value: { width: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs },
  toggle: { alignItems: 'center', paddingTop: space.lg },
});
