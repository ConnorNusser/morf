// Weight needed for the B, A and S ranks on one lift.
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import {
  AGE_ADJUSTMENT_FACTORS,
  FEMALE_STANDARDS,
  getAgeCategory,
  MALE_STANDARDS,
} from '@/lib/data/strengthStandards';
import { space } from '@/lib/ui/tokens';
import { convertWeightForPreference } from '@/lib/utils/utils';
import { FeaturedLiftType, Gender, WeightUnit } from '@/types';
import React from 'react';
import { StyleSheet, View } from 'react-native';

interface ProgressionIndicatorProps {
  /** Best 1RM and body weight, both in lbs. */
  currentOneRM: number;
  bodyWeight: number;
  gender: Gender;
  age?: number;
  liftId: FeaturedLiftType;
  weightUnit: WeightUnit;
}

const TARGETS = [
  { key: 'advanced', tier: 'B' },
  { key: 'elite', tier: 'A' },
  { key: 'god', tier: 'S' },
] as const;

export default function ProgressionIndicator({
  currentOneRM,
  bodyWeight,
  gender,
  age,
  liftId,
  weightUnit,
}: ProgressionIndicatorProps) {
  const ink = useInk();
  const standards = (gender === 'female' ? FEMALE_STANDARDS : MALE_STANDARDS)[liftId];
  if (!standards) return null;

  const ageFactor = age ? (AGE_ADJUSTMENT_FACTORS[getAgeCategory(age)] ?? 1) : 1;
  const increment = weightUnit === 'kg' ? 2.5 : 5;
  const current = Math.round(convertWeightForPreference(currentOneRM, 'lbs', weightUnit));

  return (
    <View>
      {TARGETS.map(({ key, tier }) => {
        const lbs = bodyWeight * standards[key] * ageFactor;
        const target = Math.round(convertWeightForPreference(lbs, 'lbs', weightUnit) / increment) * increment;
        return (
          <View key={key} style={[styles.row, { borderBottomColor: ink.hairline }]}>
            <View style={styles.mark}>
              <TierBadge tier={tier} variant="text" showTooltip={false} />
            </View>
            <Text variant="body" tone="primary" weight="medium" style={styles.target}>
              {target} {weightUnit}
            </Text>
            <Text variant="meta" tone="muted">
              {current >= target ? 'Reached' : `${target - current} ${weightUnit} to go`}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  mark: { width: 32, alignItems: 'flex-start' },
  target: { flex: 1, fontVariant: ['tabular-nums'] },
});
