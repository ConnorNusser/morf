// The whole E to S climb as one bar, each tier as wide as the percentiles it covers.
import { Text, useInk } from "@/components/Themed";
import { RADAR_TIER_THRESHOLDS } from "@/lib/data/strengthStandards";
import { tierFoil } from "@/lib/ui/tierFoil";
import { space } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

const SEGMENTS = RADAR_TIER_THRESHOLDS.map((t, i) => ({
  base: t.label,
  start: t.threshold,
  span: (RADAR_TIER_THRESHOLDS[i + 1]?.threshold ?? 100) - t.threshold,
}));

export default function RankLadder({ percentile }: { percentile: number }) {
  const ink = useInk();
  return (
    <View style={styles.ladder}>
      {SEGMENTS.map((s) => {
        const fill = Math.max(0, Math.min(1, (percentile - s.start) / s.span));
        const current = percentile >= s.start && percentile < s.start + s.span;
        return (
          <View key={s.base} style={[styles.seg, { flex: s.span }]}>
            <View style={[styles.track, { backgroundColor: ink.ghost }]}>
              <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: tierFoil(Math.max(1, s.start)).light }]} />
            </View>
            <Text variant="meta" weight={current ? "bold" : "regular"} tone={current ? "primary" : "muted"}>{s.base}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ladder: { flexDirection: "row", gap: 3, marginVertical: space.md },
  seg: { gap: space.xs },
  track: { height: 10, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%" },
});
