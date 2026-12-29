// One muscle, full screen: its rank over time, the set that ranks it up, how much
// work each part gets, and the lifts behind it.
import Button from '@/components/Button';
import BodyGraph from '@/components/gamification/BodyGraph';
import RankChart from '@/components/gamification/RankChart';
import ExerciseHistoryModal from '@/components/history/ExerciseHistoryModal';
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { regionMeta } from '@/lib/data/bodyRegions';
import { BodyGraphProfile, MuscleRank, RegionLift, RegionState } from '@/lib/gamification/bodyGraph';
import { formatBest, formatSetsPerWeek, ordinal, SETS_TARGET } from '@/lib/gamification/bodyGraphDisplay';
import { formatTargetSet, muscleGoal, muscleHistory, targetSets, trainMuscleRequest } from '@/lib/gamification/muscleDetail';
import { prettyTier } from '@/lib/gamification/strengthDisplay';
import { buildExerciseStats } from '@/lib/history/exerciseStats';
import { formatRelativeDate } from '@/lib/ui/formatters';
import { STATUS_FONT } from '@/lib/ui/status';
import { tierFoil } from '@/lib/ui/tierFoil';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { ExerciseWithMax, LoggedWorkout, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

const MAX_LIFTS = 4;
// Display glyph for the rank letter: beyond the type scale on purpose.
const LETTER_SIZE = 72;

interface Props {
  muscle: MuscleRank | null;
  workouts: LoggedWorkout[];
  profile: BodyGraphProfile;
  unit: WeightUnit;
  onClose: () => void;
  /** Start a workout from this request. */
  onTrain: (request: string) => void;
}

export default function MuscleScreen({ muscle, onClose, ...rest }: Props) {
  if (!muscle) return null;
  return (
    <ScreenModal visible onClose={onClose} title={muscle.label}>
      <Body muscle={muscle} {...rest} />
    </ScreenModal>
  );
}

function Body({ muscle, workouts, profile, unit, onTrain }: Omit<Props, 'muscle' | 'onClose'> & { muscle: MuscleRank }) {
  const ink = useInk();
  const { customExercises } = useCustomExercises();
  const [openLift, setOpenLift] = useState<ExerciseWithMax | null>(null);

  const history = useMemo(() => muscleHistory(workouts, profile, muscle.label), [workouts, profile, muscle.label]);
  const stats = useMemo(
    () => new Map(buildExerciseStats(workouts, customExercises, unit).map(e => [e.id, e])),
    [workouts, customExercises, unit],
  );
  const lifts = useMemo(() => {
    const unique = new Map<string, RegionLift>(muscle.regions.flatMap(r => r.lifts).map(l => [l.exerciseId, l]));
    return [...unique.values()].sort((a, b) => b.percentile - a.percentile).slice(0, MAX_LIFTS);
  }, [muscle]);

  const goal = muscleGoal(muscle);
  const sets = goal ? targetSets(goal.next, profile, unit) : [];
  const grading = { bodyweightLbs: profile.bodyWeightLbs, gender: profile.gender, age: profile.age };

  const parts = muscle.regions;
  const lit = parts.map(r => ({ ...r, tier: muscle.tier }));
  const setCount = (r: RegionState) => (
    <Text variant="body" weight="medium" tone={r.setsPerWeek >= SETS_TARGET.min ? 'primary' : 'muted'} style={styles.tabular}>
      {formatSetsPerWeek(r.setsPerWeek)}
    </Text>
  );

  const lastDone = (id: string) => {
    const times = (stats.get(id)?.history ?? []).map(h => new Date(h.date).getTime());
    return times.length ? formatRelativeDate(new Date(Math.max(...times))).replace(/^(Today|Yesterday)$/, d => d.toLowerCase()) : null;
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.flex}>
            {muscle.tier ? (
              <>
                <Text style={[styles.letter, { color: tierFoil(Math.max(1, muscle.percentile!)).light }]} numberOfLines={1}>
                  {prettyTier(muscle.tier)}
                </Text>
                <Text variant="body" tone="secondary">{ordinal(muscle.percentile!)} percentile</Text>
              </>
            ) : (
              <Text variant="body" tone="secondary">
                Log a {muscle.label.toLowerCase()} lift to get a rank and a target to beat.
              </Text>
            )}
          </View>
          <BodyGraph regions={lit} highlight={lit.map(r => r.region)} compact />
        </View>

        {history.length > 2 ? (
          <View style={styles.section}>
            <RankChart points={history} nextTier={muscle.next?.tier ?? null} />
          </View>
        ) : null}

        {goal && sets.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel style={styles.tight}>
              {goal.label} to {prettyTier(goal.next.tier)}
            </SectionLabel>
            <Text variant="meta" tone="secondary">
              {sets.length > 1 ? 'Hit any one of these on ' : 'Hit this in one set of '}
              {getExercise(goal.next.exerciseId)?.name ?? goal.next.exerciseId}
            </Text>
            <View style={styles.targets}>
              {sets.map(set => (
                <View key={set.reps} style={[styles.target, { backgroundColor: ink.hairline }]}>
                  <Text variant="body" weight="semiBold" tone="primary" style={styles.tabular}>{formatTargetSet(set, unit)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.header}>
            <SectionLabel style={[styles.tight, styles.flex]}>Sets per week</SectionLabel>
            {parts.length === 1 ? setCount(parts[0]) : null}
          </View>
          <Text variant="meta" tone="secondary">Last 4 weeks. Aim for {SETS_TARGET.min} to {SETS_TARGET.max}.</Text>
          {parts.length > 1
            ? parts.map(r => (
                <View key={r.region} style={styles.row}>
                  <Text variant="body" tone="primary" style={styles.flex}>{regionMeta(r.region).label}</Text>
                  {setCount(r)}
                  <View style={styles.tier}>
                    {r.tier ? <TierBadge tier={r.tier} variant="text" showTooltip={false} /> : <Text variant="meta" tone="muted">–</Text>}
                  </View>
                </View>
              ))
            : null}
        </View>

        {lifts.length > 0 ? (
          <View style={styles.section}>
            <SectionLabel style={styles.tight}>Best lifts</SectionLabel>
            {lifts.map((lift, i) => {
              const done = lastDone(lift.exerciseId);
              return (
                <TouchableOpacity
                  key={lift.exerciseId}
                  style={[styles.row, i > 0 && [styles.divided, { borderTopColor: ink.hairline }]]}
                  activeOpacity={0.7}
                  onPress={() => setOpenLift(stats.get(lift.exerciseId) ?? null)}
                  accessibilityRole="button"
                >
                  <View style={styles.flex}>
                    <Text variant="body" tone="primary" numberOfLines={1}>{getExercise(lift.exerciseId)?.name ?? lift.exerciseId}</Text>
                    <Text variant="meta" tone="secondary">
                      {formatBest(lift.metric, lift.best, unit)}{done ? ` · last done ${done}` : ''}
                    </Text>
                  </View>
                  <TierBadge tier={lift.tier} variant="text" showTooltip={false} />
                  <Ionicons name="chevron-forward" size={16} color={ink.muted} />
                </TouchableOpacity>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
      <Button
        title={`Train ${muscle.label.toLowerCase()}`}
        onPress={() => onTrain(trainMuscleRequest(muscle, goal, sets, unit))}
        style={styles.cta}
      />
      <ExerciseHistoryModal exercise={openLift} weightUnit={unit} grading={grading} onClose={() => setOpenLift(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  tight: { marginBottom: space.xs },
  content: { paddingHorizontal: screenGutter, paddingTop: space.sm, paddingBottom: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  letter: { fontFamily: STATUS_FONT.black, fontSize: LETTER_SIZE, lineHeight: LETTER_SIZE * 1.15 },
  section: { marginTop: space.section },
  targets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  target: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  tier: { width: 40, alignItems: 'flex-end' },
  cta: { marginHorizontal: screenGutter, marginVertical: space.md },
});
