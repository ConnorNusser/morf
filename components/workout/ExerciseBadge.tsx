import { Text, View } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import Badge from '@/components/ui/Badge';
import { calculateStrengthPercentile, e1rmLbs, getStrengthTier, getTierColor } from '@/lib/data/strengthStandards';
import { space, trend } from '@/lib/ui/tokens';
import { Gender, UserProgress, WeightUnit } from '@/types';
import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';

interface ExerciseSet {
  weight: number;
  reps: number;
  unit?: string;
}

interface ExerciseBadgeProps {
  matchedExerciseId?: string | null;
  isCustom?: boolean;
  sets: ExerciseSet[];
  userLifts: UserProgress[];
  weightUnit?: WeightUnit;
  bodyWeightLbs?: number;
  gender?: Gender;
  age?: number;
}

export type BadgeInfo =
  | { type: 'tier'; tier: string; tierColor: string; isPR: boolean; percentile: number }
  | { type: 'new'; label: string; icon: 'sparkles' }
  | { type: 'custom'; label: string; icon: 'create' }
  | { type: 'volume'; label: string; icon: 'barbell' }
  | null;

export function getExerciseBadgeInfo(
  matchedExerciseId: string | null | undefined,
  isCustom: boolean | undefined,
  sets: ExerciseSet[],
  userLifts: UserProgress[],
  bodyWeightLbs?: number,
  gender?: Gender,
  age?: number
): BadgeInfo {
  if (isCustom || !matchedExerciseId) {
    const maxWeight = Math.max(...sets.map(s => s.weight), 0);
    if (maxWeight > 0) {
      return { type: 'volume', label: `${Math.round(maxWeight)}`, icon: 'barbell' };
    }
    return { type: 'custom', label: 'Custom', icon: 'create' };
  }

  const userLift = userLifts.find(l => l.workoutId === matchedExerciseId);

  // Lbs throughout — userLift.personalRecord and the standards are lbs.
  const best1RM = Math.max(
    ...sets.map(set => {
      if (set.reps === 0) return 0;
      return e1rmLbs(set.weight, set.reps, (set.unit as WeightUnit) ?? 'lbs');
    }),
    0
  );

  // Percentile from THIS workout's lift, not the user's all-time best.
  if (best1RM > 0 && bodyWeightLbs && gender) {
    const workoutPercentile = calculateStrengthPercentile(
      best1RM,
      bodyWeightLbs,
      gender,
      matchedExerciseId,
      age
    );

    if (workoutPercentile > 0) {
      const tier = getStrengthTier(workoutPercentile);
      const tierColor = getTierColor(tier);
      const isPR = userLift ? best1RM > userLift.personalRecord : true;
      return { type: 'tier', tier, tierColor, isPR, percentile: workoutPercentile };
    }
  }

  // Fallback: user's existing percentile.
  if (userLift && userLift.percentileRanking > 0) {
    const tier = getStrengthTier(userLift.percentileRanking);
    const tierColor = getTierColor(tier);
    const isPR = best1RM > userLift.personalRecord;
    return { type: 'tier', tier, tierColor, isPR, percentile: userLift.percentileRanking };
  }

  if (best1RM > 0) {
    return { type: 'new', label: 'New', icon: 'sparkles' };
  }

  return null;
}

export default function ExerciseBadge({
  matchedExerciseId,
  isCustom,
  sets,
  userLifts,
  weightUnit = 'lbs',
  bodyWeightLbs,
  gender,
  age,
}: ExerciseBadgeProps) {
  const badgeInfo = useMemo(
    () => getExerciseBadgeInfo(matchedExerciseId, isCustom, sets, userLifts, bodyWeightLbs, gender, age),
    [matchedExerciseId, isCustom, sets, userLifts, bodyWeightLbs, gender, age]
  );

  if (!badgeInfo) return null;

  switch (badgeInfo.type) {
    case 'tier':
      return (
        <View style={styles.row}>
          {badgeInfo.isPR && <Badge label="PR" color={trend.up} />}
          <TierBadge percentile={badgeInfo.percentile} size="small" />
        </View>
      );
    case 'volume':
      return <Text variant="meta" tone="secondary">{badgeInfo.label} {weightUnit}</Text>;
    default:
      return <Text variant="meta" tone="muted">{badgeInfo.label}</Text>;
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
