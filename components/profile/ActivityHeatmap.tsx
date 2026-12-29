// The last weeks of training: a column per week, a cell per day. Color is the
// day's push/pull/legs focus and strength of color is volume.
import { Text, useInk } from '@/components/Themed';
import { PPL_COLORS, PPL_LABELS, PPLCategory } from '@/lib/data/pplCategories';
import { HEAT_OPACITIES, HeatCell, heatLevel } from '@/lib/gamification/trainingHeatmap';
import { space } from '@/lib/ui/tokens';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const SPLITS: PPLCategory[] = ['push', 'pull', 'legs'];

export default function ActivityHeatmap({ weeks }: { weeks: HeatCell[][] }) {
  const ink = useInk();
  const active = weeks.flat().filter(c => c.trained).length;
  return (
    <View style={styles.wrap}>
      <Text variant="meta" tone="secondary">
        {active} active {active === 1 ? 'day' : 'days'} in {weeks.length} weeks
      </Text>
      <View style={styles.grid}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((cell, d) => (
              <View
                key={d}
                style={[
                  styles.cell,
                  cell.trained
                    ? { backgroundColor: cell.split ? PPL_COLORS[cell.split] : ink.secondary, opacity: HEAT_OPACITIES[heatLevel(cell.intensity)] }
                    : { backgroundColor: cell.future ? ink.hairline : ink.ghost },
                ]}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        {SPLITS.map(s => (
          <View key={s} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: PPL_COLORS[s] }]} />
            <Text variant="meta" tone="muted">{PPL_LABELS[s]}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', gap: 4 },
  week: { flex: 1, gap: 4 },
  cell: { height: 12, borderRadius: 3 },
  legend: { flexDirection: 'row', gap: space.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
