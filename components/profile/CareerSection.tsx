// Career on Profile: lifetime totals and the next achievement. Tap for the full
// Career screen. Strength and level live in the hero above, not here.
import CareerModal from '@/components/gamification/CareerModal';
import ActivityHeatmap from '@/components/profile/ActivityHeatmap';
import { Text, useInk } from '@/components/Themed';
import Badge from '@/components/ui/Badge';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import Stat from '@/components/ui/Stat';
import { summarizeAchievements } from '@/lib/gamification/achievements';
import { CareerData, loadCareerData } from '@/lib/gamification/careerData';
import { formatCompact } from '@/lib/gamification/careerStats';
import { cardPad, cardSurface } from '@/lib/ui/status';
import { space } from '@/lib/ui/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface CareerSectionProps {
  /** Receives each fresh load, so the Profile hero can reuse it instead of loading twice. */
  onLoaded?: (data: CareerData) => void;
  /** Changes when the lift visibility settings do, to reload the totals. */
  version: number;
}

export default function CareerSection({ onLoaded, version }: CareerSectionProps) {
  const ink = useInk();
  const [data, setData] = useState<CareerData | null>(null);
  const [showModal, setShowModal] = useState(false);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const load = useCallback(async () => {
    try {
      const next = await loadCareerData();
      setData(next);
      onLoadedRef.current?.(next);
    } catch (err) {
      console.error('CareerSection: failed to load', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- version is the reload trigger
    }, [load, version]),
  );

  if (!data) return null;

  const { stats } = data;
  const { nextUp, unlockedCount, total } = summarizeAchievements(data.achievements);

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setShowModal(true)}
        accessibilityRole="button"
        accessibilityLabel="Open career"
      >
        <View style={styles.header}>
          <SectionLabel style={styles.title}>Career</SectionLabel>
          {data.newIds.size > 0 ? <Badge label={`${data.newIds.size} new`} /> : null}
          <Ionicons name="chevron-forward" size={18} color={ink.muted} />
        </View>
        <View style={[cardSurface, styles.card]}>
          {stats.totalWorkouts > 0 ? (
            <View style={styles.stats}>
              <Stat value={formatCompact(stats.totalWorkouts)} label={stats.totalWorkouts === 1 ? 'Workout' : 'Workouts'} style={styles.stat} />
              <Stat value={formatCompact(stats.totalVolume)} unit={stats.unit} label="Lifted" style={styles.stat} />
              <Stat value={stats.longestStreak} unit="wk" label="Best streak" style={styles.stat} />
            </View>
          ) : (
            <Text variant="body" tone="muted">Log a workout to start your career totals.</Text>
          )}
          {stats.totalWorkouts > 0 ? <ActivityHeatmap weeks={data.heatmap.weeks} /> : null}
          {nextUp ? (
            <View style={styles.next}>
              <View style={styles.nextRow}>
                <Text variant="meta" tone="secondary" numberOfLines={1} style={styles.title}>Next: {nextUp.title}</Text>
                <Text variant="meta" tone="muted">{formatCompact(nextUp.current)} of {formatCompact(nextUp.target)}</Text>
              </View>
              <SoftBar progress={nextUp.progress} color={ink.secondary} />
            </View>
          ) : null}
          <Text variant="meta" tone="muted">{unlockedCount} of {total} achievements</Text>
        </View>
      </TouchableOpacity>

      <CareerModal visible={showModal} onClose={() => { setShowModal(false); load(); }} />
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  title: { flex: 1, marginBottom: 0 },
  card: { padding: cardPad, gap: space.lg },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1 },
  next: { gap: space.sm },
  nextRow: { flexDirection: 'row', gap: space.md },
});
