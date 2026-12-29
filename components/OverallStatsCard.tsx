// Overall strength: rank letter, percentile, the E to S ladder and
// one sentence about the next rank. Used by History, Profile and Career.
import Card from "@/components/Card";
import OverallStrengthModal from "@/components/OverallStrengthModal";
import { Text, useInk } from "@/components/Themed";
import useCountUp from "@/hooks/useCountUp";
import { RADAR_TIER_THRESHOLDS } from "@/lib/data/strengthStandards";
import { nextTierLine, prettyTier } from "@/lib/gamification/strengthDisplay";
import { OverallStats } from "@/lib/storage/userProfile";
import { STATUS_FONT } from "@/lib/ui/status";
import { tierFoil } from "@/lib/ui/tierFoil";
import { space, STRENGTH_ANIM_MS } from "@/lib/ui/tokens";
import { getPercentileSuffix } from "@/lib/utils/utils";
import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

interface OverallStatsCardProps {
  stats: OverallStats;
  // Post-workout replay: bar/number animate from this pre-workout percentile to current.
  animateFrom?: number;
  style?: object;
}

// Display glyph for the rank letter: beyond the type scale on purpose.
const LETTER_SIZE = 56;

// The whole E to S climb, each tier as wide as the percentiles it covers.
const SEGMENTS = RADAR_TIER_THRESHOLDS.map((t, i) => ({
  base: t.label,
  start: t.threshold,
  span: (RADAR_TIER_THRESHOLDS[i + 1]?.threshold ?? 100) - t.threshold,
}));

export default function OverallStatsCard({ stats, animateFrom, style }: OverallStatsCardProps) {
  const ink = useInk();
  const [open, setOpen] = useState(false);
  const percentile = Number.isNaN(stats.overallPercentile) ? 0 : stats.overallPercentile;
  const ranked = percentile > 0;
  const color = tierFoil(percentile).light;
  const shown = useCountUp(percentile, { from: animateFrom ?? 0, duration: STRENGTH_ANIM_MS });

  return (
    <>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setOpen(true)} accessibilityRole="button">
        <Card title="Overall strength" style={style}>
          {ranked ? (
            <>
              <View style={styles.row}>
                <Text style={[styles.letter, { color }]} numberOfLines={1}>
                  {prettyTier(stats.strengthLevel)}
                </Text>
                <Text variant="title" weight="semiBold" tone="primary" style={styles.tabular}>
                  {shown}{getPercentileSuffix(shown)} percentile
                </Text>
              </View>
              <View style={styles.ladder}>
                {SEGMENTS.map((s) => {
                  const fill = Math.max(0, Math.min(1, (shown - s.start) / s.span));
                  const current = fill > 0 && fill < 1;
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
              <Text variant="meta" tone="secondary">
                {nextTierLine(percentile) ?? "You've reached the top rank"}
              </Text>
            </>
          ) : (
            <Text variant="body" tone="secondary">Log a main lift to get your strength rank.</Text>
          )}
        </Card>
      </TouchableOpacity>
      {open ? <OverallStrengthModal visible onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.lg },
  letter: { fontFamily: STATUS_FONT.black, fontSize: LETTER_SIZE, lineHeight: LETTER_SIZE * 1.15 },
  tabular: { flexShrink: 1, fontVariant: ["tabular-nums"] },
  ladder: { flexDirection: "row", gap: 3, marginVertical: space.md },
  seg: { gap: space.xs },
  track: { height: 10, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%" },
});
