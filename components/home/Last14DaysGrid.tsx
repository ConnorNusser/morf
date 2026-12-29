// Home's "Last 14 days": three totals against the two weeks before, then PRs,
// the most improved lift (opens its history) and the push/pull/legs split.
// Math lives in lib/history/last14Days.ts and recap14.ts.
import Card from '@/components/Card';
import ExerciseHistoryModal from '@/components/history/ExerciseHistoryModal';
import { Text, useInk } from '@/components/Themed';
import MiniBars from '@/components/ui/MiniBars';
import Divider from '@/components/ui/Divider';
import Stat from '@/components/ui/Stat';
import { useCustomExercises } from '@/contexts/CustomExercisesContext';
import { useUser } from '@/contexts/UserContext';
import { PPL_COLORS, PPL_LABELS, PPLCategory } from '@/lib/data/pplCategories';
import { buildExerciseStats } from '@/lib/history/exerciseStats';
import { computeLast14Days, Last14Days, WindowDelta } from '@/lib/history/last14Days';
import { computeRecap14, MostImproved } from '@/lib/history/recap14';
import { storageService } from '@/lib/storage/storage';
import { useTheme } from '@/contexts/ThemeContext';
import { statusAccent } from '@/lib/ui/status';
import { space, trend } from '@/lib/ui/tokens';
import { formatVolumeNumber } from '@/lib/utils/utils';
import { ExerciseWithMax, LoggedWorkout, WeightUnit } from '@/types';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

const SPLIT_ORDER: PPLCategory[] = ['push', 'pull', 'legs'];

export default function Last14DaysGrid() {
  const { userProfile } = useUser();
  const unit: WeightUnit = userProfile?.weightUnitPreference || 'lbs';
  const { currentTheme } = useTheme();
  const { customExercises } = useCustomExercises();
  const [data, setData] = useState<Last14Days | null>(null);
  const [history, setHistory] = useState<LoggedWorkout[]>([]);
  const [improved, setImproved] = useState<MostImproved | null>(null);
  const [historyExercise, setHistoryExercise] = useState<ExerciseWithMax | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      storageService
        .getWorkoutHistory()
        .then(h => {
          if (cancelled) return;
          const now = new Date();
          setHistory(h);
          setData(computeLast14Days(h, now));
          setImproved(computeRecap14(h, unit, now).mostImproved);
        })
        .catch(error => console.error('Error loading 14-day stats:', error));
      return () => {
        cancelled = true;
      };
    }, [unit]),
  );

  if (!data) return null;

  if (data.sessions.current === 0) {
    return (
      <Card title="Last 14 days">
        <Text variant="body" tone="secondary">No workouts logged yet.</Text>
      </Card>
    );
  }

  const openImproved = () => {
    const stats = buildExerciseStats(history, customExercises, unit).find(e => e.id === improved?.exerciseId);
    if (stats) setHistoryExercise(stats);
  };

  const [topPr, ...otherPrs] = data.prs;
  const split = SPLIT_ORDER.filter(k => data.split[k] > 0);

  return (
    <Card title="Last 14 days">
      <View style={styles.totals}>
        <Total value={data.sessions.current} label={data.sessions.current === 1 ? 'Session' : 'Sessions'} delta={data.sessions} />
        <Total value={data.sets.current} label={data.sets.current === 1 ? 'Set' : 'Sets'} delta={data.sets} />
        {data.volumeLbs.current > 0 && (
          <Total value={formatVolumeNumber(data.volumeLbs.current, unit)} unit={unit} label="Volume" delta={data.volumeLbs} />
        )}
      </View>

      {/* A bar per day: volume, or sets when nothing had a weight. */}
      <MiniBars
        values={data.volumeLbs.current > 0 ? data.volumeByDay : data.sessionsByDay}
        color={statusAccent(currentTheme)}
        height={56}
        highlightAll
        style={styles.days}
      />
      <View style={styles.dayEnds}>
        <Text variant="meta" tone="muted">2 weeks ago</Text>
        <Text variant="meta" tone="muted">Today</Text>
      </View>

      <Row
        label="PRs"
        value={topPr ? `${topPr.name}${otherPrs.length ? ` and ${otherPrs.length} more` : ''}` : 'None yet'}
      />
      {improved ? (
        <Row label="Most improved" value={`${improved.name.replace(/\s*\([^)]*\)$/, '')} +${improved.deltaPct}%`} onPress={openImproved} />
      ) : data.topLift ? (
        <Row label="Top lift" value={data.topLift.name} />
      ) : null}
      {split.length > 0 && (
        <>
          <Divider spacing={space.md} />
          <View style={styles.splitBar}>
            {split.map(k => (
              <View key={k} style={[styles.splitPart, { flex: data.split[k], backgroundColor: PPL_COLORS[k] }]} />
            ))}
          </View>
          <View style={styles.splitKey}>
            {split.map(k => (
              <View key={k} style={styles.splitItem}>
                <View style={[styles.dot, { backgroundColor: PPL_COLORS[k] }]} />
                <Text variant="meta" tone="secondary">
                  {PPL_LABELS[k]} {data.split[k]}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      <ExerciseHistoryModal exercise={historyExercise} weightUnit={unit} onClose={() => setHistoryExercise(null)} />
    </Card>
  );
}

/** A total and its change against the two weeks before (hidden without a baseline). */
function Total({ delta, ...stat }: { value: string | number; unit?: string; label: string; delta: WindowDelta }) {
  return (
    <View style={styles.total}>
      <Stat {...stat} />
      {delta.pct ? (
        <Text variant="meta" weight="semiBold" style={{ color: delta.pct > 0 ? trend.up : trend.down }}>
          {delta.pct > 0 ? '+' : ''}{delta.pct}%
        </Text>
      ) : null}
    </View>
  );
}

/** Label and value; long exercise names truncate instead of pushing the label out. */
function Row({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const ink = useInk();
  return (
    <>
      <Divider spacing={space.md} />
      <TouchableOpacity style={styles.row} onPress={onPress} disabled={!onPress} activeOpacity={0.7}>
        <Text variant="body" tone="primary">{label}</Text>
        <Text variant="meta" tone="secondary" style={styles.value} numberOfLines={1}>{value}</Text>
        {onPress && <Ionicons name="chevron-forward" size={16} color={ink.muted} />}
      </TouchableOpacity>
    </>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', gap: space.md },
  total: { flex: 1 },
  days: { marginTop: space.lg },
  dayEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xs },
  splitBar: { flexDirection: 'row', gap: 3, height: 10 },
  splitPart: { borderRadius: 3 },
  splitKey: { flexDirection: 'row', gap: space.lg, marginTop: space.sm },
  splitItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  value: { flex: 1, textAlign: 'right' },
});
