// Muscle ranks: the body map and five muscles, each with its rank and the
// quickest way to raise it. Used by History and Career.
import BodyGraph from '@/components/gamification/BodyGraph';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import { MuscleRank } from '@/lib/gamification/bodyGraph';
import { muscleHint } from '@/lib/gamification/bodyGraphDisplay';
import { space, trend } from '@/lib/ui/tokens';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

interface Props {
  /** Empty when the profile has no bodyweight. */
  muscles: MuscleRank[];
  /** Labels of muscles that ranked up in the last 30 days. */
  rankedUp?: string[];
  unit: WeightUnit;
  /** Close the surrounding modal before navigating away. */
  onLeave?: () => void;
}

export default function MuscleMap({ muscles, rankedUp, unit, onLeave }: Props) {
  const ink = useInk();
  const router = useRouter();
  // The map takes each muscle's overall rank, so it always matches the list.
  const regions = useMemo(() => muscles.flatMap(m => m.regions.map(r => ({ ...r, tier: m.tier }))), [muscles]);

  if (muscles.length === 0) {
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
      <BodyGraph regions={regions} />
      <View style={styles.list}>
        {muscles.map((muscle, i) => {
          const { label, tier } = muscle;
          const hint = muscleHint(muscle, unit);
          return (
            <View key={label} style={[styles.row, i > 0 && [styles.divided, { borderTopColor: ink.hairline }]]}>
              <View style={styles.flex}>
                <Text variant="body" weight="medium" tone="primary">{label}</Text>
                {hint ? <Text variant="meta" tone="secondary">{hint}</Text> : null}
              </View>
              {rankedUp?.includes(label) ? (
                <Ionicons name="arrow-up" size={14} color={trend.up} accessibilityLabel="Ranked up in the last 30 days" />
              ) : null}
              {tier ? <TierBadge tier={tier} variant="text" showTooltip={false} /> : <Text variant="meta" tone="muted">Unranked</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { marginTop: space.lg },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
});
