// The level pop-out behind the header badge: how close the next level is, what
// your last workout earned, and what would earn more. Links to the full journey.
import LevelJourneySheet from "@/components/gamification/LevelJourneySheet";
import LevelRing from "@/components/gamification/LevelRing";
import { nextBadge } from "@/components/gamification/LevelTrail";
import { Text } from "@/components/Themed";
import BottomSheet from "@/components/ui/BottomSheet";
import Divider from "@/components/ui/Divider";
import SectionLabel from "@/components/ui/SectionLabel";
import StatusButton from "@/components/ui/StatusButton";
import { useTheme } from "@/contexts/ThemeContext";
import { LevelProgress } from "@/lib/gamification/levelCurve";
import { formatXp, projectNextWorkoutXp, xpLines, xpTips } from "@/lib/gamification/levelDisplay";
import { loadLocalLevelSnapshot } from "@/lib/gamification/localLevel";
import { WorkoutXp } from "@/lib/gamification/xp";
import { plural } from "@/lib/ui/plural";
import { statusAccent, surface } from "@/lib/ui/status";
import { radius, screenGutter, space } from "@/lib/ui/tokens";
import React, { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion, ZoomIn } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

const TIPS = 3;
const RING = 132;
const GLOW = 212;

interface Props {
  visible: boolean;
  onClose: () => void;
  level: LevelProgress | null;
}

export default function LevelSheet({ visible, onClose, level }: Props) {
  const { currentTheme } = useTheme();
  const accent = statusAccent(currentTheme);
  const reduced = useReducedMotion();
  const [last, setLast] = useState<WorkoutXp | undefined>();
  const [nextWorkoutXp, setNextWorkoutXp] = useState<number | null>(null);
  const [journeyOpen, setJourneyOpen] = useState(false);

  useEffect(() => {
    if (!visible) return;
    loadLocalLevelSnapshot()
      .then(({ snapshot }) => {
        setLast(snapshot.xp.workouts.filter((w) => w.total > 0).at(-1));
        setNextWorkoutXp(projectNextWorkoutXp(snapshot.xp));
      })
      .catch((error) => console.error("Error loading XP breakdown:", error));
  }, [visible]);

  if (!level) return null;

  const away = nextWorkoutXp ? Math.ceil(level.xpToNext / nextWorkoutXp) : null;
  const badge = nextBadge(level.level);
  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(180 + i * 60).duration(280));
  const lines = last ? xpLines(last) : [];

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeightRatio={0.9}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} bounces={false}>
        <Animated.View entering={reduced ? undefined : ZoomIn.duration(320)} style={styles.hero}>
          <Svg width={GLOW} height={GLOW} style={styles.glow} pointerEvents="none">
            <Defs>
              <RadialGradient id="glow">
                <Stop offset={0} stopColor={accent} stopOpacity={0.55} />
                <Stop offset={1} stopColor={accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={GLOW / 2} cy={GLOW / 2} r={GLOW / 2} fill="url(#glow)" />
          </Svg>
          <LevelRing level={level.level} progress={level.progress} size={RING} stroke={11} color={accent} />
          <View style={styles.heroText}>
            <Text variant="title" weight="bold" tone="primary" style={styles.tabular}>
              {formatXp(level.xpToNext)} XP to level {level.level + 1}
            </Text>
            {away !== null ? (
              <Text variant="body" tone="secondary">
                {away === 1 ? "Your next workout should do it" : `About ${plural(away, "workout")} away`}
              </Text>
            ) : null}
          </View>
          {badge ? (
            <View style={styles.badge}>
              <Image source={badge.image} style={styles.badgeImage} />
              <Text variant="meta" weight="semiBold" tone="primary">Next badge at level {badge.level}</Text>
            </View>
          ) : null}
        </Animated.View>

        {last ? (
          <View>
            <View style={styles.row}>
              <SectionLabel style={styles.inline}>Last workout</SectionLabel>
              <Text variant="body" weight="bold" style={[styles.tabular, { color: accent }]}>
                +{formatXp(last.total)} XP
              </Text>
            </View>
            {lines.map((line, i) => (
              <Animated.View key={line.label} entering={enter(i)} style={styles.row}>
                <Text variant="body" tone="secondary">{line.label}</Text>
                <Text variant="body" tone="primary" style={styles.tabular}>+{formatXp(line.xp)}</Text>
              </Animated.View>
            ))}
          </View>
        ) : null}

        {last ? <Divider /> : null}

        <View>
          <SectionLabel>{last ? "Earn more next time" : "How to earn XP"}</SectionLabel>
          {xpTips(last).slice(0, last ? TIPS : undefined).map((tip, i) => (
            <Animated.View key={tip.label} entering={enter(lines.length + i)} style={styles.row}>
              <Text variant="body" tone="secondary">{tip.label}</Text>
              <Text variant="body" tone="primary" style={styles.tabular}>{tip.reward}</Text>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
      <StatusButton title="See your level journey" onPress={() => setJourneyOpen(true)} style={styles.button} />

      {/* Inside the sheet: iOS can't present a second modal beside an open one. */}
      <LevelJourneySheet visible={journeyOpen} onClose={() => setJourneyOpen(false)} level={level} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: (GLOW - RING) / 2, gap: space.xl },
  button: { marginHorizontal: screenGutter, marginTop: space.lg },
  hero: { alignItems: "center", gap: space.lg },
  // Centered on the ring; the sheet's top padding leaves it room.
  glow: { position: "absolute", top: (RING - GLOW) / 2, alignSelf: "center" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.sm,
    paddingLeft: space.md,
    paddingRight: space.lg,
    borderRadius: radius.pill,
    backgroundColor: surface.raised,
  },
  badgeImage: { width: 28, height: 28 },
  inline: { marginBottom: 0 },
  heroText: { alignItems: "center", gap: space.xs },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: space.xs },
  tabular: { fontVariant: ["tabular-nums"] },
});
