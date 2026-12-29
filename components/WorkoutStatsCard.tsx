// One logged lift as a compact row: name and 1RM in neutral text, the rank mark
// and its bar in tier color. Tap opens the lift's progression.
import AnimatedBar from '@/components/AnimatedBar';
import LiftProgressionModal from '@/components/LiftProgressionModal';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import { useUser } from '@/contexts/UserContext';
import { useSound } from '@/hooks/useSound';
import { getTierBandProgress } from '@/lib/gamification/tierTimeline';
import { gradeE1rm } from '@/lib/history/liftProgress';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { convertWeightForPreference } from '@/lib/utils/utils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { convertWeight, FeaturedLiftType, isFeaturedLift, UserProgress } from '@/types';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface WorkoutStatsCardProps {
  stats: UserProgress;
  /** Stagger (ms) so a list of bars fills in sequence. */
  delay?: number;
}

export default function WorkoutStatsCard({ stats, delay = 0 }: WorkoutStatsCardProps) {
  const ink = useInk();
  const { userProfile } = useUser();
  const { play: playForwardMinimal } = useSound('forwardMinimal');
  const { workoutId, personalRecord, percentileRanking } = stats;
  const [modalVisible, setModalVisible] = useState(false);

  const weightUnit = userProfile?.weightUnitPreference || 'lbs';
  const name = getCatalogExercise(workoutId)?.name ?? 'Lift';
  const featured = isFeaturedLift(workoutId);
  const ranked = percentileRanking > 0;

  // The next rank as weight still to lift, or as percentile points when the
  // profile can't grade it (no body weight or gender).
  const grade =
    userProfile?.weight && userProfile.gender
      ? gradeE1rm(workoutId, personalRecord, weightUnit, {
          bodyweightLbs: convertWeight(userProfile.weight.value, userProfile.weight.unit, 'lbs'),
          gender: userProfile.gender,
          age: userProfile.age,
        })
      : undefined;
  const band = getTierBandProgress(percentileRanking);
  const next =
    grade?.nextTier && grade.gapWeight != null
      ? `${grade.gapWeight} ${weightUnit} to ${grade.nextTier}`
      : ranked && band.nextTier
        ? `${band.toNext} more percentile ${band.toNext === 1 ? 'point' : 'points'} to ${band.nextTier}`
        : null;

  const handlePress = () => {
    playHapticFeedback('medium', false);
    playForwardMinimal();
    setModalVisible(true);
  };

  return (
    <>
      <TouchableOpacity
        onPress={handlePress}
        disabled={!featured}
        activeOpacity={0.7}
        accessibilityRole="button"
        style={[styles.row, { borderBottomColor: ink.hairline }]}
      >
        <View style={styles.line}>
          <Text variant="body" tone="primary" weight="medium" numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          <Text variant="body" tone="primary" weight="semiBold" style={styles.tabular}>
            {Math.round(convertWeightForPreference(personalRecord, 'lbs', weightUnit))} {weightUnit}
          </Text>
          {ranked ? (
            <View style={styles.mark}>
              <TierBadge percentile={percentileRanking} size="medium" variant="text" showTooltip={false} />
            </View>
          ) : null}
        </View>
        {ranked ? (
          <AnimatedBar
            progress={Math.max(0.03, percentileRanking / 100)}
            color={tierFoil(percentileRanking).light}
            trackColor={ink.ghost}
            height={4}
            delay={delay}
          />
        ) : null}
        {next ? (
          <Text variant="meta" tone="muted">
            {next.replace(/-$/, '−')}
          </Text>
        ) : null}
      </TouchableOpacity>

      {featured && (
        <LiftProgressionModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          liftId={workoutId as FeaturedLiftType}
          workoutName={name}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: space.md, gap: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  mark: { minWidth: 48, alignItems: 'flex-end' },
});
