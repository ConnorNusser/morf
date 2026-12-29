// Tiny bar chart: one bar per value, the latest (or `highlightAll`) in color.
import { useInk } from '@/components/Themed';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface Props {
  values: number[];
  color: string;
  height?: number;
  /** Color every non-zero bar instead of just the last. */
  highlightAll?: boolean;
  /** Scale from the lowest value so small changes show (trends, not totals). */
  fromMin?: boolean;
  style?: StyleProp<ViewStyle>;
}

function MiniBars({ values, color, height = 24, highlightAll = false, fromMin = false, style }: Props) {
  const ink = useInk();
  const max = Math.max(...values, 0);
  const min = fromMin ? Math.min(...values) : 0;
  const range = max - min || 1;
  return (
    <View style={[styles.row, { height }, style]}>
      {values.map((v, i) => (
        <View
          key={i}
          style={[
            styles.bar,
            {
              height: v > 0 ? Math.max(4, height * (0.2 + 0.8 * ((v - min) / range))) : 3,
              backgroundColor: v <= 0 ? ink.ghost : highlightAll || i === values.length - 1 ? color : ink.faint,
            },
          ]}
        />
      ))}
    </View>
  );
}

export default React.memo(MiniBars);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { flex: 1, borderRadius: 2 },
});
