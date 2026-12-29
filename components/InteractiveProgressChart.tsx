// 1RM over time for one lift: a period picker, the line, and an optional
// 3-month projection drawn in neutral ink. Tap a point for its value.
import { Text, useInk } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusSegmented from '@/components/ui/StatusSegmented';
import { useTheme } from '@/contexts/ThemeContext';
import { calculateAveragePrediction } from '@/lib/data/predictionModels';
import { statusAccent } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { convertWeightForPreference, DAY_MS, dateKey } from '@/lib/utils/utils';
import { UserProgress, WeightUnit } from '@/types';
import React, { useMemo, useState } from 'react';
import { Dimensions, StyleSheet, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';

interface InteractiveProgressChartProps {
  data: UserProgress[];
  /** Only 1RM is charted; kept for existing callers. */
  selectedMetric?: 'oneRM';
  weightUnit: WeightUnit;
  /** 3-month projection in lbs; computed from the visible data when omitted. */
  predictionValue?: number;
  title?: string;
  description?: string;
}

interface DataPoint {
  x: number;
  y: number;
  value: number;
  date: Date;
  isPrediction: boolean;
}

type TimePeriod = '1M' | '3M' | '6M' | '1Y' | 'ALL';

const PERIODS: { key: TimePeriod; label: string }[] = [
  { key: '1M', label: '1M' },
  { key: '3M', label: '3M' },
  { key: '6M', label: '6M' },
  { key: '1Y', label: '1Y' },
  { key: 'ALL', label: 'All' },
];
const PERIOD_MONTHS: Record<Exclude<TimePeriod, 'ALL'>, number> = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12 };

const Y_AXIS_WIDTH = 40;
const CHART_WIDTH = Dimensions.get('window').width - 80;
const CHART_HEIGHT = 200;
const PLOT_WIDTH = CHART_WIDTH - Y_AXIS_WIDTH;
const X_LABEL_WIDTH = 56;
const AXIS_FONT = 12; // chart axis labels only

const periodStart = (period: Exclude<TimePeriod, 'ALL'>): Date => {
  const d = new Date();
  d.setMonth(d.getMonth() - PERIOD_MONTHS[period]);
  return d;
};

// Highest record per day, oldest first.
function bestPerDay(records: UserProgress[]): UserProgress[] {
  const byDay = new Map<string, UserProgress>();
  for (const record of records) {
    const key = dateKey(new Date(record.lastUpdated));
    const existing = byDay.get(key);
    if (!existing || record.personalRecord > existing.personalRecord) byDay.set(key, record);
  }
  return [...byDay.values()].sort((a, b) => new Date(a.lastUpdated).getTime() - new Date(b.lastUpdated).getTime());
}

const roundTo5 = (n: number) => Math.round(n / 5) * 5;

const pointDate = (date: Date) =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });

function InteractiveProgressChart({
  data,
  weightUnit,
  predictionValue,
  title = '1RM over time',
  description,
}: InteractiveProgressChartProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const accent = statusAccent(currentTheme);
  const [selected, setSelected] = useState<number | null>(null);
  const [period, setPeriod] = useState<TimePeriod>('ALL');

  const records = useMemo(() => {
    if (period === 'ALL') return bestPerDay(data);
    const start = periodStart(period);
    return bestPerDay(data.filter(d => new Date(d.lastUpdated) >= start));
  }, [data, period]);

  if (data.length === 0) return null;

  const prediction = predictionValue ?? calculateAveragePrediction(records);
  const toDisplay = (lbs: number) => roundTo5(convertWeightForPreference(lbs, 'lbs', weightUnit));

  const renderPlot = () => {
    const values = records.map(r => toDisplay(r.personalRecord));
    const all = prediction ? [...values, toDisplay(prediction)] : values;
    const max = Math.max(...all);
    const min = Math.min(...all);
    // 10% padding so points don't sit on the edges.
    const pad = (max - min || 1) * 0.1;
    const range = max - min + pad * 2 || 1;
    const yFor = (value: number) => CHART_HEIGHT - ((value - (min - pad)) / range) * CHART_HEIGHT;

    const startMs = (period === 'ALL' ? new Date(records[0].lastUpdated) : periodStart(period)).getTime();
    const spanMs = Date.now() - startMs;

    const points: DataPoint[] = values.map((value, i) => {
      const date = new Date(records[i].lastUpdated);
      const x = spanMs > 0 ? ((date.getTime() - startMs) / spanMs) * PLOT_WIDTH : 0;
      return { x: Math.max(0, Math.min(x, PLOT_WIDTH)), y: yFor(value), value, date, isPrediction: false };
    });
    if (prediction) {
      const value = toDisplay(prediction);
      points.push({ x: PLOT_WIDTH, y: yFor(value), value, date: new Date(Date.now() + 90 * DAY_MS), isPrediction: true });
    }

    const spanDays = Math.ceil(spanMs / DAY_MS);
    const labelCount = spanDays <= 31 ? 3 : 4;
    const xLabels = Array.from({ length: labelCount }, (_, i) => {
      const ratio = i / (labelCount - 1);
      return {
        left: Y_AXIS_WIDTH + ratio * (PLOT_WIDTH - X_LABEL_WIDTH),
        align: i === 0 ? ('left' as const) : i === labelCount - 1 ? ('right' as const) : ('center' as const),
        text: new Date(startMs + spanMs * ratio).toLocaleDateString(
          'en-US',
          spanDays <= 365 ? { month: 'short', day: 'numeric' } : { month: 'short', year: '2-digit' }
        ),
      };
    });

    const active = selected != null ? points[selected] : undefined;

    return (
      <>
        <View style={styles.chart}>
          <View style={styles.yAxis}>
            {[max, (max + min) / 2, min].map((v, i) => (
              <Text key={i} tone="muted" style={styles.axisLabel}>
                {roundTo5(v)}
              </Text>
            ))}
          </View>

          {[0, 0.5, 1].map(ratio => (
            <View key={ratio} style={[styles.gridLine, { top: CHART_HEIGHT * ratio, backgroundColor: ink.ghost }]} />
          ))}

          <View style={styles.plot}>
            {points.slice(1).map((point, i) => {
              const prev = points[i];
              const dx = point.x - prev.x;
              const dy = point.y - prev.y;
              return (
                <View
                  key={`line-${i}`}
                  style={[
                    styles.segment,
                    {
                      left: prev.x,
                      top: prev.y,
                      width: Math.hypot(dx, dy),
                      transform: [{ rotate: `${(Math.atan2(dy, dx) * 180) / Math.PI}deg` }],
                      backgroundColor: point.isPrediction ? ink.ghost : accent,
                    },
                  ]}
                />
              );
            })}

            {points.map((point, i) => {
              const size = i === selected ? 12 : 8;
              return (
                <TouchableOpacity
                  key={`point-${i}`}
                  style={[styles.pointTouch, { left: point.x - 12, top: point.y - 12 }]}
                  onPress={() => setSelected(i === selected ? null : i)}
                  activeOpacity={0.7}
                >
                  <View
                    style={{
                      width: size,
                      height: size,
                      borderRadius: size / 2,
                      backgroundColor: point.isPrediction ? ink.muted : accent,
                    }}
                  />
                </TouchableOpacity>
              );
            })}

            {active && (
              <View
                style={[
                  styles.tooltip,
                  {
                    left: Math.min(Math.max(active.x - 60, 0), PLOT_WIDTH - 120),
                    top: Math.max(active.y - 64, 0),
                    backgroundColor: currentTheme.colors.border,
                  },
                ]}
              >
                <Text variant="meta" weight="semiBold" tone="primary">
                  {active.value} {weightUnit}
                </Text>
                <Text variant="meta" tone="secondary">
                  {active.isPrediction ? 'In 3 months' : pointDate(active.date)}
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.xAxis}>
          {xLabels.map((label, i) => (
            <Text key={i} tone="muted" numberOfLines={1} style={[styles.axisLabel, styles.xLabel, { left: label.left, textAlign: label.align }]}>
              {label.text}
            </Text>
          ))}
        </View>
      </>
    );
  };

  return (
    <TouchableWithoutFeedback onPress={() => setSelected(null)}>
      <View>
        <SectionLabel style={styles.title}>{title}</SectionLabel>
        {description ? (
          <Text variant="meta" tone="muted">
            {description}
          </Text>
        ) : null}
        <View style={styles.periods}>
          <StatusSegmented
            tabs={PERIODS}
            active={period}
            onChange={next => {
              setPeriod(next);
              setSelected(null);
            }}
          />
        </View>
        {records.length > 0 ? (
          renderPlot()
        ) : (
          <Text variant="meta" tone="muted" style={styles.empty}>
            Nothing logged in this period
          </Text>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
}

export default React.memo(InteractiveProgressChart);

const styles = StyleSheet.create({
  title: { marginBottom: 2 },
  periods: { marginTop: space.md, marginBottom: space.lg },
  empty: { textAlign: 'center', paddingVertical: space.section * 2 },
  chart: { width: CHART_WIDTH, height: CHART_HEIGHT, marginVertical: space.sm },
  yAxis: { position: 'absolute', left: 0, top: 0, bottom: 0, width: Y_AXIS_WIDTH, justifyContent: 'space-between' },
  axisLabel: { fontSize: AXIS_FONT, fontVariant: ['tabular-nums'] },
  gridLine: { position: 'absolute', left: Y_AXIS_WIDTH, width: PLOT_WIDTH, height: StyleSheet.hairlineWidth },
  plot: { position: 'absolute', left: Y_AXIS_WIDTH, top: 0, right: 0, bottom: 0 },
  segment: { position: 'absolute', height: 2, transformOrigin: '0 50%' },
  pointTouch: { position: 'absolute', width: 24, height: 24, justifyContent: 'center', alignItems: 'center' },
  tooltip: { position: 'absolute', width: 120, paddingVertical: space.sm, borderRadius: radius.control, alignItems: 'center' },
  xAxis: { height: 20, marginTop: space.xs },
  xLabel: { position: 'absolute', width: X_LABEL_WIDTH },
});
