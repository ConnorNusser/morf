// One exercise in the Exercises tab: name, best (1RM, or reps for bodyweight),
// the rank mark when it can be graded, and the change since the first log.
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import MiniBars from '@/components/ui/MiniBars';
import { calculateStrengthPercentile, FEMALE_STANDARDS, MALE_STANDARDS } from '@/lib/data/strengthStandards';
import { computeExerciseTrend } from '@/lib/history/exerciseTrend';
import { space, trend as trendColor } from '@/lib/ui/tokens';
import { convertWeight, ExerciseWithMax, Gender, WeightUnit } from '@/types';
import React, { useMemo } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

export interface ExerciseGrading {
  bodyweightLbs: number;
  gender: Gender;
  age?: number;
}

interface ExerciseCardProps {
  exercise: ExerciseWithMax;
  weightUnit: WeightUnit;
  grading?: ExerciseGrading | null;
  onPress: (exercise: ExerciseWithMax) => void;
}

function ExerciseCard({ exercise, weightUnit, grading, onPress }: ExerciseCardProps) {
  const ink = useInk();

  // Bodyweight lifts have no meaningful 1RM, so value and trend use reps.
  const isBodyweight = exercise.metric === 'bodyweight';
  const best = isBodyweight ? (exercise.bestReps ?? 0) : exercise.estimated1RM;
  const unitFor = (n: number) => (isBodyweight ? (n === 1 ? 'rep' : 'reps') : weightUnit);

  const trend = useMemo(
    () => computeExerciseTrend(exercise.history, weightUnit, isBodyweight ? 'reps' : 'e1rm'),
    [exercise.history, weightUnit, isBodyweight]
  );

  // Null for bodyweight lifts and lifts without a published standard.
  const percentile = useMemo(() => {
    if (isBodyweight || !grading || exercise.estimated1RM <= 0) return null;
    const standards = grading.gender === 'female' ? FEMALE_STANDARDS : MALE_STANDARDS;
    if (!standards[exercise.id]) return null;
    const lbs = convertWeight(exercise.estimated1RM, weightUnit, 'lbs');
    return Math.round(
      calculateStrengthPercentile(lbs, grading.bodyweightLbs, grading.gender, exercise.id, grading.age)
    );
  }, [exercise.id, exercise.estimated1RM, isBodyweight, grading, weightUnit]);

  return (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: ink.hairline }]}
      onPress={() => onPress(exercise)}
      activeOpacity={0.7}
      accessibilityRole="button"
    >
      <View style={styles.main}>
        <Text variant="body" tone="primary" weight="medium" numberOfLines={1}>
          {exercise.name}
        </Text>
        {trend.deltaDisplay > 0 || exercise.isCustom ? (
          <Text variant="meta" tone="muted" numberOfLines={1}>
            {trend.deltaDisplay > 0 ? (
              <>
                <Text variant="meta" weight="medium" style={{ color: trend.isPositive ? trendColor.up : trendColor.down }}>
                  {trend.isPositive ? '+' : '−'}
                  {trend.deltaDisplay} {unitFor(trend.deltaDisplay)}
                </Text>
                {' since first log'}
              </>
            ) : null}
            {trend.deltaDisplay > 0 && exercise.isCustom ? ' · ' : ''}
            {exercise.isCustom ? 'Custom' : ''}
          </Text>
        ) : null}
      </View>
      {trend.sparkline.length > 1 ? (
        <MiniBars values={trend.sparkline} color={trend.isPositive ? trendColor.up : ink.secondary} fromMin style={styles.spark} />
      ) : null}
      <Text variant="body" tone="primary" weight="semiBold" style={styles.tabular}>
        {best} {unitFor(best)}
      </Text>
      {/* Reserved even when ungraded so the values line up. */}
      <View style={styles.mark}>
        {percentile != null ? (
          <TierBadge percentile={percentile} size="medium" variant="text" showTooltip={false} />
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

export default React.memo(ExerciseCard);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  main: { flex: 1, gap: 2 },
  spark: { width: 44 },
  tabular: { fontVariant: ['tabular-nums'] },
  mark: { width: 48, alignItems: 'flex-end' },
});
