// Muscle ranks: the body map, the strongest and weakest muscle, and a detail
// sheet on tap. Used by History and Career.
import BodyGraph from '@/components/gamification/BodyGraph';
import MuscleDetailSheet from '@/components/gamification/MuscleDetailSheet';
import { Text } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import { useTrainRegion } from '@/hooks/useTrainRegion';
import { regionMeta } from '@/lib/data/bodyRegions';
import { RegionState } from '@/lib/gamification/bodyGraph';
import { space } from '@/lib/ui/tokens';
import { WeightUnit } from '@/types';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface Props {
  /** Empty when the profile has no bodyweight. */
  regions: RegionState[];
  unit: WeightUnit;
  /** Close the surrounding modal before navigating away. */
  onLeave?: () => void;
}

export default function MuscleMap({ regions, unit, onLeave }: Props) {
  const router = useRouter();
  const trainRegion = useTrainRegion();
  const [selected, setSelected] = useState<RegionState | null>(null);

  if (regions.length === 0) {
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

  const ranked = regions
    .filter(r => r.percentile !== null)
    .sort((a, b) => (b.percentile ?? 0) - (a.percentile ?? 0));
  const ends =
    ranked.length > 1
      ? [
          { label: 'Strongest', region: ranked[0] },
          { label: 'Weakest', region: ranked[ranked.length - 1] },
        ]
      : [];

  return (
    <View>
      <BodyGraph regions={regions} onRegionPress={setSelected} />
      {ends.length > 0 ? (
        <View style={styles.ends}>
          {ends.map(({ label, region }) => (
            <TouchableOpacity
              key={label}
              style={styles.end}
              activeOpacity={0.7}
              onPress={() => setSelected(region)}
              accessibilityRole="button"
            >
              <View style={styles.flex}>
                <Text variant="meta" tone="muted">{label}</Text>
                <Text variant="body" weight="medium" tone="primary" numberOfLines={1}>{regionMeta(region.region).label}</Text>
              </View>
              <TierBadge tier={region.tier!} variant="text" showTooltip={false} />
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Text variant="meta" tone="secondary" style={styles.hint}>
          Log a few lifts to rank more muscles.
        </Text>
      )}
      <MuscleDetailSheet
        region={selected}
        unit={unit}
        onClose={() => setSelected(null)}
        onTrain={r => {
          setSelected(null);
          onLeave?.();
          trainRegion(r.region);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ends: { flexDirection: 'row', gap: space.section, marginTop: space.lg },
  end: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  hint: { marginTop: space.lg },
});
