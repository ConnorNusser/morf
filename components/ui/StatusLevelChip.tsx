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

function StatusLevelChip({ level, delay = 0 }: { level?: number; delay?: number }) {
  if (level == null || level < 1) return null;
  const rank = rankForLevel(level);
  const hue = rankHue(rank.tier);
  const sheen = SHEEN[rank.tier];
  return (
    <View style={[styles.plate, { borderColor: hue + "80", backgroundColor: hue + "14" }]} accessibilityLabel={`Rank ${rank.name}, level ${level}`}>
      <View style={[styles.tile, { backgroundColor: hue }]}>
        <StatusFontContext.Provider value={true}>
          <Text variant="meta" weight="bold" style={styles.tileText}>
            {rank.name.replace("-", "−")}
          </Text>
        </StatusFontContext.Provider>
        {sheen ? <StatusSheen width={TILE + 12} duration={sheen.duration} rest={sheen.rest} delay={delay} /> : null}
      </View>
      <StatusFontContext.Provider value={true}>
        <Text variant="meta" weight="bold" style={[styles.lv, { color: hue }]}>
          LV {level}
        </Text>
      </StatusFontContext.Provider>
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
});
