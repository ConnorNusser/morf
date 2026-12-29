// Volume per week, stacked by push/pull/legs. Tops the Sessions tab.
import Card from "@/components/Card";
import { Text, useInk } from "@/components/Themed";
import { PPL_COLORS, PPL_LABELS, PPLCategory } from "@/lib/data/pplCategories";
import { SessionRecap } from "@/lib/history/sessionRecap";
import { formatShortDate } from "@/lib/ui/formatters";
import { space } from "@/lib/ui/tokens";
import { dateKey, formatCompact, weekStart } from "@/lib/utils/utils";
import { WeightUnit } from "@/types";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

const WEEKS = 8;
const HEIGHT = 88;
const SPLITS: PPLCategory[] = ["push", "pull", "legs"];

interface Week {
  start: Date;
  total: number;
  parts: Record<PPLCategory | "other", number>;
}

function buildWeeks(recaps: SessionRecap[]): Week[] {
  const now = weekStart(new Date());
  const weeks: Week[] = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(now);
    start.setDate(start.getDate() - 7 * (WEEKS - 1 - i));
    return { start, total: 0, parts: { push: 0, pull: 0, legs: 0, other: 0 } };
  });
  const byKey = new Map(weeks.map((w) => [dateKey(w.start), w]));
  for (const r of recaps) {
    const week = byKey.get(dateKey(weekStart(new Date(r.workout.createdAt))));
    if (!week) continue;
    week.total += r.volumeDisplay;
    week.parts[r.split ?? "other"] += r.volumeDisplay;
  }
  return weeks;
}

export default function WeeklyVolumeCard({ recaps, unit }: { recaps: SessionRecap[]; unit: WeightUnit }) {
  const ink = useInk();
  const weeks = useMemo(() => buildWeeks(recaps), [recaps]);
  const max = Math.max(...weeks.map((w) => w.total));
  if (max <= 0) return null;

  const current = weeks[WEEKS - 1];
  const best = weeks.reduce((a, b) => (b.total > a.total ? b : a));

  return (
    <Card title="Weekly volume">
      <View style={styles.head}>
        <Text variant="screenTitle" weight="bold" tone="primary" style={styles.tabular}>
          {formatCompact(current.total)}
          <Text variant="body" weight="regular" tone="secondary"> {unit} this week</Text>
        </Text>
        <Text variant="meta" tone="secondary" style={styles.tabular}>
          Best {formatCompact(best.total)}
        </Text>
      </View>
      <View style={styles.chart}>
        {weeks.map((w) => (
          <View key={dateKey(w.start)} style={styles.column}>
            {w.total > 0 ? (
              ([...SPLITS, "other"] as const).map((s) =>
                w.parts[s] > 0 ? (
                  <View
                    key={s}
                    style={[
                      styles.segment,
                      {
                        height: Math.max(3, (w.parts[s] / max) * (HEIGHT - 6)),
                        backgroundColor: s === "other" ? ink.faint : PPL_COLORS[s],
                      },
                    ]}
                  />
                ) : null,
              )
            ) : (
              <View style={[styles.segment, { height: 3, backgroundColor: ink.ghost }]} />
            )}
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        <Text variant="meta" tone="muted">{formatShortDate(weeks[0].start.toISOString())}</Text>
        <Text variant="meta" tone="muted">This week</Text>
      </View>
      <View style={styles.key}>
        {SPLITS.map((s) => (
          <View key={s} style={styles.keyItem}>
            <View style={[styles.dot, { backgroundColor: PPL_COLORS[s] }]} />
            <Text variant="meta" tone="secondary">{PPL_LABELS[s]}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tabular: { fontVariant: ["tabular-nums"] },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: space.sm, height: HEIGHT, marginTop: space.lg },
  column: { flex: 1, gap: 2 },
  segment: { borderRadius: 3 },
  axis: { flexDirection: "row", justifyContent: "space-between", marginTop: space.xs },
  key: { flexDirection: "row", gap: space.lg, marginTop: space.md },
  keyItem: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
