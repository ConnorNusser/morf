// A muscle's climb: percentile over time through colored rank zones, a dot at
// each rank up, and a dashed line at the next rank. Drag to read any week.
import { Text, useInk } from '@/components/Themed';
import { getStrengthTier, RADAR_TIER_THRESHOLDS, StrengthTier, TIER_THRESHOLDS, tierFloorPercentile } from '@/lib/data/strengthStandards';
import { RankPoint } from '@/lib/gamification/muscleDetail';
import { prettyTier } from '@/lib/gamification/strengthDisplay';
import { formatShortDate } from '@/lib/ui/formatters';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import playHapticFeedback from '@/lib/utils/haptic';
import React, { useId, useState } from 'react';
import { GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

const HEIGHT = 220;
const PAD = 10;
const GUTTER = 34; // room for the rank letters on the right
const MARGIN = 5; // percentile points kept above and below the line

const BANDS = RADAR_TIER_THRESHOLDS.map(t => ({ base: t.label, from: tierFloorPercentile(t.label) }))
  .sort((a, b) => a.from - b.from)
  .map((band, i, all) => ({ ...band, to: all[i + 1]?.from ?? 100, color: tierFoil(Math.max(1, band.from)).light }));

interface Props {
  points: RankPoint[]; // oldest first, at least two
  nextTier: StrengthTier | null;
}

export default function RankChart({ points, nextTier }: Props) {
  const ink = useInk();
  const id = `climb${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const goal = TIER_THRESHOLDS.find(t => t.label === nextTier)?.threshold ?? null;
  const values = points.map(p => p.percentile);
  const min = Math.max(0, Math.min(...values) - MARGIN);
  const max = Math.min(100, Math.max(...values, goal ?? 0) + MARGIN);
  const plot = Math.max(0, width - GUTTER - PAD);
  const x = (i: number) => PAD + (i / (points.length - 1)) * plot;
  const y = (p: number) => HEIGHT * (1 - (p - min) / (max - min));

  const bands = BANDS.filter(b => b.to > min && b.from < max).map(b => ({
    ...b,
    top: y(Math.min(max, b.to)),
    bottom: y(Math.max(min, b.from)),
  }));
  const line = points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(p.percentile)}`).join(' ');
  const lastIndex = points.length - 1;

  const pick = (e: GestureResponderEvent) => {
    const i = Math.max(0, Math.min(lastIndex, Math.round(((e.nativeEvent.locationX - PAD) / plot) * lastIndex)));
    if (i !== picked) {
      setPicked(i);
      playHapticFeedback('selection', false);
    }
  };

  const shown = points[picked ?? lastIndex];
  const latestRankUp = [...points].reverse().find(p => p.rankUp);
  const note = picked === null ? latestRankUp : shown.rankUp ? shown : null;
  const headline =
    note?.rankUp
      ? `Reached ${prettyTier(note.rankUp.tier)} on ${formatShortDate(note.rankUp.date)}`
      : `${prettyTier(getStrengthTier(shown.percentile))} on ${formatShortDate(shown.date)}`;

  return (
    <View>
      <Text variant="body" weight="semiBold" tone="primary">{headline}</Text>
      <Text variant="meta" tone="secondary" style={styles.note}>
        {note?.rankUp?.lift ? `With ${note.rankUp.lift}` : `Stronger than ${shown.percentile}% of lifters`}
      </Text>
      <View
        style={styles.plot}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => picked === null}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderRelease={() => setPicked(null)}
        onResponderTerminate={() => setPicked(null)}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Defs>
              {/* The line takes the color of whichever zone it passes through. */}
              <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={HEIGHT} x2="0" y2="0">
                {bands.flatMap(b => [
                  <Stop key={`${b.base}a`} offset={1 - b.bottom / HEIGHT} stopColor={b.color} />,
                  <Stop key={`${b.base}b`} offset={1 - b.top / HEIGHT} stopColor={b.color} />,
                ])}
              </LinearGradient>
            </Defs>
            {bands.map(b => (
              <React.Fragment key={b.base}>
                <Rect x={0} y={b.top} width={width} height={b.bottom - b.top} fill={b.color} opacity={0.1} />
                {b.bottom - b.top > 20 ? (
                  <SvgText x={width - 10} y={(b.top + b.bottom) / 2 + 6} fill={b.color} fontSize={type.emphasis} fontWeight="700" textAnchor="end">
                    {b.base}
                  </SvgText>
                ) : null}
              </React.Fragment>
            ))}
            {goal !== null ? (
              <>
                <Line x1={0} x2={width - GUTTER} y1={y(goal)} y2={y(goal)} stroke={ink.muted} strokeWidth={1} strokeDasharray="4 4" />
                <SvgText x={PAD} y={y(goal) - 6} fill={ink.secondary} fontSize={type.meta} fontWeight="600">
                  {`Next: ${prettyTier(nextTier!)}`}
                </SvgText>
              </>
            ) : null}
            <Path d={line} stroke={`url(#${id})`} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) =>
              p.rankUp ? <Circle key={p.date} cx={x(i)} cy={y(p.percentile)} r={5} fill={tierFoil(Math.max(1, p.percentile)).light} stroke={ink.primary} strokeWidth={2} /> : null,
            )}
            {picked !== null ? <Line x1={x(picked)} x2={x(picked)} y1={0} y2={HEIGHT} stroke={ink.muted} strokeWidth={1} /> : null}
            <Circle cx={x(picked ?? lastIndex)} cy={y(shown.percentile)} r={6} fill={ink.primary} />
          </Svg>
        ) : null}
      </View>
      <View style={styles.dates}>
        <Text variant="meta" tone="muted">{formatShortDate(points[0].date)}</Text>
        <Text variant="meta" tone="muted">Today</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.xs, marginBottom: space.md },
  plot: { height: HEIGHT, borderRadius: 12, overflow: 'hidden' },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs },
});
