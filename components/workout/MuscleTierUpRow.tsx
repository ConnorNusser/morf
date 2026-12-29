// Muscles that ranked up this session: a small body graph with those regions
// lit, and "Chest B → B+" beside it.
import Card from '@/components/Card';
import BodyGraph from '@/components/gamification/BodyGraph';
import { Text } from '@/components/Themed';
import { regionMeta } from '@/lib/data/bodyRegions';
import { getTierColor } from '@/lib/data/strengthStandards';
import { tierUpGraphStates } from '@/lib/gamification/bodyGraphDisplay';
import { RegionTierUp } from '@/lib/gamification/sessionRewards';
import { space } from '@/lib/ui/tokens';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

export default function MuscleTierUpRow({ tierUps }: { tierUps: RegionTierUp[] }) {
  const states = useMemo(() => tierUpGraphStates(tierUps), [tierUps]);
  const highlight = useMemo(() => tierUps.map(t => t.region), [tierUps]);
  if (tierUps.length === 0) return null;

  return (
    <Card title={tierUps.length === 1 ? 'Muscle rank up' : 'Muscle rank ups'}>
      <View style={styles.row}>
        <BodyGraph regions={states} highlight={highlight} compact />
        <View style={styles.list}>
          {tierUps.map(t => (
            <View key={t.region} style={styles.line}>
              <Text variant="body" tone="primary" style={styles.name}>
                {regionMeta(t.region).label}
              </Text>
              <Text variant="body" weight="bold" style={{ color: getTierColor(t.to) }}>
                {t.from ? `${t.from} → ${t.to}` : t.to}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  list: { flex: 1, gap: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1 },
});
