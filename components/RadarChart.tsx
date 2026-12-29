// Percentile per muscle group on a radar. Tap an axis to select it.
import { useInk } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { statusAccent } from '@/lib/ui/status';
import { tint } from '@/lib/ui/tokens';
import React, { useRef } from 'react';
import { Dimensions, GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

const MOVE_THRESHOLD = 10;
const LABEL_GUTTER = 56; // room for the longest axis label ("Shoulders")
const AXIS_FONT = 12; // chart axis labels only

interface RadarChartProps {
  data: { label: string; value: number }[];
  size?: number;
  /** Rings are drawn at these percentiles, plus the outer edge at 100. */
  tiers?: { label: string; threshold: number }[];
  selectedIndex?: number;
  onPointPress?: (index: number) => void;
}

export default function RadarChart({ data, size, tiers = [], selectedIndex = -1, onPointPress }: RadarChartProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const accent = statusAccent(currentTheme);

  const chartSize = size || Math.min(Dimensions.get('window').width - 32, 320);
  const center = chartSize / 2;
  const radius = center - LABEL_GUTTER;
  const angleStep = (Math.PI * 2) / Math.max(1, data.length);

  const at = (index: number, r: number) => {
    const angle = -Math.PI / 2 + angleStep * index;
    return { x: center + Math.cos(angle) * r, y: center + Math.sin(angle) * r, cos: Math.cos(angle), sin: Math.sin(angle) };
  };

  // A touch that moves is a scroll, not a tap.
  const press = useRef<GestureResponderEvent['nativeEvent'] | null>(null);
  const handleTouchMove = ({ nativeEvent }: GestureResponderEvent) => {
    const start = press.current;
    if (start && Math.hypot(nativeEvent.pageX - start.pageX, nativeEvent.pageY - start.pageY) > MOVE_THRESHOLD) {
      press.current = null;
    }
  };
  const handleTouchEnd = () => {
    const start = press.current;
    press.current = null;
    if (!start || !onPointPress || data.length === 0) return;
    const dx = start.locationX - center;
    const dy = start.locationY - center;
    if (Math.hypot(dx, dy) > radius + LABEL_GUTTER / 2) return;
    const fromTop = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
    onPointPress(Math.round(fromTop / angleStep) % data.length);
  };

  const rings = [...tiers.map(t => t.threshold).filter(t => t > 0 && t < 100), 100];
  const points = data.map((d, i) => at(i, radius * Math.max(0, Math.min(1, d.value / 100))));

  return (
    <View
      style={styles.container}
      onTouchStart={e => {
        press.current = { ...e.nativeEvent };
      }}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        press.current = null;
      }}
    >
      <Svg width={chartSize} height={chartSize}>
        {rings.map(threshold => (
          <Circle key={threshold} cx={center} cy={center} r={radius * (threshold / 100)} fill="none" stroke={ink.ghost} strokeWidth={1} />
        ))}

        {data.map((d, i) => {
          const end = at(i, radius);
          const label = at(i, radius + 8);
          return (
            <G key={d.label}>
              <Line x1={center} y1={center} x2={end.x} y2={end.y} stroke={ink.ghost} strokeWidth={1} />
              <SvgText
                x={label.x}
                y={label.y}
                dy={label.sin < -0.25 ? 0 : label.sin > 0.9 ? 8 : 4}
                fill={i === selectedIndex ? ink.primary : ink.secondary}
                fontSize={AXIS_FONT}
                fontWeight={i === selectedIndex ? '600' : '400'}
                textAnchor={Math.abs(label.cos) < 0.25 ? 'middle' : label.cos > 0 ? 'start' : 'end'}
              >
                {d.label}
              </SvgText>
            </G>
          );
        })}

        {points.length > 1 && (
          <Path
            d={`M ${points.map(p => `${p.x} ${p.y}`).join(' L ')} Z`}
            fill={tint(accent)}
            stroke={accent}
            strokeWidth={2}
          />
        )}
        {points.map((p, i) => (
          <Circle key={data[i].label} cx={p.x} cy={p.y} r={i === selectedIndex ? 6 : 3.5} fill={accent} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
});
