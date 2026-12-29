// Career: everything you have done. Strength and level lead (and make the share
// image), then records, muscles, activity and achievements.
import AchievementBadge from '@/components/gamification/AchievementBadge';
import AchievementModal, { AchievementModalItem } from '@/components/gamification/AchievementModal';
import BodyGraph from '@/components/gamification/BodyGraph';
import MuscleDetailSheet from '@/components/gamification/MuscleDetailSheet';
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import Card from '@/components/Card';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import Stat from '@/components/ui/Stat';
import StatRow from '@/components/ui/StatRow';
import StatusChip from '@/components/ui/StatusChip';
import StrengthHeadline from '@/components/ui/StrengthHeadline';
import { useTheme } from '@/contexts/ThemeContext';
import { useTrainRegion } from '@/hooks/useTrainRegion';
import { PPL_COLORS, PPL_LABELS, PPLCategory } from '@/lib/data/pplCategories';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import {
  Achievement,
  AchievementCategory,
  achievementDisplay,
  summarizeAchievements,
  unlockedIds,
} from '@/lib/gamification/achievements';
import { RegionState } from '@/lib/gamification/bodyGraph';
import { CareerData, loadCareerData } from '@/lib/gamification/careerData';
import { CareerStats, formatCompact, volumeComparison } from '@/lib/gamification/careerStats';
import { LevelProgress } from '@/lib/gamification/levelCurve';
import { formatXp } from '@/lib/gamification/levelDisplay';
import { LiftPR } from '@/lib/gamification/personalRecords';
import { getTierColor, StrengthTier } from '@/lib/data/strengthStandards';
import { TierMilestone } from '@/lib/gamification/tierTimeline';
import { HeatCell, HEAT_OPACITIES, heatLevel, TrainingHeatmap } from '@/lib/gamification/trainingHeatmap';
import { storageService } from '@/lib/storage/storage';
import { formatFullDate as formatDate } from '@/lib/ui/formatters';
import { captureAndShare } from '@/lib/ui/shareUtils';
import { cardSurface, surface } from '@/lib/ui/status';
import { screenGutter, space } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import ViewShot from 'react-native-view-shot';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const cleanExerciseName = (name: string): string => name.replace(/\s*\([^)]*\)\s*$/, '').trim();

// Stable empty set so a dismissed celebration doesn't allocate on every render.
const EMPTY_NEW_IDS: Set<string> = new Set();

export default function CareerModal({ visible, onClose }: Props) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const [data, setData] = useState<CareerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissedNew, setDismissedNew] = useState(false);
  const shareRef = useRef<ViewShot>(null);

  // The "new" highlights to show this view — cleared instantly when the user
  // dismisses the celebration (already persisted as seen on open).
  const newIds = data && !dismissedNew ? data.newIds : EMPTY_NEW_IDS;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const career = await loadCareerData();
      setData(career);
      // Acknowledge unlocks now that the user is viewing them, so the "new"
      // highlights clear next time.
      await storageService.setSeenAchievements(unlockedIds(career.achievements));
    } catch (err) {
      console.error('CareerModal: failed to load', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setDismissedNew(false);
      load();
    }
  }, [visible, load]);

  return (
    <ScreenModal
      visible={visible}
      onClose={onClose}
      title="Career"
      leftAction={
        data ? (
          <IconButton icon="share-outline" onPress={() => captureAndShare(shareRef as React.RefObject<ViewShot>)} />
        ) : undefined
      }
    >
      {loading || !data ? (
        <View style={styles.loading}>
          <ActivityIndicator color={ink.muted} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {newIds.size > 0 ? (
            <NewAchievements
              items={data.achievements.filter(a => newIds.has(a.id))}
              onDismiss={() => setDismissedNew(true)}
            />
          ) : null}
          <ViewShot ref={shareRef} options={{ format: 'png', quality: 1 }}>
            <View style={[styles.share, { backgroundColor: currentTheme.colors.background }]}>
              <StrengthHeadline percentile={data.overall} />
              <LevelLine level={data.level} />
              <LifetimeStats stats={data.stats} />
            </View>
          </ViewShot>
          <PersonalRecords prs={data.prs} stats={data.stats} />
          <BodySection regions={data.bodyGraph} unit={data.stats.unit} onLeave={onClose} />
          <Progression timeline={data.timeline} stats={data.stats} />
          <ConsistencyView heatmap={data.heatmap} unit={data.stats.unit} />
          <Achievements achievements={data.achievements} unlockedAt={data.achievementUnlockedAt} newIds={newIds} />
        </ScrollView>
      )}
    </ScreenModal>
  );
}

function LevelLine({ level }: { level: LevelProgress }) {
  const ink = useInk();
  return (
    <View style={styles.level}>
      <View style={styles.rowBetween}>
        <Text variant="body" weight="semiBold" tone="primary">Level {level.level}</Text>
        <Text variant="meta" tone="muted">{formatXp(level.xpToNext)} XP to level {level.level + 1}</Text>
      </View>
      <SoftBar progress={level.progress} color={ink.secondary} />
    </View>
  );
}

// Achievements earned since you last looked. Shown once, then dismissed.
function NewAchievements({ items, onDismiss }: { items: Achievement[]; onDismiss: () => void }) {
  const ink = useInk();
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);
  // Cap the rows so a first-time user with many unlocked doesn't get a wall.
  const shown = items.slice(0, 4);
  const overflow = items.length - shown.length;
  return (
    <Card>
      <View style={styles.newList}>
        <View style={styles.rowBetween}>
          <Text variant="body" weight="semiBold" tone="primary">
            {items.length === 1 ? 'New achievement' : `${items.length} new achievements`}
          </Text>
          <TouchableOpacity onPress={onDismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dismiss">
            <Ionicons name="close" size={20} color={ink.muted} />
          </TouchableOpacity>
        </View>
        {shown.map(a => (
          <TouchableOpacity
            key={a.id}
            style={styles.newRow}
            activeOpacity={0.7}
            onPress={() => setSpotlight(toSpotlight(a))}
            accessibilityRole="button"
            accessibilityLabel={a.title}
          >
            <AchievementBadge icon={a.icon} emblem={emblemFor(a.id)} rarity={a.rarity} size={40} />
            <View style={styles.flexLabel}>
              <Text variant="body" weight="medium" tone="primary">{a.title}</Text>
              <Text variant="meta" tone="muted">{a.description}</Text>
            </View>
          </TouchableOpacity>
        ))}
        {overflow > 0 ? <Text variant="meta" tone="muted">and {overflow} more</Text> : null}
      </View>
      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} featurable />
    </Card>
  );
}

function LifetimeStats({ stats }: { stats: CareerStats }) {
  if (stats.totalWorkouts === 0) {
    return <Text variant="body" tone="muted">Log a workout to start your lifetime totals.</Text>;
  }
  const comparison = volumeComparison(stats.totalVolume, stats.unit);
  return (
    <View style={styles.stats}>
      <Stat value={formatCompact(stats.totalWorkouts)} label={stats.totalWorkouts === 1 ? 'Workout' : 'Workouts'} style={styles.stat} />
      <Stat value={formatCompact(stats.totalVolume)} unit={stats.unit} label="Lifted" style={styles.stat} />
      <Stat value={stats.longestStreak} unit="wk" label="Best streak" style={styles.stat} />
      <Stat value={formatCompact(stats.daysActive)} label={stats.daysActive === 1 ? 'Active day' : 'Active days'} style={styles.stat} />
      <Stat value={formatCompact(stats.totalSets)} label={stats.totalSets === 1 ? 'Set' : 'Sets'} style={styles.stat} />
      <Stat value={formatCompact(stats.totalReps)} label={stats.totalReps === 1 ? 'Rep' : 'Reps'} style={styles.stat} />
      {comparison ? <Text variant="meta" tone="muted">{comparison}</Text> : null}
    </View>
  );
}

// Best estimated 1RM per main lift, then the all-time bests.
function PersonalRecords({ prs, stats }: { prs: LiftPR[]; stats: CareerStats }) {
  const ink = useInk();
  const { heaviestSet, biggestSessionVolume, unit } = stats;
  if (prs.length === 0 && !heaviestSet && biggestSessionVolume === 0) return null;
  return (
    <View>
      <SectionLabel>Personal records</SectionLabel>
      {prs.map(pr => (
        <View key={pr.exerciseId} style={[styles.record, { borderBottomColor: ink.hairline }]}>
          <View style={styles.flexLabel}>
            <Text variant="body" tone="primary" numberOfLines={1}>{pr.name}</Text>
            <Text variant="meta" tone="muted">{pr.topWeight} {pr.unit} × {pr.topReps} · {formatDate(pr.date)}</Text>
          </View>
          <Text variant="body" weight="semiBold" tone="primary">
            {pr.estimatedOneRM} {pr.unit} <Text variant="meta" tone="muted">1RM</Text>
          </Text>
        </View>
      ))}
      {heaviestSet ? (
        <View style={[styles.record, { borderBottomColor: ink.hairline }]}>
          <View style={styles.flexLabel}>
            <Text variant="body" tone="primary">Heaviest set</Text>
            <Text variant="meta" tone="muted" numberOfLines={1}>
              {cleanExerciseName(getCatalogExercise(heaviestSet.exerciseId)?.name ?? 'Lift')}
            </Text>
          </View>
          <Text variant="body" weight="semiBold" tone="primary">{heaviestSet.weight} {unit} × {heaviestSet.reps}</Text>
        </View>
      ) : null}
      {biggestSessionVolume > 0 ? (
        <StatRow label="Biggest session" value={`${formatCompact(biggestSessionVolume)} ${unit}`} />
      ) : null}
    </View>
  );
}

// ---- Consistency heatmap: last 12 weeks of training days ----
function ConsistencyView({ heatmap, unit }: { heatmap: TrainingHeatmap; unit: string }) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  // Tap a day to reveal its date + volume (the "hover" readout).
  const [selected, setSelected] = useState<HeatCell | null>(null);

  // The actual span shown, so the timeframe is explicit (not just "12 wks").
  const cells = heatmap.weeks.flat();
  const first = cells[0]?.date;
  const lastReal = [...cells].reverse().find(c => !c.future)?.date ?? first;
  const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const range = first && lastReal ? `${fmt(first)} – ${fmt(lastReal)}` : '';

  // A month abbreviation above the first week that lands in a new month.
  const monthLabels = heatmap.weeks.map((week, w) => {
    const m = week[0].date.getMonth();
    const prev = w > 0 ? heatmap.weeks[w - 1][0].date.getMonth() : -1;
    return m !== prev ? week[0].date.toLocaleDateString('en-US', { month: 'short' }) : '';
  });

  return (
    <View>
      <View style={styles.rowBetween}>
        <SectionLabel style={styles.flexLabel}>Activity</SectionLabel>
        <Text variant="meta" tone="muted">{range}</Text>
      </View>
      {selected ? (
        <Text
          variant="meta"
          tone="secondary"
          style={styles.heatCaption}
        >
          {selected.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} ·{' '}
          {selected.split ? PPL_LABELS[selected.split] : 'Mixed'} · {formatCompact(selected.volume)} {unit} lifted
        </Text>
      ) : (
        <Text variant="meta" tone="muted" style={styles.heatCaption}>
          {heatmap.totalDays} active {heatmap.totalDays === 1 ? 'day' : 'days'} in the last 12 weeks. Tap a day to see what you lifted.
        </Text>
      )}
      <View style={styles.heatGrid}>
        {heatmap.weeks.map((week, w) => (
          <View key={w} style={styles.heatCol}>
            {monthLabels[w] ? (
              <Text variant="meta" tone="muted" style={styles.monthLabel}>{monthLabels[w]}</Text>
            ) : null}
            {week.map((cell, d) => {
              const isSel = selected?.date.getTime() === cell.date.getTime();
              const cellStyle = [
                styles.heatCell,
                cell.future
                  ? { backgroundColor: 'transparent', borderWidth: StyleSheet.hairlineWidth, borderColor: ink.ghost }
                  : cell.trained
                    ? { backgroundColor: cell.split ? PPL_COLORS[cell.split] : currentTheme.colors.primary, opacity: HEAT_OPACITIES[heatLevel(cell.intensity)] }
                    : { backgroundColor: surface.card },
                isSel ? { opacity: 1, borderWidth: 1.5, borderColor: ink.primary } : null,
              ];
              return cell.trained && !cell.future ? (
                <TouchableOpacity key={d} activeOpacity={0.7} style={cellStyle} onPress={() => setSelected(isSel ? null : cell)} />
              ) : (
                <View key={d} style={cellStyle} />
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.heatLegend}>
        {(['push', 'pull', 'legs'] as PPLCategory[]).map(s => (
          <View key={s} style={styles.heatLegendKey}>
            <View style={[styles.heatLegendCell, { backgroundColor: PPL_COLORS[s] }]} />
            <Text variant="meta" tone="muted">{PPL_LABELS[s]}</Text>
          </View>
        ))}
        <View style={styles.heatLegendSpacer} />
        <Text variant="meta" tone="muted">Less</Text>
        {HEAT_OPACITIES.map(o => (
          <View key={o} style={[styles.heatLegendCell, { backgroundColor: ink.primary, opacity: o }]} />
        ))}
        <Text variant="meta" tone="muted">More</Text>
      </View>
    </View>
  );
}

// ---- Your body: 16-region body graph; tap a muscle for detail ----
function BodySection({ regions, unit, onLeave }: { regions: RegionState[]; unit: WeightUnit; onLeave: () => void }) {
  const router = useRouter();
  const trainRegion = useTrainRegion();
  const [selected, setSelected] = useState<RegionState | null>(null);

  return (
    <View>
      <SectionLabel>Your body</SectionLabel>
      {regions.length === 0 ? (
        <EmptyState
          icon="body-outline"
          title="Add your bodyweight"
          subtitle="Muscle ranks are relative to bodyweight. Set it in Profile to see yours."
          cta={{
            label: 'Open Profile',
            onPress: () => {
              onLeave();
              router.push('/profile');
            },
          }}
        />
      ) : (
        <BodyGraph regions={regions} onRegionPress={setSelected} />
      )}
      <MuscleDetailSheet
        region={selected}
        unit={unit}
        onClose={() => setSelected(null)}
        onTrain={r => {
          setSelected(null);
          onLeave(); // the Career modal would otherwise cover the Workout tab
          trainRegion(r.region);
        }}
      />
    </View>
  );
}

// ---- When you reached each strength rank ----
function Progression({ timeline, stats }: { timeline: TierMilestone[]; stats: CareerStats }) {
  return (
    <View>
      <SectionLabel>Progression</SectionLabel>
      {stats.firstWorkoutAt ? <StatRow label="Started training" value={formatDate(stats.firstWorkoutAt)} /> : null}
      {timeline.map(m => (
        <StatRow key={m.tier} label="Reached" mark={m.tier} markColor={getTierColor(m.tier as StrengthTier)} value={formatDate(m.date)} />
      ))}
      {timeline.length === 0 ? (
        <Text variant="meta" tone="muted" style={styles.note}>
          Log squat, bench, deadlift or overhead press to track your strength rank over time.
        </Text>
      ) : null}
    </View>
  );
}

// ---- Achievements ----
const ACH_FILTERS: { key: 'all' | AchievementCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'special', label: 'Special' },
  { key: 'strength', label: 'Strength' },
  { key: 'consistency', label: 'Consistency' },
  { key: 'volume', label: 'Volume' },
  { key: 'milestone', label: 'Milestones' },
];

// One achievement mapped to the full-screen spotlight — the same modal the
// History sessions feed opens, so badges behave identically everywhere.
function toSpotlight(a: Achievement): AchievementModalItem {
  const display = achievementDisplay(a);
  const pct = Math.round(a.progress * 100);
  return {
    id: a.id,
    title: display.title,
    description: display.description,
    icon: display.icon,
    rarity: a.rarity,
    unlocked: a.unlocked,
    masked: display.masked,
    progressLabel:
      a.unlocked || display.masked
        ? undefined
        : `${formatCompact(a.current)} / ${formatCompact(a.target)} · ${pct}%`,
  };
}

// Next goal, then a grid grouped by status: in progress, earned, locked.
function Achievements({
  achievements,
  unlockedAt,
  newIds,
}: {
  achievements: Achievement[];
  unlockedAt: Record<string, string>;
  newIds: Set<string>;
}) {
  const ink = useInk();
  const [filter, setFilter] = useState<'all' | AchievementCategory>('all');
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);
  const { nextUp, unlockedCount, total } = summarizeAchievements(achievements);
  const filtered = achievements.filter(a => filter === 'all' || a.category === filter);
  const earnedAt = (a: Achievement) => Date.parse(unlockedAt[a.id] ?? '') || 0;

  const groups = [
    {
      label: 'In progress',
      items: filtered.filter(a => !a.unlocked && !a.hidden && a.progress > 0).sort((a, b) => b.progress - a.progress),
    },
    {
      label: 'Earned',
      // New first, then most recent. Same-day ties go to the target cleared most narrowly.
      items: filtered
        .filter(a => a.unlocked)
        .sort(
          (a, b) =>
            Number(newIds.has(b.id)) - Number(newIds.has(a.id)) ||
            earnedAt(b) - earnedAt(a) ||
            a.current / a.target - b.current / b.target,
        ),
    },
    { label: 'Locked', items: filtered.filter(a => !a.unlocked && (a.hidden || a.progress <= 0)) },
  ].filter(g => g.items.length > 0);

  return (
    <View style={styles.achievements}>
      <View style={styles.rowBetween}>
        <SectionLabel style={styles.flexLabel}>Achievements</SectionLabel>
        <Text variant="meta" tone="muted">{unlockedCount} of {total}</Text>
      </View>
      {nextUp ? (
        <TouchableOpacity style={styles.next} activeOpacity={0.7} onPress={() => setSpotlight(toSpotlight(nextUp))} accessibilityRole="button">
          <AchievementBadge icon={nextUp.icon} emblem={emblemFor(nextUp.id)} rarity={nextUp.rarity} unlocked={false} size={48} />
          <View style={styles.nextText}>
            <Text variant="body" weight="medium" tone="primary">Next: {nextUp.title}</Text>
            <Text variant="meta" tone="muted">{nextUp.description}</Text>
            <SoftBar progress={nextUp.progress} color={ink.secondary} />
          </View>
        </TouchableOpacity>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filters} contentContainerStyle={styles.filtersContent}>
        {ACH_FILTERS.map(f => (
          <StatusChip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </ScrollView>
      {groups.map(g => (
        <View key={g.label} style={styles.group}>
          <Text variant="meta" tone="muted">{g.label}</Text>
          <View style={styles.grid}>
            {g.items.map(a => (
              <AchievementTile key={a.id} achievement={a} isNew={newIds.has(a.id)} onPress={() => setSpotlight(toSpotlight(a))} />
            ))}
          </View>
        </View>
      ))}
      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} featurable />
    </View>
  );
}

// The badge ring carries the rarity color; everything else is neutral.
function AchievementTile({ achievement, isNew, onPress }: { achievement: Achievement; isNew: boolean; onPress: () => void }) {
  const ink = useInk();
  const display = achievementDisplay(achievement);
  const inProgress = !achievement.unlocked && !display.masked;
  const status = achievement.unlocked
    ? isNew ? 'New' : 'Earned'
    : display.masked
      ? 'Secret'
      : `${formatCompact(achievement.current)} of ${formatCompact(achievement.target)}`;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${display.title}. ${status}`}
      style={[cardSurface, styles.tile]}
    >
      <AchievementBadge
        icon={display.icon}
        emblem={emblemFor(achievement.id)}
        rarity={achievement.rarity}
        unlocked={achievement.unlocked}
        isNew={isNew}
        size={44}
      />
      <View>
        <Text variant="meta" weight="medium" tone={achievement.unlocked ? 'primary' : 'secondary'} numberOfLines={1}>{display.title}</Text>
        <Text variant="meta" tone="muted" numberOfLines={1}>{status}</Text>
      </View>
      {inProgress && achievement.progress > 0 ? <SoftBar progress={achievement.progress} color={ink.secondary} height={4} /> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: screenGutter, paddingVertical: space.section, gap: space.section * 1.5 },
  flexLabel: { flex: 1, marginBottom: 0 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  note: { paddingVertical: space.md },

  newList: { gap: space.md },
  newRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },

  // Captured as the share image, so it carries its own background.
  share: { gap: space.section },
  level: { gap: space.sm },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  stat: { width: '33.33%' },

  record: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  heatCaption: { marginTop: space.xs, marginBottom: space.md },
  heatGrid: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.xl },
  heatCol: { gap: space.xs },
  // Floats the month above its column without widening it.
  monthLabel: { position: 'absolute', top: -space.xl, left: 0, width: 40 },
  heatCell: { width: 16, height: 16, borderRadius: 4 },
  heatLegend: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.md, flexWrap: 'wrap' },
  heatLegendKey: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginRight: space.xs },
  heatLegendCell: { width: 12, height: 12, borderRadius: 3 },
  heatLegendSpacer: { flex: 1 },

  achievements: { gap: space.lg },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nextText: { flex: 1, gap: space.xs },
  filters: { marginHorizontal: -screenGutter },
  filtersContent: { gap: space.sm, paddingHorizontal: screenGutter },
  group: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '48.5%', padding: space.md, gap: space.sm },
});
