// Muscle ranks: the body map and five muscles, each with its rank and the
// quickest way to raise it. Tap one for its page. Used by History and Career.
import BodyGraph from '@/components/gamification/BodyGraph';
import MuscleScreen from '@/components/gamification/MuscleScreen';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import { BodyGraphProfile, computeBodyGraph, MuscleRank, muscleRanks, muscleRankUps } from '@/lib/gamification/bodyGraph';
import { muscleHint } from '@/lib/gamification/bodyGraphDisplay';
import { space, trend } from '@/lib/ui/tokens';
import { DAY_MS } from '@/lib/utils/utils';
import { setPendingGenerate } from '@/lib/workout/pendingRoutine';
import { LoggedWorkout, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface Props {
  workouts: LoggedWorkout[];
  /** Null when the profile has no bodyweight. */
  profile: BodyGraphProfile | null;
  unit: WeightUnit;
  /** Close the surrounding modal before navigating away. */
  onLeave?: () => void;
}

export default function MuscleMap({ workouts, profile, unit, onLeave }: Props) {
  const ink = useInk();
  const router = useRouter();
  const [selected, setSelected] = useState<MuscleRank | null>(null);
  const [muscles, rankedUp] = useMemo(() => {
    if (!profile) return [[], []];
    const monthAgo = new Date(Date.now() - 30 * DAY_MS);
    const earlier = workouts.filter(w => new Date(w.createdAt) < monthAgo);
    const now = computeBodyGraph(workouts, profile);
    return [muscleRanks(now, profile), muscleRankUps(computeBodyGraph(earlier, profile, monthAgo), now, profile)];
  }, [workouts, profile]);
  // The map takes each muscle's overall rank, so it always matches the list.
  const regions = useMemo(() => muscles.flatMap(m => m.regions.map(r => ({ ...r, tier: m.tier }))), [muscles]);

  if (!profile) {
    return (
      <EmptyState
        icon="body-outline"
        title="Add your bodyweight"
        subtitle="Muscle ranks are relative to bodyweight. Set it in Profile to see yours."
        cta={{
          label: 'Open Profile',
          onPress: () => {
            onLeave?.();
            router.push('/profile');
          },
        }}
      />
    );
  }

  return (
    <View>
      <BodyGraph
        regions={regions}
        onRegionPress={region => setSelected(muscles.find(m => m.regions.some(r => r.region === region)) ?? null)}
      />
      <View style={styles.list}>
        {muscles.map((muscle, i) => {
          const { label, tier } = muscle;
          const hint = muscleHint(muscle, unit);
          return (
            <TouchableOpacity
              key={label}
              style={[styles.row, i > 0 && [styles.divided, { borderTopColor: ink.hairline }]]}
              activeOpacity={0.7}
              onPress={() => setSelected(muscle)}
              accessibilityRole="button"
            >
              <View style={styles.flex}>
                <Text variant="body" weight="medium" tone="primary">{label}</Text>
                {hint ? <Text variant="meta" tone="secondary">{hint}</Text> : null}
              </View>
              {rankedUp.includes(label) ? (
                <Ionicons name="arrow-up" size={14} color={trend.up} accessibilityLabel="Ranked up in the last 30 days" />
              ) : null}
              {tier ? <TierBadge tier={tier} variant="text" showTooltip={false} /> : <Text variant="meta" tone="muted">Unranked</Text>}
              <Ionicons name="chevron-forward" size={16} color={ink.muted} />
            </TouchableOpacity>
          );
        })}
      </View>
      <MuscleScreen
        muscle={selected}
        workouts={workouts}
        profile={profile}
        unit={unit}
        onClose={() => setSelected(null)}
        onTrain={request => {
          setSelected(null);
          onLeave?.();
          setPendingGenerate(request);
          router.push('/workout');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { marginTop: space.lg },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
});
