// Detail for one body-graph region: tier, the fastest route to the next tier,
// weekly volume vs. the 10–20 set band, recency, the lifts feeding the tier,
// and a "Train this" hand-off to AI generation.
import Button from '@/components/Button';
import TierBadge from '@/components/TierBadge';
import { Text, useInk } from '@/components/Themed';
import BottomSheet from '@/components/ui/BottomSheet';
import Divider from '@/components/ui/Divider';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import { useTheme } from '@/contexts/ThemeContext';
import { regionMeta } from '@/lib/data/bodyRegions';
import { RegionState } from '@/lib/gamification/bodyGraph';
import {
  formatBest,
  formatGain,
  formatNextTierLine,
  formatSetsPerWeek,
  ordinal,
  SETS_TARGET,
  setsBar,
} from '@/lib/gamification/bodyGraphDisplay';
import { prettyTier } from '@/lib/gamification/strengthDisplay';
import { formatRelativeDate } from '@/lib/ui/formatters';
import { tierFoil } from '@/lib/ui/tierFoil';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { WeightUnit } from '@/types';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface Props {
  region: RegionState | null;
  unit: WeightUnit;
  onClose: () => void;
  onTrain: (region: RegionState) => void;
}

function exerciseName(id: string): string {
  return getExercise(id)?.name ?? id;
}

export default function MuscleDetailSheet({ region, unit, onClose, onTrain }: Props) {
  return (
    <BottomSheet visible={!!region} onClose={onClose} maxHeightRatio={0.8}>
      {region && <SheetBody state={region} unit={unit} onTrain={() => onTrain(region)} />}
    </BottomSheet>
  );
}

function SheetBody({ state, unit, onTrain }: { state: RegionState; unit: WeightUnit; onTrain: () => void }) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const label = regionMeta(state.region).label;
  const bar = setsBar(state.setsPerWeek);
  const barColor = bar.status === 'below' ? ink.muted : currentTheme.colors.primary;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text variant="heading" tone="primary" weight="bold" style={styles.flex}>
          {label}
        </Text>
        {state.tier && <TierBadge tier={state.tier} size="medium" variant="text" showTooltip={false} />}
      </View>
      <Text variant="meta" tone="muted">
        {state.percentile !== null ? `${ordinal(state.percentile)} percentile` : 'Not ranked yet. Log a lift that targets this muscle.'}
      </Text>

      {state.next && (
        <View style={styles.section}>
          <SectionLabel style={styles.tightLabel}>Next rank</SectionLabel>
          <Text variant="body" tone="secondary">
            {formatNextTierLine(state.next, exerciseName(state.next.exerciseId), unit)}
          </Text>
        </View>
      )}

      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <SectionLabel style={styles.tightLabel}>Sets per week</SectionLabel>
          <Text variant="meta" tone="secondary">
            {formatSetsPerWeek(state.setsPerWeek)} · target {SETS_TARGET.min}–{SETS_TARGET.max}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: ink.hairline }]}>
          <View
            style={[
              styles.band,
              {
                left: `${bar.bandStart * 100}%`,
                width: `${(bar.bandEnd - bar.bandStart) * 100}%`,
                backgroundColor: ink.ghost,
              },
            ]}
          />
          <View style={[styles.fill, { width: `${bar.fill * 100}%`, backgroundColor: barColor }]} />
        </View>
      </View>

      <View style={[styles.section, styles.rowBetween]}>
        <SectionLabel style={styles.tightLabel}>Last trained</SectionLabel>
        <Text variant="meta" tone="secondary">
          {state.lastTrained ? formatRelativeDate(state.lastTrained) : 'Not yet'}
        </Text>
      </View>

      {state.lifts.length > 0 && (
        <View style={styles.section}>
          <SectionLabel>Lifts behind this rank</SectionLabel>
          {state.lifts.map((lift, i) => (
            <View key={lift.exerciseId}>
              {i > 0 && <Divider />}
              <View style={styles.liftRow}>
                <View style={styles.lift}>
                  <Text variant="body" weight="medium" tone="primary" numberOfLines={1}>
                    {exerciseName(lift.exerciseId)}
                  </Text>
                  <Text variant="meta" tone="secondary" style={styles.tabular}>
                    {formatBest(lift.metric, lift.best, unit)}
                    {lift.next ? ` · ${formatGain(lift.metric, lift.next.delta, unit)} to ${prettyTier(lift.next.tier)}` : ''}
                  </Text>
                  <SoftBar progress={lift.percentile / 100} color={tierFoil(Math.max(1, lift.percentile)).light} height={4} />
                  {lift.estimate ? <Text variant="meta" tone="muted">Estimate, counts half</Text> : null}
                </View>
                <TierBadge tier={lift.tier} size="medium" variant="text" showTooltip={false} />
              </View>
            </View>
          ))}
        </View>
      )}

      <Button title="Train this" icon="sparkles" onPress={onTrain} style={styles.cta} />
    </ScrollView>
  );
}

const BAR_HEIGHT = 8;

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.sm, paddingBottom: space.lg },
  flex: { flex: 1 },
  lift: { flex: 1, gap: space.xs },
  tabular: { fontVariant: ['tabular-nums'] },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tightLabel: { marginBottom: space.xs },
  section: { marginTop: space.section },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  track: { height: BAR_HEIGHT, borderRadius: radius.pill, overflow: 'hidden', marginTop: space.sm },
  band: { position: 'absolute', top: 0, bottom: 0 },
  fill: { height: BAR_HEIGHT, borderRadius: radius.pill },
  liftRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  cta: { marginTop: space.section },
});
