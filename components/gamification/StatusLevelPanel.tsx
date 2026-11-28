// Profile level panel, status-window style. A glinting rank crest, "LV N"
// counting up, ten EXP cells that charge one by one (the next cell breathes),
// and a [NEXT RANK] line. Tap opens the level journey.
import { Text } from "@/components/Themed";
import LevelJourneySheet from "@/components/gamification/LevelJourneySheet";
import StatusPanel, { StatusFontContext } from "@/components/ui/StatusPanel";
import StatusSheen from "@/components/ui/StatusSheen";
import StatusTag from "@/components/ui/StatusTag";
import useCountUp from "@/hooks/useCountUp";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { nextRank, rankForLevel } from "@/lib/gamification/ranks";
import { STATUS_FONT, rankHue, statusGlow, statusRadius } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React, { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

const CELLS = 10;
const CREST = 64;

function Cell({ index, lit, next, hue }: { index: number; lit: boolean; next: boolean; hue: string }) {
  const reduced = useReducedMotion();
  const on = useSharedValue(reduced || !lit ? (lit ? 1 : 0) : 0);
  const breathe = useSharedValue(0.35);

  useEffect(() => {
    if (lit && !reduced) on.value = withDelay(250 + index * 70, withTiming(1, { duration: 180 }));
    if (next && !reduced) {
      breathe.value = withDelay(
        250 + CELLS * 70,
        withRepeat(withSequence(withTiming(0.85, { duration: 700 }), withTiming(0.3, { duration: 700 })), -1),
      );
    }
  }, [lit, next, reduced, index, on, breathe]);

  const fill = useAnimatedStyle(() => ({ opacity: next ? breathe.value : on.value }));
  return (
    <View style={[styles.cell, { backgroundColor: hue + "1F" }]}>
      {lit || next ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.cellFill,
            { backgroundColor: hue, shadowColor: hue, shadowOpacity: lit ? statusGlow.bar : 0 },
            fill,
          ]}
        />
      ) : null}
    </View>
  );
}

export default function StatusLevelPanel({ level }: { level: LevelProgress }) {
  const [open, setOpen] = useState(false);
  const rank = rankForLevel(level.level);
  const next = nextRank(level.level);
  const hue = rankHue(rank.tier);
  const shownLevel = useCountUp(level.level, { from: Math.max(1, level.level - 3), duration: 700 });
  const shownXp = useCountUp(level.xpIntoLevel, { from: 0, duration: 900 });
  const litCells = Math.floor(level.progress * CELLS);

  return (
    <>
      <TouchableOpacity activeOpacity={0.85} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Open level journey">
        <StatusPanel title="Level" color={hue}>
          <View style={styles.top}>
            <View style={[styles.crestGlow, { shadowColor: hue }]}>
              <View style={[styles.crest, { backgroundColor: hue }]}>
                <Text style={styles.crestText}>{rank.name.replace("-", "−")}</Text>
                <StatusSheen width={CREST} duration={900} rest={2600} />
              </View>
            </View>
            <View style={styles.readout}>
              <Text variant="meta" tone="secondary" style={styles.caps}>
                RANK {rank.name.replace("-", "−")}
              </Text>
              <Text variant="hero" weight="bold" tone="primary" style={styles.tabular}>
                LV {shownLevel}
              </Text>
              <Text variant="meta" tone="secondary" style={styles.tabular}>
                {shownXp} / {level.xpForNext} EXP
              </Text>
            </View>
          </View>

          <View style={styles.cells}>
            {Array.from({ length: CELLS }, (_, i) => (
              <Cell key={i} index={i} lit={i < litCells} next={i === litCells} hue={hue} />
            ))}
          </View>

          <StatusFontContext.Provider value={false}>
            <View style={styles.next}>
              {next ? (
                <StatusTag tag="Next rank" color={hue}>
                  {next.name.replace("-", "−")} at Lv {next.minLevel} · {Math.max(0, next.minLevel - level.level)} levels · {level.xpToNext} EXP to Lv {level.level + 1}
                </StatusTag>
              ) : (
                <StatusTag tag="Max rank" color={hue}>
                  Top of the ladder. {level.xpToNext} EXP to Lv {level.level + 1}
                </StatusTag>
              )}
            </View>
          </StatusFontContext.Provider>
        </StatusPanel>
      </TouchableOpacity>
      <LevelJourneySheet visible={open} onClose={() => setOpen(false)} level={level} />
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.lg },
  crest: {
    width: CREST,
    height: CREST,
    borderRadius: statusRadius,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  crestGlow: { shadowOpacity: statusGlow.glyph, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  crestText: { fontFamily: STATUS_FONT.black, fontSize: 26, color: "#0B0C10" },
  readout: { flex: 1, gap: 2 },
  caps: { letterSpacing: 2 },
  tabular: { fontVariant: ["tabular-nums"] },
  cells: { flexDirection: "row", gap: 4, marginTop: space.lg },
  cell: { flex: 1, height: 10, borderRadius: 1, overflow: "visible" },
  cellFill: { borderRadius: 1, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  next: { marginTop: space.md },
});
