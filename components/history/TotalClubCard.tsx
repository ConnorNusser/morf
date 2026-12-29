// The big three total as a climb to the 1,000 lb club: one cell per 100 lb,
// colored by the lift that earned it, with the clubs marked along the way.
import Card from '@/components/Card';
import AchievementBadge from '@/components/gamification/AchievementBadge';
import AchievementModal, { AchievementModalItem } from '@/components/gamification/AchievementModal';
import { Text, useInk } from '@/components/Themed';
import useCountUp from '@/hooks/useCountUp';
import { PPL_COLORS } from '@/lib/data/pplCategories';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { computeMainLiftPRs } from '@/lib/gamification/personalRecords';
import { computeStrengthFeats } from '@/lib/gamification/strengthFeats';
import { space, STRENGTH_ANIM_MS, track } from '@/lib/ui/tokens';
import { LoggedWorkout } from '@/types';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

const STEP = 100; // lb per cell
const HEADLINE_CLUB = 1000; // always on the scale, so there is something to chase
const FILL_MS = 360;

const LIFTS = [
  { id: 'squat-barbell', label: 'Squat', color: PPL_COLORS.legs },
  { id: 'bench-press-barbell', label: 'Bench', color: PPL_COLORS.push },
  { id: 'deadlift-barbell', label: 'Deadlift', color: PPL_COLORS.pull },
];

export default function TotalClubCard({ workouts }: { workouts: LoggedWorkout[] }) {
  const ink = useInk();
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);

  // Clubs are pound milestones, so this card is in lb whatever the display unit.
  const { feats, lifts, total } = useMemo(() => {
    const prs = computeMainLiftPRs(workouts, 'lbs');
    const f = computeStrengthFeats(prs);
    return {
      feats: f,
      total: f[0]?.current ?? 0,
      lifts: LIFTS.map(l => ({ ...l, value: Math.round(prs.find(p => p.exerciseId === l.id)?.estimatedOneRM ?? 0) })),
    };
  }, [workouts]);
  const shown = useCountUp(total, { duration: STRENGTH_ANIM_MS });

  if (total <= 0) return null;

  const next = feats.find(f => !f.unlocked);
  const club = [...feats].reverse().find(f => f.unlocked);
  const scaleMax = Math.max(HEADLINE_CLUB, next?.target ?? feats[feats.length - 1].target);
  const clubs = feats.map(f => f.target).filter(t => t <= scaleMax);
  const cells = Array.from({ length: scaleMax / STEP }, (_, i) => i * STEP);
  const lastFilled = Math.min(cells.length, Math.ceil(total / STEP)) - 1;
  const stagger = lastFilled > 0 ? (STRENGTH_ANIM_MS - FILL_MS) / lastFilled : 0;

  /** Pieces of each lift that fall inside the cell starting at `lo`. */
  const slices = (lo: number) => {
    let from = 0;
    return lifts.flatMap(l => {
      const start = Math.max(lo, from);
      from += l.value;
      const size = Math.min(lo + STEP, from) - start;
      return size > 0 ? [{ color: l.color, size }] : [];
    });
  };

  return (
    <Card title="Big three total">
      <View style={styles.head}>
        <Text variant="header" weight="bold" tone="primary" style={styles.total}>
          {shown.toLocaleString()}
          <Text variant="body" weight="medium" tone="muted"> lb</Text>
        </Text>
        {club ? (
          <TouchableOpacity
            style={styles.club}
            onPress={() => setSpotlight(club)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={club.title}
          >
            <AchievementBadge icon={club.icon} emblem={emblemFor(club.id)} rarity={club.rarity} size={36} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.ladder}>
        {cells.map((lo, i) => (
          <View key={lo} style={[styles.cell, { backgroundColor: ink.ghost }]}>
            {i <= lastFilled ? (
              <Animated.View
                entering={FadeIn.delay(i * stagger).duration(FILL_MS).reduceMotion(ReduceMotion.System)}
                style={styles.fill}
              >
                {slices(lo).map(s => (
                  <View key={s.color} style={{ width: `${(s.size / STEP) * 100}%`, backgroundColor: s.color }} />
                ))}
              </Animated.View>
            ) : null}
          </View>
        ))}
      </View>
      <View style={styles.scale}>
        {clubs.map((target, i) => (
          <Text
            key={target}
            variant="meta"
            weight={target === next?.target ? 'semiBold' : 'regular'}
            tone={target === next?.target ? 'primary' : 'muted'}
            style={[styles.mark, { flex: target - (clubs[i - 1] ?? 0) }]}
          >
            {target.toLocaleString()}
          </Text>
        ))}
      </View>

      <View style={styles.lifts}>
        {lifts.map(l => (
          <View key={l.id} style={styles.lift}>
            <View style={styles.liftName}>
              <View style={[styles.dot, { backgroundColor: l.color }]} />
              <Text variant="meta" tone="secondary">{l.label}</Text>
            </View>
            <Text variant="emphasis" weight="semiBold" tone={l.value > 0 ? 'primary' : 'muted'} style={styles.tabular}>
              {l.value > 0 ? l.value : '—'}
            </Text>
          </View>
        ))}
      </View>

      <Text variant="meta" tone="secondary">
        {next ? `${(next.target - total).toLocaleString()} lb to the ${next.target.toLocaleString()} lb club` : 'Every club reached'}
      </Text>
      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} featurable />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  total: { letterSpacing: track.display, fontVariant: ['tabular-nums'] },
  club: { minHeight: 44, justifyContent: 'center' },
  ladder: { flexDirection: 'row', gap: 3, marginTop: space.md },
  cell: { flex: 1, height: 20, borderRadius: 4, overflow: 'hidden' },
  fill: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  scale: { flexDirection: 'row', marginTop: space.xs },
  mark: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  lifts: { flexDirection: 'row', gap: space.md, marginVertical: space.lg },
  lift: { flex: 1, gap: 2 },
  liftName: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
});
