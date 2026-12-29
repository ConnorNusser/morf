// The Sessions tab: weekly volume, then sessions grouped by week, newest first.
// A session shows its day, what stood out, the lifts and the totals; every set
// is a tap away in WorkoutDetailModal.
import AchievementBadge from "@/components/gamification/AchievementBadge";
import AchievementModal, {
  AchievementModalItem,
} from "@/components/gamification/AchievementModal";
import Card from "@/components/Card";
import WeeklyVolumeCard from "@/components/history/WeeklyVolumeCard";
import { Text, useInk } from "@/components/Themed";
import Badge from "@/components/ui/Badge";
import { PPL_COLORS, PPL_LABELS } from "@/lib/data/pplCategories";
import { emblemFor } from "@/lib/gamification/achievementEmblems";
import { Rarity } from "@/lib/gamification/rarity";
import { SessionRecap } from "@/lib/history/sessionRecap";
import { formatRelativeDate, formatShortDate } from "@/lib/ui/formatters";
import { radius, space, tint, trend } from "@/lib/ui/tokens";
import { LoggedWorkout, WeightUnit } from "@/types";
import React, { useMemo, useState } from "react";
import { View as RNView, StyleSheet, TouchableOpacity } from "react-native";
import { dateKey, DAY_MS, formatCompact, formatMinutes, formatSet, weekStart } from "@/lib/utils/utils";

export interface SessionAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: Rarity;
}

const cleanTitle = (t: string): string | null => {
  const s = (t || "").trim();
  return !s || /^workout\b/i.test(s) ? null : s;
};

const sessionTitle = (recap: SessionRecap): string =>
  cleanTitle(recap.title) ??
  (recap.split ? `${PPL_LABELS[recap.split]} session` : "Workout");

const MAX_LIFTS = 4;

interface WeekGroup {
  key: string;
  label: string;
  sessions: number;
  volume: number;
  recaps: SessionRecap[]; // the visible ones
}

function weekLabel(start: Date): string {
  const weeksAgo = Math.round((weekStart(new Date()).getTime() - start.getTime()) / (7 * DAY_MS));
  if (weeksAgo === 0) return "This week";
  if (weeksAgo === 1) return "Last week";
  return `Week of ${formatShortDate(start.toISOString())}`;
}

// Totals cover the whole week even when only some of its sessions are visible.
function groupByWeek(recaps: SessionRecap[], visibleCount: number): WeekGroup[] {
  const groups = new Map<string, WeekGroup>();
  recaps.forEach((r, i) => {
    const start = weekStart(new Date(r.workout.createdAt));
    const key = dateKey(start);
    let group = groups.get(key);
    if (!group) {
      group = { key, label: weekLabel(start), sessions: 0, volume: 0, recaps: [] };
      groups.set(key, group);
    }
    group.sessions += 1;
    group.volume += r.volumeDisplay;
    if (i < visibleCount) group.recaps.push(r);
  });
  return [...groups.values()].filter((g) => g.recaps.length > 0);
}

function SessionView({
  recap,
  unit,
  achievements,
  last,
  onPress,
  onPressAchievement,
}: {
  recap: SessionRecap;
  unit: WeightUnit;
  achievements?: SessionAchievement[];
  last: boolean;
  onPress: (w: LoggedWorkout) => void;
  onPressAchievement: (a: SessionAchievement, recap: SessionRecap) => void;
}) {
  const ink = useInk();
  const date = new Date(recap.workout.createdAt);
  const accent = recap.split ? PPL_COLORS[recap.split] : ink.secondary;
  const lifts = recap.lineup.slice(0, MAX_LIFTS);
  const more = recap.lineup.length - lifts.length;
  // "Biggest Workout yet" says nothing for an untitled session.
  const headline = recap.pr
    ? `${recap.pr.name.replace(/\s*\([^)]*\)\s*$/, "")} est. max up ${recap.prGainDisplay} ${unit}`
    : cleanTitle(recap.title) || !recap.headline?.startsWith("Biggest")
      ? recap.headline
      : null;
  const totals = [
    recap.volumeDisplay > 0 ? `${formatCompact(recap.volumeDisplay)} ${unit}` : null,
    `${recap.sets} ${recap.sets === 1 ? "set" : "sets"}`,
    recap.durationMin > 0 ? formatMinutes(recap.durationMin) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const delta = recap.comparison?.refLabel === "last session" ? null : recap.comparison?.deltaVolumePct;

  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={() => onPress(recap.workout)}
      style={[
        styles.session,
        !last && {
          borderBottomColor: ink.hairline,
          borderBottomWidth: StyleSheet.hairlineWidth,
        },
      ]}
    >
      <RNView style={[styles.day, { backgroundColor: tint(accent) }]}>
        <Text variant="meta" weight="semiBold" style={{ color: accent }} maxFontSizeMultiplier={1.2}>
          {date.toLocaleDateString("en-US", { weekday: "short" })}
        </Text>
        <Text variant="body" weight="bold" tone="primary" style={styles.tabular} maxFontSizeMultiplier={1.2}>
          {date.getDate()}
        </Text>
      </RNView>

      <RNView style={styles.body}>
        <RNView style={styles.titleRow}>
          <Text variant="body" tone="primary" weight="semiBold" numberOfLines={1} style={styles.title}>
            {sessionTitle(recap)}
          </Text>
          {/* Icon-only badges — titles live in the spotlight modal a tap away. */}
          {(achievements ?? []).slice(0, 3).map((a) => (
            <TouchableOpacity
              key={a.id}
              onPress={() => onPressAchievement(a, recap)}
              activeOpacity={0.7}
              hitSlop={8}
              accessibilityLabel={a.title}
            >
              <AchievementBadge icon={a.icon} emblem={emblemFor(a.id)} rarity={a.rarity} size={20} />
            </TouchableOpacity>
          ))}
          {recap.pr && <Badge label="PR" color={trend.up} />}
        </RNView>
        {headline ? (
          <Text variant="meta" weight="medium" tone="secondary" style={recap.pr && { color: trend.up }} numberOfLines={1}>
            {headline}
          </Text>
        ) : null}

        <RNView style={styles.lifts}>
          {lifts.map((l, i) => (
            <RNView key={i} style={styles.lift}>
              <Text variant="meta" tone="secondary" numberOfLines={1} style={styles.title}>
                {l.name}
              </Text>
              {l.reps > 0 && (
                <Text variant="meta" tone="primary" style={styles.tabular}>
                  {formatSet({ ...l, unit }, { showUnit: false })}
                </Text>
              )}
            </RNView>
          ))}
          {more > 0 && (
            <Text variant="meta" tone="muted">
              {more} more {more === 1 ? "lift" : "lifts"}
            </Text>
          )}
        </RNView>

        <RNView style={styles.titleRow}>
          <Text variant="meta" tone="muted" numberOfLines={1} style={[styles.title, styles.tabular]}>
            {totals}
          </Text>
          {delta ? (
            <Text variant="meta" weight="medium" style={[styles.tabular, { color: delta > 0 ? trend.up : trend.down }]}>
              {delta > 0 ? "+" : ""}{delta}% volume
            </Text>
          ) : null}
        </RNView>
      </RNView>
    </TouchableOpacity>
  );
}

interface SessionsFeedProps {
  recaps: SessionRecap[];
  unit: WeightUnit;
  visibleCount: number;
  onPressSession: (w: LoggedWorkout) => void;
  onToggleShowAll?: () => void;
  totalCount: number;
  achievementsByWorkout?: Record<string, SessionAchievement[]>;
}

export default function SessionsFeed({
  recaps,
  unit,
  visibleCount,
  onPressSession,
  onToggleShowAll,
  totalCount,
  achievementsByWorkout,
}: SessionsFeedProps) {
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);
  const weeks = useMemo(() => groupByWeek(recaps, Math.max(1, visibleCount)), [recaps, visibleCount]);
  if (recaps.length === 0) return null;

  const openSpotlight = (a: SessionAchievement, recap: SessionRecap) => {
    setSpotlight({
      ...a,
      earnedLabel: `${sessionTitle(recap)} · ${formatRelativeDate(recap.workout.createdAt)}`,
    });
  };

  const hasMore = totalCount > visibleCount;
  const showToggle = onToggleShowAll && (hasMore || visibleCount > 8);

  return (
    <RNView>
      <WeeklyVolumeCard recaps={recaps} unit={unit} />

      {weeks.map((week) => (
        <RNView key={week.key}>
          <RNView style={styles.weekHead}>
            <Text variant="body" weight="semiBold" tone="primary">{week.label}</Text>
            <Text variant="meta" tone="secondary" style={styles.tabular}>
              {week.sessions} {week.sessions === 1 ? "session" : "sessions"}
              {week.volume > 0 ? ` · ${formatCompact(week.volume)} ${unit}` : ""}
            </Text>
          </RNView>
          <Card style={styles.weekCard}>
            {week.recaps.map((r, i) => (
              <SessionView
                key={r.workout.id}
                recap={r}
                unit={unit}
                achievements={achievementsByWorkout?.[r.workout.id]}
                last={i === week.recaps.length - 1}
                onPress={onPressSession}
                onPressAchievement={openSpotlight}
              />
            ))}
          </Card>
        </RNView>
      ))}

      {showToggle && (
        <TouchableOpacity style={styles.viewAll} onPress={onToggleShowAll} activeOpacity={0.7}>
          <Text variant="meta" weight="semiBold" tone="secondary">
            {hasMore ? `View all ${totalCount} sessions` : "Show less"}
          </Text>
        </TouchableOpacity>
      )}

      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} featurable />
    </RNView>
  );
}

const styles = StyleSheet.create({
  weekHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: space.lg, marginBottom: space.sm },
  weekCard: { paddingVertical: 0 },
  session: { flexDirection: "row", gap: space.md, paddingVertical: space.lg },
  day: { width: 48, height: 52, borderRadius: radius.control, alignItems: "center", justifyContent: "center" },
  body: { flex: 1 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { flex: 1 },
  tabular: { fontVariant: ["tabular-nums"] },
  lifts: { gap: space.xs, marginVertical: space.sm },
  lift: { flexDirection: "row", gap: space.md },
  viewAll: { paddingVertical: space.lg, alignItems: "center" },
});
