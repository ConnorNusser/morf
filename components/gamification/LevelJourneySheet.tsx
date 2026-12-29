// The level journey: where you are now, then the milestone levels ahead and
// behind. Levels are plain numbers. Opened from Home and Profile.
import Card from "@/components/Card";
import { Text, useInk } from "@/components/Themed";
import ScreenModal from "@/components/ui/ScreenModal";
import SectionLabel from "@/components/ui/SectionLabel";
import SoftBar from "@/components/ui/SoftBar";
import { LevelProgress, totalXpForLevel } from "@/lib/gamification/levelCurve";
import { formatXp } from "@/lib/gamification/levelDisplay";
import { RANKS } from "@/lib/gamification/ranks";
import { screenGutter, space, xpAccent } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

interface Props {
  visible: boolean;
  onClose: () => void;
  level: LevelProgress | null;
}

// The levels the reward screens celebrate; level 1 is the starting point.
const MILESTONES = RANKS.slice(1).map((r) => r.minLevel);

export default function LevelJourneySheet({ visible, onClose, level }: Props) {
  const ink = useInk();
  if (!level) return null;
  const next = MILESTONES.find((m) => m > level.level);

  return (
    <ScreenModal visible={visible} onClose={onClose} title="Level journey">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.hero}>
          <Text variant="header" weight="bold" tone="primary">Level {level.level}</Text>
          <SoftBar progress={level.progress} color={xpAccent} />
          <Text variant="meta" tone="secondary" style={styles.tabular}>
            {formatXp(level.xpToNext)} XP to level {level.level + 1}. {formatXp(level.totalXp)} XP earned so far.
          </Text>
        </Card>

        <SectionLabel style={styles.label}>Milestones</SectionLabel>
        {MILESTONES.map((m) => {
          const reached = level.level >= m;
          return (
            <View key={m} style={[styles.row, { borderBottomColor: ink.hairline }]}>
              <Ionicons
                name={reached ? "checkmark-circle" : "ellipse-outline"}
                size={20}
                color={reached ? ink.primary : ink.ghost}
              />
              <Text
                variant="body"
                weight={m === next ? "semiBold" : "regular"}
                tone={reached || m === next ? "primary" : "muted"}
                style={styles.flex}
              >
                Level {m}
              </Text>
              <Text variant="meta" tone={m === next ? "secondary" : "muted"} style={styles.tabular}>
                {reached ? "Reached" : `${formatXp(totalXpForLevel(m) - level.totalXp)} XP to go`}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.md, paddingBottom: space.section * 2 },
  hero: { gap: space.md },
  label: { marginTop: space.section },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  tabular: { fontVariant: ["tabular-nums"] },
});
