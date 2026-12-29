// A muscle group's strength: label, tier-colored bar, percentile.
import { Text } from '@/components/Themed';
import SoftBar from '@/components/ui/SoftBar';
import { tierFoil } from '@/lib/ui/tierFoil';
import { space } from '@/lib/ui/tokens';
import { getPercentileSuffix } from '@/lib/utils/utils';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function PercentileRow({ label, percentile }: { label: string; percentile: number }) {
  return (
    <View style={styles.row}>
      <Text variant="body" tone="primary" style={styles.label}>
        {label}
      </Text>
      {percentile > 0 ? (
        <>
          <SoftBar progress={percentile / 100} color={tierFoil(percentile).light} style={styles.bar} />
          <Text variant="body" tone="primary" weight="semiBold" style={styles.value}>
            {percentile}
            {getPercentileSuffix(percentile)}
          </Text>
        </>
      ) : (
        <Text variant="meta" tone="muted">
          Not logged yet
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  label: { width: 88 },
  bar: { flex: 1 },
  value: { minWidth: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
