// Overall strength: rank letter, percentile, the E to S ladder and
// one sentence about the next rank. Used by History, Profile and Career.
import Card from "@/components/Card";
import OverallStrengthModal from "@/components/OverallStrengthModal";
import { Text } from "@/components/Themed";
import RankLadder from "@/components/ui/RankLadder";
import useCountUp from "@/hooks/useCountUp";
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

export default function OverallStatsCard({ stats, animateFrom, style }: OverallStatsCardProps) {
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
              <RankLadder percentile={shown} />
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
});
