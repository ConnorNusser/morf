// Level plate for the feed (and anywhere a level shows inline): a rank-letter
// tile in the rank's hue + "LV 9" in Orbitron, framed. From rank C up the tile
// glints with a looping sheen (faster for higher ranks), so levels read as loot.
import { Text } from "@/components/Themed";
import StatusSheen from "@/components/ui/StatusSheen";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { rankForLevel } from "@/lib/gamification/ranks";
import { rankHue, statusRadius } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

const SHEEN: Record<string, { duration: number; rest: number } | null> = {
  E: null,
  D: null,
  C: { duration: 1000, rest: 4200 },
  B: { duration: 900, rest: 3200 },
  A: { duration: 800, rest: 2400 },
  S: { duration: 700, rest: 1500 },
};

const TILE = 20;

interface Props {
  level?: number;
  delay?: number;
  /** 0..1 through the level: draws a thin EXP bar along the plate's bottom edge. */
  progress?: number;
  /** "md" = header size (bigger tile + number). */
  size?: "sm" | "md";
  /** Always glint (e.g. the viewer's own plate in the header). */
  glint?: boolean;
}

function StatusLevelChip({ level, delay = 0, progress, size = "sm", glint }: Props) {
  if (level == null || level < 1) return null;
  const rank = rankForLevel(level);
  const hue = rankHue(rank.tier);
  const sheen = SHEEN[rank.tier] ?? (glint ? { duration: 1000, rest: 5000 } : null);
  const md = size === "md";
  const tile = md ? TILE + 6 : TILE;
  return (
    <View
      style={[styles.plate, md && styles.plateMd, { borderColor: hue + "80", backgroundColor: hue + "14" }]}
      accessibilityLabel={`Rank ${rank.name}, level ${level}`}
    >
      <View style={[styles.tile, { backgroundColor: hue, height: tile, minWidth: tile + 4 }]}>
        <StatusFontContext.Provider value={true}>
          <Text variant="meta" weight="bold" style={[styles.tileText, md && styles.tileTextMd]}>
            {rank.name.replace("-", "−")}
          </Text>
        </StatusFontContext.Provider>
        {sheen ? <StatusSheen width={tile + 12} duration={sheen.duration} rest={sheen.rest} delay={delay} /> : null}
      </View>
      <StatusFontContext.Provider value={true}>
        <Text variant="meta" weight="bold" style={[styles.lv, md && styles.lvMd, { color: hue }]}>
          LV {level}
        </Text>
      </StatusFontContext.Provider>
      {progress != null ? (
        <View style={[styles.xpTrack, { backgroundColor: hue + "26" }]} pointerEvents="none">
          <View style={[styles.xpFill, { width: `${Math.max(4, Math.min(1, progress) * 100)}%`, backgroundColor: hue }]} />
        </View>
      ) : null}
    </View>
  );
}

export default React.memo(StatusLevelChip);

const styles = StyleSheet.create({
  plate: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs + 2,
    borderWidth: 1,
    borderRadius: statusRadius,
    paddingLeft: 2,
    paddingRight: space.sm,
    paddingVertical: 2,
  },
  tile: {
    minWidth: TILE + 4,
    height: TILE,
    borderRadius: statusRadius - 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    overflow: "hidden",
  },
  tileText: { color: "#0B0C10", fontSize: 11, lineHeight: 14 },
  lv: { fontVariant: ["tabular-nums"], fontSize: 12, lineHeight: 15, letterSpacing: 1 },
  plateMd: { paddingLeft: 3, paddingRight: space.md, paddingVertical: 4, gap: space.sm, overflow: "hidden" },
  tileTextMd: { fontSize: 13, lineHeight: 16 },
  lvMd: { fontSize: 16, lineHeight: 20 },
  xpTrack: { position: "absolute", left: 0, right: 0, bottom: 0, height: 2 },
  xpFill: { height: 2 },
});
