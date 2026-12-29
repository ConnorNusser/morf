// The climb: a winding trail of milestone badges, level 1 at the bottom. The
// path behind you is lit, a marker shows where you stand, and badges further up
// are silhouettes until you reach them.
import { Text, useInk } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { LevelProgress, totalXpForLevel } from "@/lib/gamification/levelCurve";
import { formatXp } from "@/lib/gamification/levelDisplay";
import { RANKS } from "@/lib/gamification/ranks";
import { statusAccent, surface } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React, { useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Polyline, RadialGradient, Stop } from "react-native-svg";

// Every place a level milestone falls, from first steps to the throne.
const BADGES = [
  require("@/assets/achievements/candle.png"),
  require("@/assets/achievements/boot.png"),
  require("@/assets/achievements/torch.png"),
  require("@/assets/achievements/dumbbell.png"),
  require("@/assets/achievements/bronzehelm.png"),
  require("@/assets/achievements/sword.png"),
  require("@/assets/achievements/barbell.png"),
  require("@/assets/achievements/steelhelm.png"),
  require("@/assets/achievements/warhammer.png"),
  require("@/assets/achievements/cape.png"),
  require("@/assets/achievements/banner.png"),
  require("@/assets/achievements/bronzetrophy.png"),
  require("@/assets/achievements/laurel.png"),
  require("@/assets/achievements/trophy.png"),
  require("@/assets/achievements/championbelt.png"),
  require("@/assets/achievements/ornatetrophy.png"),
  require("@/assets/achievements/crown.png"),
  require("@/assets/achievements/throne.png"),
];
const STOPS = RANKS.map((r) => r.minLevel);

/** The next badge up the trail, or null once you hold them all. */
export function nextBadge(level: number) {
  const i = STOPS.findIndex((min) => min > level);
  return i < 0 ? null : { level: STOPS[i], image: BADGES[i] };
}

const GAP = 124;
const BADGE = 68;
const SWAY = 72;
const PAD = 80;
const GLOW = 110;
const MARKER = 22;
const HEIGHT = PAD * 2 + GAP * (STOPS.length - 1);
// Your marker sits between two badges, clear of both; the ring shows exact XP.
const BETWEEN = 0.47;
const LABEL_GAP = BADGE / 2 + space.md;

interface Props {
  level: LevelProgress;
  /** XP the next session will likely earn, for "about 3 workouts away". */
  nextWorkoutXp: number | null;
}

export default function LevelTrail({ level, nextWorkoutXp }: Props) {
  const ink = useInk();
  const { currentTheme } = useTheme();
  const accent = statusAccent(currentTheme);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const width = size?.width ?? 0;

  // Trail position: whole numbers are badges, fractions are between two.
  const at = STOPS.reduce((found, min, i) => (level.level >= min ? i : found), 0);
  const next = at + 1 < STOPS.length ? at + 1 : null;
  const here = next === null ? at : at + BETWEEN;

  const point = (t: number) => ({ x: width / 2 + SWAY * Math.sin((t * Math.PI) / 2), y: HEIGHT - PAD - t * GAP });
  const path = (to: number) => {
    const steps = Math.max(1, Math.round(to * 16));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const p = point((i / steps) * to);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    }).join(" ");
  };
  const you = point(here);

  return (
    <View style={styles.flex} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size ? (
        <ScrollView
          contentOffset={{ x: 0, y: Math.max(0, Math.min(HEIGHT - size.height, you.y - size.height * 0.6)) }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ height: HEIGHT }}>
            <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
              <Defs>
                <RadialGradient id="here" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={accent} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={accent} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={you.x} cy={you.y} r={GLOW} fill="url(#here)" />
              <Polyline points={path(STOPS.length - 1)} stroke={ink.ghost} strokeWidth={6} strokeDasharray="0.1 14" strokeLinecap="round" fill="none" />
              {here > 0 ? <Polyline points={path(here)} stroke={accent} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
            </Svg>

            {STOPS.map((min, i) => {
              const { x, y } = point(i);
              const reached = i <= at;
              const isNext = i === next;
              const toGo = totalXpForLevel(min) - level.totalXp;
              const workouts = nextWorkoutXp ? Math.ceil(toGo / nextWorkoutXp) : null;
              const onRight = x > width / 2 + 1;
              return (
                <React.Fragment key={min}>
                  <View
                    style={[
                      styles.badge,
                      { left: x - BADGE / 2, top: y - BADGE / 2, backgroundColor: currentTheme.colors.background },
                      reached || isNext ? { borderColor: accent } : { borderColor: ink.ghost },
                      isNext && styles.next,
                    ]}
                  >
                    <View style={[styles.disc, { backgroundColor: surface.raised }]}>
                      <Image source={BADGES[i]} style={[styles.art, !reached && !isNext && { tintColor: ink.ghost }]} />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.label,
                      { top: y - 24 },
                      onRight ? { right: width - x + LABEL_GAP, alignItems: "flex-end" } : { left: x + LABEL_GAP },
                    ]}
                  >
                    <Text variant={isNext ? "title" : "body"} weight="semiBold" tone={reached || isNext ? "primary" : "muted"}>
                      Level {min}
                    </Text>
                    {!reached ? (
                      <Text variant="meta" tone={isNext ? "secondary" : "muted"} style={styles.tabular}>
                        {isNext && workouts !== null && workouts <= 20
                          ? workouts === 1 ? "Next workout" : `About ${workouts} workouts`
                          : `${formatXp(toGo)} XP`}
                      </Text>
                    ) : null}
                  </View>
                </React.Fragment>
              );
            })}

            {next !== null ? (
              <>
                <Marker x={you.x} y={you.y} color={accent} ring={ink.primary} />
                <View style={[styles.you, { top: you.y - 14, backgroundColor: ink.primary }, you.x > width / 2 ? { right: width - you.x + MARKER } : { left: you.x + MARKER }]}>
                  <Text variant="meta" weight="bold" style={{ color: currentTheme.colors.background }}>You</Text>
                </View>
              </>
            ) : null}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

function Marker({ x, y, color, ring }: { x: number; y: number; color: string; ring: string }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    pulse.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1);
  }, [reduced, pulse]);
  const wave = useAnimatedStyle(() => ({ opacity: 0.6 * (1 - pulse.value), transform: [{ scale: 1 + pulse.value * 1.8 }] }));
  const place = { left: x - MARKER / 2, top: y - MARKER / 2 };
  return (
    <>
      <Animated.View style={[styles.marker, place, { backgroundColor: color }, wave]} />
      <View style={[styles.marker, place, { backgroundColor: color, borderColor: ring, borderWidth: 3 }]} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badge: { position: "absolute", width: BADGE, height: BADGE, borderRadius: BADGE / 2, borderWidth: 3, overflow: "hidden" },
  next: { transform: [{ scale: 1.2 }] },
  disc: { flex: 1, alignItems: "center", justifyContent: "center" },
  art: { width: 40, height: 40, resizeMode: "contain" },
  label: { position: "absolute", minHeight: 48, justifyContent: "center" },
  marker: { position: "absolute", width: MARKER, height: MARKER, borderRadius: MARKER / 2 },
  you: { position: "absolute", height: 28, justifyContent: "center", paddingHorizontal: space.md, borderRadius: 14 },
  tabular: { fontVariant: ["tabular-nums"] },
});
