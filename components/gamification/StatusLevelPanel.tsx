// Account level as a card: "Level 4", XP to the next one, a neutral bar.
// Tap opens the level journey.
import Card from "@/components/Card";
import LevelJourneySheet from "@/components/gamification/LevelJourneySheet";
import { Text } from "@/components/Themed";
import SoftBar from "@/components/ui/SoftBar";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { formatXp } from "@/lib/gamification/levelDisplay";
import { space, xpAccent } from "@/lib/ui/tokens";
import React, { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

/** The bare level line and bar, for use inside another card. */
export function LevelProgressRow({ level }: { level: LevelProgress }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text variant="body" weight="semiBold" tone="primary">Level {level.level}</Text>
        <Text variant="meta" tone="secondary" style={styles.tabular}>
          {formatXp(level.xpToNext)} XP to level {level.level + 1}
        </Text>
      </View>
      <SoftBar progress={level.progress} color={xpAccent} />
    </View>
  );
}

export default function StatusLevelPanel({ level }: { level: LevelProgress }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity activeOpacity={0.7} onPress={() => setOpen(true)} accessibilityRole="button">
        <Card>
          <LevelProgressRow level={level} />
        </Card>
      </TouchableOpacity>
      <LevelJourneySheet visible={open} onClose={() => setOpen(false)} level={level} />
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space.sm },
  tabular: { fontVariant: ["tabular-nums"] },
});
