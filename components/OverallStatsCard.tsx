// Overall strength, status-window style (canvas A1): a StatusPanel framed in
// the tier's color, a big glowing tier letter beside the strength rank, the
// E–S ladder as squared segments, and a [QUEST] line for the next tier.
// One component for History, Home, Profile and Career.
import { Text, useInk } from "@/components/Themed";
import StatusPanel from "@/components/ui/StatusPanel";
import StatusTag from "@/components/ui/StatusTag";
import useCountUp from "@/hooks/useCountUp";
import { getStrengthTier, RADAR_TIER_THRESHOLDS, StrengthTier, StrengthTierBase } from "@/lib/data/strengthStandards";
import { getTierBandProgress } from "@/lib/gamification/tierTimeline";
import { OverallStats } from "@/lib/storage/userProfile";
import { STATUS_FONT, statusTrack } from "@/lib/ui/status";
import { hexAlpha, tierFoil } from "@/lib/ui/tierFoil";
import { space, STRENGTH_ANIM_MS } from "@/lib/ui/tokens";
import { getPercentileSuffix } from "@/lib/utils/utils";
import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

interface OverallStatsCardProps {
  stats: OverallStats;
  // Post-workout replay: bar/number animate from this pre-workout percentile to current.
  animateFrom?: number;
  /** Extra style for the outer panel (e.g. to drop its margins inside a fixed-height host). */
  style?: object;
}

// Display glyph for the tier letter: beyond the type scale on purpose.
const LETTER_SIZE = 76;
const SEG_H = 8;

const pretty = (t: string) => t.replace("-", "−");

const SEGMENTS = RADAR_TIER_THRESHOLDS.map((t, i) => {
  const end = RADAR_TIER_THRESHOLDS[i + 1]?.threshold ?? 100;
  return { base: t.label, start: t.threshold, end, span: end - t.threshold };
});

export default function OverallStatsCard({ stats, animateFrom, style }: OverallStatsCardProps) {
  const ink = useInk();
  const percentile = Number.isNaN(stats.overallPercentile) ? 0 : stats.overallPercentile;
  const ranked = percentile > 0;
  const tier = (ranked ? stats.strengthLevel : "E-") as StrengthTier;
  const foil = tierFoil(percentile);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const shown = useCountUp(percentile, { from: animateFrom ?? 0, duration: STRENGTH_ANIM_MS });
  const shownBase = getStrengthTier(shown).charAt(0) as StrengthTierBase;
  const band = getTierBandProgress(percentile);

  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setIsModalOpen(true)} accessibilityRole="button">
        <StatusPanel title="Status" color={foil.light} style={style}>
          <View style={styles.heroRow}>
            {/* Glow via a View shadow: follows the glyph alpha without the text-shadow box. */}
            <View style={[styles.letterGlow, { shadowColor: foil.light }]}>
              <Text style={[styles.letter, { color: foil.light }]} numberOfLines={1}>
                {ranked ? pretty(tier) : "?"}
              </Text>
            </View>
            <View style={styles.rankCol}>
              <Text variant="meta" tone="secondary" style={styles.caps}>
                STRENGTH RANK
              </Text>
              <Text variant="statHero" weight="bold" tone="primary" style={styles.tabular}>
                {ranked ? shown : "—"}
                <Text variant="meta" weight="bold" tone="secondary">
                  {ranked ? `${getPercentileSuffix(shown).toUpperCase()} PCT` : " UNRANKED"}
                </Text>
              </Text>
            </View>
          </View>

          <View style={styles.ladder}>
            {SEGMENTS.map((s) => {
              const segFoil = tierFoil(Math.max(1, s.start));
              const fill = Math.max(0, Math.min(1, (shown - s.start) / s.span));
              const current = ranked && s.base === shownBase;
              const done = ranked && fill >= 1 && !current;
              return (
                <View key={s.base} style={[styles.seg, { flex: s.span }]}>
                  <View
                    style={[
                      styles.segTrack,
                      { backgroundColor: done ? segFoil.color : current ? hexAlpha(segFoil.light, 0.18) : ink.ghost },
                    ]}
                  >
                    {current && fill > 0 ? (
                      <View
                        style={[
                          styles.segFill,
                          { width: `${Math.max(8, fill * 100)}%`, backgroundColor: segFoil.light, shadowColor: segFoil.light },
                        ]}
                      />
                    ) : null}
                  </View>
                  <Text variant="meta" weight="bold" style={{ color: current ? segFoil.light : ink.faint }}>
                    {s.base}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.quest}>
            {ranked && band.nextTier ? (
              <StatusTag tag="Quest" color={foil.light}>
                Raise STRENGTH to rank {pretty(band.nextTier)}. {band.toNext} percentile remaining.
              </StatusTag>
            ) : ranked ? (
              <StatusTag tag="Clear" color={foil.light}>Max tier reached.</StatusTag>
            ) : (
              <StatusTag tag="Quest" color={foil.light}>Log a main lift to reveal your rank.</StatusTag>
            )}
          </View>
        </StatusPanel>
      </TouchableOpacity>
      {isModalOpen &&
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- Lazy import for circular dependency avoidance
        React.createElement(require("./OverallStrengthModal").default, {
          visible: isModalOpen,
          onClose: () => setIsModalOpen(false),
        })}
    </>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: "row", alignItems: "center", gap: space.lg },
  letter: {
    fontFamily: STATUS_FONT.black,
    fontSize: LETTER_SIZE,
    lineHeight: LETTER_SIZE * 1.1,
  },
  letterGlow: { shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  rankCol: { flex: 1, gap: 2 },
  caps: { letterSpacing: statusTrack / 2 },
  tabular: { fontVariant: ["tabular-nums"] },
  ladder: { flexDirection: "row", gap: 3, marginTop: space.md },
  seg: { gap: 6 },
  segTrack: { height: SEG_H, borderRadius: 1 },
  segFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 1,
    shadowOpacity: 0.5,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  quest: { marginTop: space.md },
});
