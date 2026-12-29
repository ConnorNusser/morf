// Every session of one exercise, newest first, with its best 1RM and sets.
import LiftRankCard from '@/components/history/LiftRankCard';
import { dayKeyOf } from '@/components/history/liftSeries';
import { Text, useInk } from '@/components/Themed';
import Badge from '@/components/ui/Badge';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import StatStrip from '@/components/ui/StatStrip';
import { OneRMCalculator } from '@/lib/data/strengthStandards';
import { rankLift, RankProfile } from '@/lib/history/liftRank';
import { formatFullDate } from '@/lib/ui/formatters';
import { screenGutter, space, trend as trendColor } from '@/lib/ui/tokens';
import { formatSet } from '@/lib/utils/utils';
import { convertWeight, ExerciseWithMax, WeightUnit } from '@/types';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface ExerciseHistoryModalProps {
  exercise: ExerciseWithMax | null;
  weightUnit: WeightUnit;
  grading?: RankProfile | null;
  onClose: () => void;
}

interface SessionSet {
  displayWeight: number;
  reps: number;
  oneRMLbs: number;
}

interface Session {
  dayKey: string;
  date: Date;
  sets: SessionSet[];
  bestOneRMLbs: number;
  bestOneRMDisplay: number;
  isBest: boolean;
}

function ExerciseHistoryModal({ exercise, weightUnit, grading = null, onClose }: ExerciseHistoryModalProps) {
  const ink = useInk();

  const sessions = useMemo<Session[]>(() => {
    if (!exercise) return [];

    const byDay = new Map<string, Session>();

    for (const entry of exercise.history) {
      const unit = entry.unit || 'lbs';
      const weightInLbs = convertWeight(entry.weight, unit, 'lbs');
      const oneRMLbs = OneRMCalculator.estimate(weightInLbs, entry.reps);
      const displayWeight = Math.round(convertWeight(entry.weight, unit, weightUnit));
      const date = new Date(entry.date);
      const key = dayKeyOf(date);

      let session = byDay.get(key);
      if (!session) {
        session = {
          dayKey: key,
          date,
          sets: [],
          bestOneRMLbs: 0,
          bestOneRMDisplay: 0,
          isBest: false,
        };
        byDay.set(key, session);
      }

      session.sets.push({ displayWeight, reps: entry.reps, oneRMLbs });
      if (oneRMLbs > session.bestOneRMLbs) session.bestOneRMLbs = oneRMLbs;
    }

    const list = Array.from(byDay.values());

    for (const s of list) {
      s.bestOneRMDisplay =
        weightUnit === 'kg'
          ? Math.round(convertWeight(s.bestOneRMLbs, 'lbs', 'kg'))
          : Math.round(s.bestOneRMLbs);
      s.sets.sort((a, b) => b.oneRMLbs - a.oneRMLbs);
    }

    const best = Math.max(0, ...list.map(s => s.bestOneRMLbs));
    const bestSession = best > 0 ? list.find(s => s.bestOneRMLbs === best) : undefined;
    if (bestSession) bestSession.isBest = true;

    list.sort((a, b) => b.date.getTime() - a.date.getTime());
    return list;
  }, [exercise, weightUnit]);

  // Est-1RM change from first to most recent session, in display unit; null when nothing to compare.
  const trend = useMemo(() => {
    const first = sessions[sessions.length - 1];
    if (sessions.length < 2 || first.bestOneRMLbs <= 0) return null;
    // Best of the last 3 vs the first, so a single deload day can't flip the indicator negative after a PR.
    const recentBest = Math.max(...sessions.slice(0, 3).map(s => s.bestOneRMDisplay));
    const change = recentBest - first.bestOneRMDisplay;
    return { change, firstDate: first.date };
  }, [sessions]);

  const rank = useMemo(
    () => (exercise && grading ? rankLift(exercise.id, exercise.history, grading) : null),
    [exercise, grading],
  );

  if (!exercise) return null;

  return (
    <ScreenModal visible onClose={onClose} title={exercise.name}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LiftRankCard exerciseId={exercise.id} rank={rank} profile={grading} unit={weightUnit} />

        {exercise.estimated1RM > 0 && (
          <StatStrip
            style={styles.stats}
            items={[
              { value: `${exercise.estimated1RM} ${weightUnit}`, label: 'Estimated 1RM' },
              { value: `${exercise.maxWeight} ${weightUnit} × ${exercise.maxReps}`, label: 'Best set' },
            ]}
          />
        )}

        {trend && (
          <Text variant="meta" tone="muted" style={styles.trend}>
            {trend.change === 0 ? (
              'No change in 1RM'
            ) : (
              <Text variant="meta" weight="semiBold" style={{ color: trend.change > 0 ? trendColor.up : trendColor.down }}>
                {trend.change > 0 ? '+' : '−'}
                {Math.abs(trend.change)} {weightUnit}
              </Text>
            )}
            {' since '}
            {trend.firstDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
          </Text>
        )}

        <SectionLabel style={styles.heading}>
          {sessions.length > 0 ? `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}` : 'Sessions'}
        </SectionLabel>

        {sessions.length === 0 ? (
          <Text variant="body" tone="muted">
            Not logged yet
          </Text>
        ) : (
          sessions.map(session => (
            <View key={session.dayKey} style={[styles.row, { borderBottomColor: ink.hairline }]}>
              <View style={styles.line}>
                <Text variant="body" tone="primary" weight="medium">
                  {formatFullDate(session.date)}
                </Text>
                {session.isBest && <Badge label="Best" color={ink.primary} />}
                <Text variant="body" tone="primary" weight="semiBold" style={styles.value}>
                  {session.bestOneRMDisplay > 0 ? `${session.bestOneRMDisplay} ${weightUnit} 1RM` : ''}
                </Text>
              </View>
              <Text variant="meta" tone="muted" style={styles.tabular}>
                {session.sets.map(set => formatSet({ weight: set.displayWeight, reps: set.reps, unit: weightUnit })).join(', ')}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </ScreenModal>
  );
}

export default React.memo(ExerciseHistoryModal);

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.lg, paddingBottom: space.section },
  stats: { marginTop: space.section },
  trend: { marginTop: space.md },
  heading: { marginTop: space.section, marginBottom: space.xs },
  row: { gap: space.xs, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  value: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tabular: { fontVariant: ['tabular-nums'] },
});
