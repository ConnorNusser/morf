// Strength percentile over the last 30 synced days, overall or for one split.
import PercentileRow from '@/components/history/PercentileRow';
import { Text, useInk } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusSegmented from '@/components/ui/StatusSegmented';
import { useTheme } from '@/contexts/ThemeContext';
import { userSyncService } from '@/lib/services/userSyncService';
import { formatShortDate } from '@/lib/ui/formatters';
import { statusAccent } from '@/lib/ui/status';
import { screenGutter, space, trend } from '@/lib/ui/tokens';
import { getPercentileSuffix } from '@/lib/utils/utils';
import { MuscleGroupPercentiles, UserPercentileData } from '@/types';
import React, { useEffect, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

interface StrengthHistoryModalProps {
  visible: boolean;
  onClose: () => void;
}

type Split = 'push' | 'pull' | 'legs';
type Scope = 'overall' | Split;

const SCOPES: { key: Scope; label: string }[] = [
  { key: 'overall', label: 'Overall' },
  { key: 'push', label: 'Push' },
  { key: 'pull', label: 'Pull' },
  { key: 'legs', label: 'Legs' },
];
const SPLIT_MUSCLES: Record<Split, (keyof MuscleGroupPercentiles)[]> = {
  push: ['chest', 'shoulders'],
  pull: ['back', 'arms'],
  legs: ['legs', 'glutes'],
};
const MAX_ENTRIES = 30;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Average of a split's logged muscles; 0 when none are logged.
const splitPercentile = (groups: MuscleGroupPercentiles | null | undefined, split: Split): number => {
  const values = SPLIT_MUSCLES[split].map(m => groups?.[m] ?? 0).filter(v => v > 0);
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
};

const Delta = ({ value }: { value: number }) => (
  <Text variant="meta" weight="semiBold" style={{ color: value > 0 ? trend.up : trend.down }}>
    {value > 0 ? '+' : '−'}
    {Math.abs(value)}
  </Text>
);

export default function StrengthHistoryModal({ visible, onClose }: StrengthHistoryModalProps) {
  const ink = useInk();
  const [data, setData] = useState<UserPercentileData | null>(null);
  const [scope, setScope] = useState<Scope>('overall');

  useEffect(() => {
    if (!visible) {
      setScope('overall');
      return;
    }
    (async () => {
      try {
        const user = await userSyncService.getCurrentUser();
        if (user) setData(await userSyncService.getUserPercentileData(user.id));
      } catch (error) {
        console.error('Error loading strength history:', error);
      }
    })();
  }, [visible]);

  const groups = data?.muscle_groups;
  const current = scope === 'overall' ? Math.round(data?.overall_percentile ?? 0) : splitPercentile(groups, scope);
  // Days before a split was first logged are left out rather than plotted as zero.
  const entries = (data?.percentile_history ?? [])
    .slice(-MAX_ENTRIES)
    .map(h => ({
      date: h.date,
      percentile: scope === 'overall' ? Math.round(h.percentile) : splitPercentile(h.muscleGroups, scope),
    }))
    .filter(e => e.percentile > 0);
  const change = entries.length > 1 ? entries[entries.length - 1].percentile - entries[0].percentile : 0;

  const parts =
    scope === 'overall'
      ? (['push', 'pull', 'legs'] as const).map(s => ({ label: cap(s), percentile: splitPercentile(groups, s) }))
      : SPLIT_MUSCLES[scope].map(m => ({ label: cap(m), percentile: Math.round(groups?.[m] ?? 0) }));

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Strength history">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <StatusSegmented tabs={SCOPES} active={scope} onChange={setScope} />

        {entries.length === 0 ? (
          <EmptyState icon="analytics-outline" title="No history yet" subtitle="Log a main lift to start tracking your strength" />
        ) : (
          <>
            <View style={styles.summary}>
              <Text variant="hero" weight="bold" tone="primary" style={styles.tabular}>
                {current}
                {getPercentileSuffix(current)}
                <Text variant="body" tone="muted">
                  {' percentile'}
                </Text>
              </Text>
              {change !== 0 ? (
                <Text variant="meta" tone="muted">
                  <Delta value={change} /> since {formatShortDate(entries[0].date)}
                </Text>
              ) : null}
            </View>

            {entries.length > 1 ? <PercentileChart entries={entries} /> : null}

            <View style={styles.section}>
              <SectionLabel style={styles.heading}>{scope === 'overall' ? 'By split' : 'By muscle'}</SectionLabel>
              {parts.map(p => (
                <PercentileRow key={p.label} {...p} />
              ))}
            </View>

            <View style={styles.section}>
              <SectionLabel style={styles.heading}>By day</SectionLabel>
              {entries
                .map((entry, i) => ({ ...entry, change: i > 0 ? entry.percentile - entries[i - 1].percentile : 0 }))
                .reverse()
                .map(entry => (
                  <View key={entry.date} style={[styles.row, { borderBottomColor: ink.hairline }]}>
                    <Text variant="body" tone="primary" style={styles.flex}>
                      {formatShortDate(entry.date)}
                    </Text>
                    {entry.change !== 0 ? <Delta value={entry.change} /> : null}
                    <Text variant="body" tone="primary" weight="semiBold" style={styles.rowValue}>
                      {entry.percentile}
                      {getPercentileSuffix(entry.percentile)}
                    </Text>
                  </View>
                ))}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenModal>
  );
}

const CHART = { width: Dimensions.get('window').width - screenGutter * 2, height: 180, left: 32, right: 8, top: 12, bottom: 28 };
const AXIS_FONT = 12; // chart axis labels only

function PercentileChart({ entries }: { entries: { date: string; percentile: number }[] }) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const accent = statusAccent(currentTheme);

  const plotW = CHART.width - CHART.left - CHART.right;
  const plotH = CHART.height - CHART.top - CHART.bottom;
  const values = entries.map(e => e.percentile);
  const min = Math.max(0, Math.min(...values) - 5);
  const max = Math.min(100, Math.max(...values) + 5);

  const points = entries.map((e, i) => ({
    x: CHART.left + (i / (entries.length - 1)) * plotW,
    y: CHART.top + plotH * (1 - (e.percentile - min) / (max - min || 1)),
  }));
  const last = points[points.length - 1];

  return (
    <Svg width={CHART.width} height={CHART.height}>
      {[max, (max + min) / 2, min].map((value, i) => {
        const y = CHART.top + (plotH * i) / 2;
        return (
          <React.Fragment key={i}>
            <Line x1={CHART.left} y1={y} x2={CHART.left + plotW} y2={y} stroke={ink.ghost} strokeWidth={StyleSheet.hairlineWidth} />
            <SvgText x={CHART.left - 8} y={y + 4} fontSize={AXIS_FONT} fill={ink.muted} textAnchor="end">
              {Math.round(value)}
            </SvgText>
          </React.Fragment>
        );
      })}
      <Path
        d={points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
        fill="none"
        stroke={accent}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={last.x} cy={last.y} r={4} fill={accent} />
      <SvgText x={CHART.left} y={CHART.height - 8} fontSize={AXIS_FONT} fill={ink.muted} textAnchor="start">
        {formatShortDate(entries[0].date)}
      </SvgText>
      <SvgText x={CHART.left + plotW} y={CHART.height - 8} fontSize={AXIS_FONT} fill={ink.muted} textAnchor="end">
        {formatShortDate(entries[entries.length - 1].date)}
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  content: { paddingHorizontal: screenGutter, paddingTop: space.lg, paddingBottom: space.section },
  summary: { marginTop: space.section, marginBottom: space.md, gap: space.xs },
  section: { marginTop: space.section },
  heading: { marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  rowValue: { minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
