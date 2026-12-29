// One lift in depth: current 1RM and rank, the 1RM chart, projections, the
// weights for higher ranks, and every logged session.
import InteractiveProgressChart from '@/components/InteractiveProgressChart';
import ProgressionIndicator from '@/components/ProgressionIndicator';
import { Text } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import EmptyState from '@/components/ui/EmptyState';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import StatRow from '@/components/ui/StatRow';
import { calculateAveragePrediction } from '@/lib/data/predictionModels';
import { OneRMCalculator } from '@/lib/data/strengthStandards';
import { gradeE1rm } from '@/lib/history/liftProgress';
import { userService } from '@/lib/services/userService';
import { tierFoil } from '@/lib/ui/tierFoil';
import { screenGutter, space } from '@/lib/ui/tokens';
import { convertWeightForPreference, formatSet, getPercentileSuffix } from '@/lib/utils/utils';
import { FeaturedLiftType, UserLift, UserProfile, UserProgress } from '@/types';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface LiftProgressionModalProps {
  visible: boolean;
  onClose: () => void;
  liftId: FeaturedLiftType;
  workoutName: string;
}

interface LiftDetail {
  profile: UserProfile;
  best: UserProgress | null;
  /** One point per session, oldest first, in lbs. */
  points: UserProgress[];
  sets: UserLift[];
}

const PROJECTIONS = [
  { label: 'In 3 months', days: 90 },
  { label: 'In 1 year', days: 365 },
];

const RECENT_SETS = 10;

const formatDay = (date: Date | string) => {
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
};

export default function LiftProgressionModal({ visible, onClose, liftId, workoutName }: LiftProgressionModalProps) {
  const [detail, setDetail] = useState<LiftDetail | null>(null);
  const [showAllSets, setShowAllSets] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setShowAllSets(false);
    (async () => {
      try {
        const [points, sets, profile, featured] = await Promise.all([
          userService.getAllLiftsForFeaturedExercise(liftId),
          userService.getRawLiftsForFeaturedExercise(liftId),
          userService.getUserProfileOrDefault(),
          userService.getAllFeaturedLifts(),
        ]);
        if (cancelled) return;
        setDetail({
          profile,
          best: featured.find(l => l.workoutId === liftId) ?? null,
          points: points ?? [],
          sets: sets ?? [],
        });
      } catch (error) {
        console.error('Error loading lift data:', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, liftId]);

  return (
    <ScreenModal visible={visible} onClose={onClose} title={workoutName}>
      {detail ? (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {detail.sets.length > 0 ? (
            <Detail
              detail={detail}
              liftId={liftId}
              showAllSets={showAllSets}
              onShowAllSets={() => setShowAllSets(true)}
            />
          ) : (
            <EmptyState
              icon="barbell-outline"
              title="Not logged yet"
              subtitle={`Log a ${workoutName.toLowerCase()} set to see your progress`}
            />
          )}
        </ScrollView>
      ) : (
        <Text variant="body" tone="muted" style={styles.loading}>
          Loading
        </Text>
      )}
    </ScreenModal>
  );
}

function Detail({
  detail,
  liftId,
  showAllSets,
  onShowAllSets,
}: {
  detail: LiftDetail;
  liftId: FeaturedLiftType;
  showAllSets: boolean;
  onShowAllSets: () => void;
}) {
  const { profile, best, points, sets } = detail;
  const unit = profile.weightUnitPreference || 'lbs';
  const bodyweightLbs = convertWeightForPreference(profile.weight.value, profile.weight.unit, 'lbs');
  const inUnit = (lbs: number) => Math.round(convertWeightForPreference(lbs, 'lbs', unit));

  const bestLbs = best?.personalRecord ?? 0;
  const percentile = best?.percentileRanking ?? 0;
  const grade = gradeE1rm(liftId, bestLbs, unit, { bodyweightLbs, gender: profile.gender, age: profile.age });

  // Only a projection above today's best says anything.
  const projections = PROJECTIONS.map(({ label, days }) => ({
    label,
    lbs: calculateAveragePrediction(points, days) ?? 0,
  })).filter(p => inUnit(p.lbs) > inUnit(bestLbs));

  const newestFirst = [...sets].reverse();
  const shownSets = showAllSets ? newestFirst : newestFirst.slice(0, RECENT_SETS);

  return (
    <>
      <View style={styles.hero}>
        <View style={styles.heroLine}>
          <Text variant="hero" weight="bold" tone="primary" style={styles.heroValue}>
            {inUnit(bestLbs)}
            <Text variant="body" weight="medium" tone="muted">{` ${unit} 1RM`}</Text>
          </Text>
          {percentile > 0 ? <TierBadge percentile={percentile} size="large" variant="text" /> : null}
        </View>
        {percentile > 0 ? (
          <>
            <SoftBar progress={percentile / 100} color={tierFoil(percentile).light} />
            <Text variant="meta" tone="muted">
              {percentile}
              {getPercentileSuffix(percentile)} percentile
              {grade?.nextTier ? ` · ${grade.gapWeight} ${unit} to ${grade.nextTier.replace('-', '−')}` : ''}
            </Text>
          </>
        ) : null}
      </View>

      <InteractiveProgressChart
        data={points}
        weightUnit={unit}
        predictionValue={calculateAveragePrediction(points)}
        title="1RM over time"
        description="Estimated from each session's best set"
      />

      {projections.length > 0 ? (
        <View style={styles.section}>
          <SectionLabel style={styles.heading}>Projected 1RM</SectionLabel>
          {projections.map(p => (
            <StatRow key={p.label} label={p.label} value={`About ${inUnit(p.lbs)} ${unit}`} />
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionLabel style={styles.heading}>Weight for each rank</SectionLabel>
        <ProgressionIndicator
          currentOneRM={bestLbs}
          bodyWeight={bodyweightLbs}
          gender={profile.gender}
          age={profile.age}
          liftId={liftId}
          weightUnit={unit}
        />
      </View>

      <View style={styles.section}>
        <SectionLabel style={styles.heading}>Best set each session</SectionLabel>
        {shownSets.map(set => (
          <StatRow
            key={set.parentId}
            label={formatSet({ weight: inUnit(set.weight), reps: set.reps, unit })}
            value={[
              formatDay(set.dateRecorded),
              set.reps > 1 ? `${inUnit(OneRMCalculator.estimate(set.weight, set.reps))} ${unit} 1RM` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
        {shownSets.length < newestFirst.length ? (
          <StatRow label={`Show all ${newestFirst.length} sessions`} onPress={onShowAllSets} />
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.lg, paddingBottom: space.section },
  loading: { textAlign: 'center', paddingTop: space.section },
  hero: { gap: space.sm, marginBottom: space.section },
  heroLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroValue: { flex: 1, fontVariant: ['tabular-nums'] },
  section: { marginTop: space.section },
  heading: { marginBottom: space.xs },
});
