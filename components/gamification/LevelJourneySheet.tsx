// The level journey: your level and what the next one takes, above a trail of
// milestone badges. Levels are plain numbers. Opened from Home and Profile.
import LevelRing from "@/components/gamification/LevelRing";
import LevelTrail from "@/components/gamification/LevelTrail";
import { Text, useInk } from "@/components/Themed";
import ScreenModal from "@/components/ui/ScreenModal";
import { useTheme } from "@/contexts/ThemeContext";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { formatXp, projectNextWorkoutXp } from "@/lib/gamification/levelDisplay";
import { loadLocalLevelSnapshot } from "@/lib/gamification/localLevel";
import { statusAccent } from "@/lib/ui/status";
import { screenGutter, space } from "@/lib/ui/tokens";
import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

interface Props {
  visible: boolean;
  onClose: () => void;
  level: LevelProgress | null;
}

export default function LevelJourneySheet({ visible, onClose, level }: Props) {
  const ink = useInk();
  const { currentTheme } = useTheme();
  const [nextWorkoutXp, setNextWorkoutXp] = useState<number | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadLocalLevelSnapshot()
      .then(({ snapshot }) => setNextWorkoutXp(projectNextWorkoutXp(snapshot.xp)))
      .catch((error) => console.error("Error projecting workout XP:", error));
  }, [visible]);

  if (!level) return null;

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Level journey">
      <View style={[styles.hero, { borderBottomColor: ink.hairline }]}>
        <LevelRing level={level.level} progress={level.progress} size={96} stroke={8} color={statusAccent(currentTheme)} />
        <View style={styles.flex}>
          <Text variant="title" weight="bold" tone="primary" style={styles.tabular}>
            {formatXp(level.xpToNext)} XP to level {level.level + 1}
          </Text>
          {nextWorkoutXp !== null ? (
            <Text variant="meta" tone="secondary" style={styles.tabular}>
              A workout earns about {formatXp(nextWorkoutXp)} XP
            </Text>
          ) : null}
          {level.totalXp > 0 ? (
            <Text variant="meta" tone="secondary" style={styles.tabular}>{formatXp(level.totalXp)} XP so far</Text>
          ) : null}
        </View>
      </View>
      <LevelTrail level={level} nextWorkoutXp={nextWorkoutXp} />
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingHorizontal: screenGutter,
    paddingVertical: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1, gap: space.xs },
  tabular: { fontVariant: ["tabular-nums"] },
});
