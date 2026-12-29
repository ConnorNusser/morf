// Body graph: per-region state for the 16-region front/back body map.
// A region gets a strength tier from the ranked lifts that train it as a main
// muscle; every region also gets a training-volume state, which is what regions
// without a ranked lift display. Pure + clock-injectable.
import {
  ALL_BODY_REGIONS,
  BodyRegion,
  regionMeta,
  regionsForExercise,
} from '@/lib/data/bodyRegions';
import { getStrengthTier, StrengthTier, TIER_THRESHOLDS } from '@/lib/data/strengthStandards';
import { isRankable, LiftRank, rankLift, RankMetric, RankProfile, RankSet, valueForPercentile } from '@/lib/history/liftRank';
import { DAY_MS } from '@/lib/utils/utils';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { Gender, LoggedWorkout } from '@/types';

export const VOLUME_WINDOW_WEEKS = 4; // sets/week is averaged over this window
export const FRESH_HOURS = 72; // "recently trained" glow
export const SECONDARY_CREDIT = 0.5;

// Weekly-set bands (roughly MEV → MAV for hypertrophy).
export type TrainingLevel = 'none' | 'light' | 'moderate' | 'high';

export function trainingLevel(setsPerWeek: number): TrainingLevel {
  if (setsPerWeek <= 0) return 'none';
  if (setsPerWeek < 6) return 'light';
  if (setsPerWeek < 12) return 'moderate';
  return 'high';
}

export interface BodyGraphProfile {
  bodyWeightLbs: number;
  gender: Gender;
  age?: number;
}

export interface RegionLift {
  exerciseId: string;
  metric: RankMetric;
  best: number; // lbs, or reps when metric is 'reps'
  percentile: number;
  tier: StrengthTier;
  estimate: boolean; // machine or cable: counts for less
  next: LiftRank['next'];
}

export interface NextTierTarget {
  tier: StrengthTier;
  exerciseId: string; // the lift that gets there fastest
  metric: RankMetric;
  target: number; // lbs, or reps
  delta: number;
}

// A muscle's rank comes from its best few lifts, so light accessory work can't
// pull it down much. The best counts most, and machine estimates count half.
const SLOT_WEIGHTS = [1, 0.5, 0.25];
const ESTIMATE_WEIGHT = 0.5;

type Scored = Pick<RegionLift, 'percentile' | 'estimate'>;

export function regionPercentile(lifts: Scored[]): number {
  const top = [...lifts].sort((a, b) => b.percentile - a.percentile).slice(0, SLOT_WEIGHTS.length);
  let sum = 0;
  let total = 0;
  top.forEach((lift, i) => {
    const weight = SLOT_WEIGHTS[i] * (lift.estimate ? ESTIMATE_WEIGHT : 1);
    sum += lift.percentile * weight;
    total += weight;
  });
  return total > 0 ? sum / total : 0;
}

export interface RegionState {
  region: BodyRegion;
  // Strength (null when no rankable lift trains this region as a primary mover).
  percentile: number | null;
  tier: StrengthTier | null;
  lifts: RegionLift[]; // ranked lifts for this muscle, strongest first
  next: NextTierTarget | null;
  // Volume (always present).
  setsPerWeek: number; // credited sets/week over VOLUME_WINDOW_WEEKS
  training: TrainingLevel;
  lastTrained: Date | null;
  fresh: boolean;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// The single-lift improvement that ranks the muscle up with the smallest climb.
function nextTierTarget(lifts: RegionLift[], percentile: number, profile: RankProfile): NextTierTarget | null {
  const next = TIER_THRESHOLDS.find(t => t.threshold > percentile);
  if (!next) return null;

  let best: { climb: number; target: NextTierTarget } | null = null;
  for (const lift of lifts) {
    const others = lifts.filter(l => l !== lift);
    for (let p = lift.percentile + 1; p <= 99; p++) {
      if (best && p - lift.percentile >= best.climb) break;
      if (Math.round(regionPercentile([...others, { ...lift, percentile: p }])) < next.threshold) continue;
      const target = valueForPercentile(lift.exerciseId, lift.metric, p, profile);
      if (target !== null) {
        best = {
          climb: p - lift.percentile,
          target: {
            tier: next.label,
            exerciseId: lift.exerciseId,
            metric: lift.metric,
            target,
            delta: Math.max(1, target - lift.best),
          },
        };
      }
      break;
    }
  }
  return best?.target ?? null;
}

export function computeBodyGraph(
  history: LoggedWorkout[],
  profile: BodyGraphProfile,
  now: Date = new Date(),
): RegionState[] {
  const windowStart = now.getTime() - VOLUME_WINDOW_WEEKS * 7 * DAY_MS;
  const credited = new Map<BodyRegion, number>();
  const lastTrained = new Map<BodyRegion, number>();
  const rankableSets = new Map<string, RankSet[]>();

  for (const w of history) {
    const t = new Date(w.createdAt).getTime();
    for (const ex of w.exercises || []) {
      const working = (ex.completedSets || []).filter(s => s.completed && s.isWarmup !== true);
      if (working.length === 0) continue;

      const catalog = getExercise(ex.id);
      const regions = catalog
        ? regionsForExercise(catalog)
        : { primary: [] as BodyRegion[], secondary: [] as BodyRegion[] };

      for (const r of [...regions.primary, ...regions.secondary]) {
        if (t > (lastTrained.get(r) ?? -Infinity)) lastTrained.set(r, t);
      }
      if (t >= windowStart && t <= now.getTime()) {
        for (const r of regions.primary) credited.set(r, (credited.get(r) ?? 0) + working.length);
        for (const r of regions.secondary) {
          credited.set(r, (credited.get(r) ?? 0) + working.length * SECONDARY_CREDIT);
        }
      }

      if (isRankable(ex.id)) {
        const sets = rankableSets.get(ex.id) ?? [];
        sets.push(...working);
        rankableSets.set(ex.id, sets);
      }
    }
  }

  // Region → ranked lifts that train it as a main muscle.
  const rankProfile: RankProfile = { bodyweightLbs: profile.bodyWeightLbs, gender: profile.gender, age: profile.age };
  const regionLifts = new Map<BodyRegion, RegionLift[]>();
  for (const [exerciseId, sets] of rankableSets) {
    const catalog = getExercise(exerciseId);
    const rank = catalog && rankLift(exerciseId, sets, rankProfile);
    if (!rank) continue;
    const lift: RegionLift = {
      exerciseId,
      metric: rank.metric,
      best: rank.best,
      percentile: rank.percentile,
      tier: rank.tier,
      estimate: rank.estimate,
      next: rank.next,
    };
    for (const r of regionsForExercise(catalog).primary) {
      regionLifts.set(r, [...(regionLifts.get(r) ?? []), lift]);
    }
  }

  const freshCutoff = now.getTime() - FRESH_HOURS * 60 * 60 * 1000;
  return ALL_BODY_REGIONS.map(region => {
    const lifts = (regionLifts.get(region) ?? []).sort((a, b) => b.percentile - a.percentile);
    const percentile = lifts.length ? Math.round(regionPercentile(lifts)) : null;
    const setsPerWeek = round1((credited.get(region) ?? 0) / VOLUME_WINDOW_WEEKS);
    const last = lastTrained.get(region);
    return {
      region,
      percentile,
      tier: percentile === null ? null : getStrengthTier(percentile),
      lifts,
      next: percentile === null ? null : nextTierTarget(lifts, percentile, rankProfile),
      setsPerWeek,
      training: trainingLevel(setsPerWeek),
      lastTrained: last === undefined ? null : new Date(last),
      fresh: last !== undefined && last >= freshCutoff && last <= now.getTime(),
    };
  });
}

function tierRank(tier: StrengthTier): number {
  return TIER_THRESHOLDS.findIndex(t => t.label === tier);
}

export interface RankUp {
  region: BodyRegion;
  from: StrengthTier;
}

/** Muscles that rank higher now than in `before`. First-time ranks don't count. */
export function rankUpsSince(before: RegionState[], now: RegionState[]): RankUp[] {
  const old = new Map(before.map(r => [r.region, r.tier]));
  return now.flatMap(r => {
    const from = old.get(r.region);
    return from && r.tier && tierRank(r.tier) > tierRank(from) ? [{ region: r.region, from }] : [];
  });
}

/** The muscles nearest their next rank, one per lift so the advice doesn't repeat. */
export function closestRankUps(regions: RegionState[], count: number): (RegionState & { next: NextTierTarget })[] {
  const gap = (r: RegionState) => (TIER_THRESHOLDS.find(t => t.label === r.next?.tier)?.threshold ?? 0) - (r.percentile ?? 0);
  const seen = new Set<string>();
  return regions
    .filter((r): r is RegionState & { next: NextTierTarget } => r.next !== null)
    .sort((a, b) => gap(a) - gap(b))
    .filter(r => !seen.has(r.next.exerciseId) && seen.add(r.next.exerciseId))
    .slice(0, count);
}

// Sub-tier ranks a region must trail the overall tier by to count as lagging.
export const LAGGING_GAP = 2;

// The weakest ranked region, if it trails the overall tier by at least
// LAGGING_GAP sub-tiers (e.g. overall B+, hamstrings C+). Drives Home's nudge.
export function findLaggingRegion(regions: RegionState[], overallPercentile: number): RegionState | null {
  if (overallPercentile <= 0) return null;
  const overallRank = tierRank(getStrengthTier(overallPercentile));
  let worst: RegionState | null = null;
  for (const r of regions) {
    if (r.tier === null) continue;
    if (overallRank - tierRank(r.tier) < LAGGING_GAP) continue;
    if (!worst || (r.percentile ?? 0) < (worst.percentile ?? 0)) worst = r;
  }
  return worst;
}

export function regionLabel(region: BodyRegion): string {
  return regionMeta(region).label;
}
