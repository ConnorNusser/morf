// Front and back body map. Ranked muscles take their tier color; muscles that
// are trained but unranked get a neutral wash by volume; the rest stay dim.
// Artwork lives in bodyGraphPaths.ts, fill rules in lib/gamification/bodyGraphDisplay.ts.
import { Text, useInk } from '@/components/Themed';
import { useUser } from '@/contexts/UserContext';
import { BodyRegion, regionMeta } from '@/lib/data/bodyRegions';
import { getBaseTier, RADAR_TIER_THRESHOLDS, StrengthTierBase, standardsSex, TIER_COLORS, tierFloorPercentile } from '@/lib/data/strengthStandards';
import { RegionState } from '@/lib/gamification/bodyGraph';
import { regionFill } from '@/lib/gamification/bodyGraphDisplay';
import { tierFoil } from '@/lib/ui/tierFoil';
import { mixHex, radius, space } from '@/lib/ui/tokens';
import React, { useEffect, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  SharedValue,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { Figure, FIGURES, FigureView, regionsInView } from './bodyGraphPaths';

const AnimatedG = Animated.createAnimatedComponent(G);

const COMPACT_HEIGHT = 150;
const DIMMED_OPACITY = 0.3;
const PULSE_PEAK = 0.45;
const BASES = RADAR_TIER_THRESHOLDS.map(t => t.label);

const tierLight = (base: StrengthTierBase) => tierFoil(Math.max(1, tierFloorPercentile(base))).light;

interface Props {
  regions: RegionState[];
  onRegionPress?: (region: RegionState) => void;
  /** Dims every other region (completion-screen mini view). */
  highlight?: BodyRegion[];
  /** Small and non-interactive; shows only the views that contain a highlighted region. */
  compact?: boolean;
}

export default function BodyGraph({ regions, onRegionPress, highlight, compact = false }: Props) {
  const ink = useInk();
  const { userProfile } = useUser();
  const sex = standardsSex(userProfile?.gender ?? 'male');
  const gradientId = `tier${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  const byRegion = useMemo(() => new Map(regions.map(r => [r.region, r])), [regions]);
  const highlightSet = useMemo(() => (highlight ? new Set(highlight) : null), [highlight]);

  // One-shot pulse for regions trained in the last 72h.
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);
  const anyFresh = !compact && regions.some(r => r.fresh);
  useEffect(() => {
    if (!anyFresh || reduced) return;
    pulse.value = withDelay(
      350,
      withSequence(withTiming(PULSE_PEAK, { duration: 450 }), withTiming(0, { duration: 800 })),
    );
  }, [anyFresh, reduced, pulse]);

  const views: FigureView[] = useMemo(() => {
    const both: FigureView[] = ['front', 'back'];
    if (!compact || !highlight) return both;
    const needed = both.filter(v => highlight.some(r => regionMeta(r).view === v));
    return needed.length ? needed : ['front'];
  }, [compact, highlight]);

  const interactive = !compact && !!onRegionPress;

  const renderFigure = (view: FigureView) => {
    const figure: Figure = FIGURES[sex][view];
    const [x, y, w, h] = figure.viewBox;
    return (
      <View key={view} style={compact ? { height: COMPACT_HEIGHT, aspectRatio: w / h } : styles.figure}>
        <View style={compact ? styles.fill : { aspectRatio: w / h }}>
          <Svg width="100%" height="100%" viewBox={`${x} ${y} ${w} ${h}`}>
            <Defs>
              {BASES.map(base => (
                <LinearGradient key={base} id={`${gradientId}${base}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={tierLight(base)} />
                  <Stop offset="1" stopColor={mixHex(tierLight(base), TIER_COLORS[base], 0.6)} />
                </LinearGradient>
              ))}
            </Defs>
            <Path d={figure.outline} fill={ink.hairline} />
            <Shapes paths={figure.rest} fill={ink.ghost} />
            {regionsInView(view, sex).map(region => {
              const state = byRegion.get(region);
              const fill = regionFill(state);
              const paths = figure.regions[region]!;
              const dimmed = !!highlightSet && !highlightSet.has(region);
              return (
                <G
                  key={region}
                  opacity={dimmed ? DIMMED_OPACITY : 1}
                  onPress={interactive && state ? () => onRegionPress?.(state) : undefined}
                >
                  {fill.kind === 'tier' ? (
                    <Shapes paths={paths} fill={`url(#${gradientId}${getBaseTier(fill.tier)})`} />
                  ) : (
                    <>
                      <Shapes paths={paths} fill={ink.ghost} />
                      {fill.kind === 'volume' ? (
                        <G opacity={0.15 + fill.intensity * 0.25}>
                          <Shapes paths={paths} fill={ink.primary} />
                        </G>
                      ) : null}
                    </>
                  )}
                  {anyFresh && state?.fresh ? <FreshPulse paths={paths} pulse={pulse} color={ink.primary} /> : null}
                </G>
              );
            })}
          </Svg>
        </View>
        {!compact && (
          <Text variant="meta" tone="muted" style={styles.viewLabel}>
            {view === 'front' ? 'Front' : 'Back'}
          </Text>
        )}
      </View>
    );
  };

  return (
    <View>
      <View style={styles.figures}>{views.map(renderFigure)}</View>
      {!compact && (
        <View style={styles.legend}>
          {BASES.map(base => (
            <View key={base} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: tierLight(base) }]} />
              <Text variant="meta" tone="secondary">{base}</Text>
            </View>
          ))}
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: ink.ghost }]} />
            <Text variant="meta" tone="secondary">Unranked</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function Shapes({ paths, fill }: { paths: string[]; fill: string }) {
  return (
    <>
      {paths.map((d, i) => <Path key={i} d={d} fill={fill} />)}
    </>
  );
}

// Each pulsing region owns its animated props; the clock is shared.
function FreshPulse({ paths, pulse, color }: { paths: string[]; pulse: SharedValue<number>; color: string }) {
  const animatedProps = useAnimatedProps(() => ({ opacity: pulse.value }));
  return (
    <AnimatedG animatedProps={animatedProps} opacity={0}>
      <Shapes paths={paths} fill={color} />
    </AnimatedG>
  );
}

const SWATCH = 10;

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  figure: { flex: 1 },
  fill: { flex: 1 },
  viewLabel: { marginTop: space.xs, textAlign: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm, marginTop: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: radius.pill },
});
