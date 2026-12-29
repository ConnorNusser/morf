// The rank of any single lift, whatever it's measured in:
//  - weighted lifts: estimated 1RM against bodyweight-ratio standards
//  - pull-ups, dips and the like: bodyweight plus added weight, or reps
//  - other bodyweight moves: most reps in one set
// Lifts without standards return null and show personal progress only. Pure.
import { LOADED_BODYWEIGHT_STANDARDS, REP_STANDARDS, StandardPoints } from '@/lib/data/bodyweightStandards';
import {
  AGE_ADJUSTMENT_FACTORS,
  BORROWED_STANDARDS,
  calculateStrengthPercentile,
  e1rmLbs,
  getAgeCategory,
  getStrengthTier,
  standardFor,
  standardsSex,
  StrengthTier,
  TIER_THRESHOLDS,
} from '@/lib/data/strengthStandards';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { Gender, WeightUnit } from '@/types';

export interface RankProfile {
  bodyweightLbs: number;
  gender: Gender;
  age?: number;
}

export interface RankSet {
  weight: number;
  reps: number;
  unit?: WeightUnit;
}

/** What the lift is ranked on. 'total' = bodyweight plus added weight. */
export type RankMetric = 'e1rm' | 'total' | 'reps';

export interface LiftRank {
  metric: RankMetric;
  /** lbs for e1rm and total, a count for reps. */
  best: number;
  percentile: number; // rounded
  tier: StrengthTier;
  next: { tier: StrengthTier; target: number; delta: number } | null;
  /** Machine, cable or borrowed standards: comparable to others only roughly. */
  estimate: boolean;
  /** The lift whose standards were used, when it isn't this one. */
  basedOn: string | null;
}

// The percentile each of the five standard points stands for.
const POINT_PERCENTILES = [10, 25, 50, 75, 90];
const ESTIMATE_EQUIPMENT = new Set(['machine', 'smith-machine', 'cable']);
// People sometimes log their own bodyweight as the weight on a pull-up. Anything
// this close to it is read that way instead of as a record-breaking added load.
const LOGGED_BODYWEIGHT = 0.85;

function percentileFromPoints(value: number, points: StandardPoints): number {
  if (value <= 0) return 0;
  let floor = { value: 0, percentile: 0 };
  for (let i = 0; i < points.length; i++) {
    const point = { value: points[i], percentile: POINT_PERCENTILES[i] };
    if (value < point.value) {
      const t = (value - floor.value) / (point.value - floor.value);
      return floor.percentile + t * (point.percentile - floor.percentile);
    }
    floor = point;
  }
  return Math.min(99, 90 + ((value - floor.value) / (floor.value * 0.2)) * 9);
}

const ageFactor = (age?: number) => (age ? (AGE_ADJUSTMENT_FACTORS[getAgeCategory(age)] ?? 1) : 1);

export function isRankable(exerciseId: string): boolean {
  return exerciseId in REP_STANDARDS || standardFor(exerciseId, 'male') !== undefined;
}

export function isEstimate(exerciseId: string): boolean {
  if (exerciseId in BORROWED_STANDARDS) return true;
  return (getCatalogExercise(exerciseId)?.equipment ?? []).some(e => ESTIMATE_EQUIPMENT.has(e));
}

/** Unrounded percentile of one performance on a lift. */
export function percentileFor(exerciseId: string, metric: RankMetric, value: number, profile: RankProfile): number {
  const sex = standardsSex(profile.gender);
  if (metric === 'e1rm') {
    return calculateStrengthPercentile(value, profile.bodyweightLbs, profile.gender, exerciseId, profile.age);
  }
  const adjusted = value / ageFactor(profile.age);
  return metric === 'reps'
    ? percentileFromPoints(adjusted, REP_STANDARDS[exerciseId][sex])
    : percentileFromPoints(adjusted / profile.bodyweightLbs, LOADED_BODYWEIGHT_STANDARDS[exerciseId][sex]);
}

/** Smallest whole value that reaches `percentile`, or null when it's off the scale. */
export function valueForPercentile(
  exerciseId: string,
  metric: RankMetric,
  percentile: number,
  profile: RankProfile,
): number | null {
  const reaches = (v: number) => percentileFor(exerciseId, metric, v, profile) >= percentile;
  let hi = metric === 'reps' ? 400 : profile.bodyweightLbs * 8;
  if (!reaches(hi)) return null;
  let lo = 0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (reaches(mid)) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi - 1e-6);
}

/** Every way this set can count toward the lift's rank. */
function performances(exerciseId: string, set: RankSet, profile: RankProfile): { metric: RankMetric; value: number }[] {
  if (set.reps <= 0) return [];
  const unit = set.unit ?? 'lbs';
  if (!(exerciseId in REP_STANDARDS)) {
    return set.weight > 0 ? [{ metric: 'e1rm', value: e1rmLbs(set.weight, set.reps, unit) }] : [];
  }
  const added = set.weight > 0 ? e1rmLbs(set.weight, 1, unit) : 0;
  const loaded = added > 0 && added < profile.bodyweightLbs * LOGGED_BODYWEIGHT && exerciseId in LOADED_BODYWEIGHT_STANDARDS;
  const reps = { metric: 'reps' as const, value: set.reps };
  return loaded
    ? [reps, { metric: 'total', value: e1rmLbs(profile.bodyweightLbs + added, set.reps, 'lbs') }]
    : [reps];
}

export function rankLift(exerciseId: string, sets: RankSet[], profile: RankProfile): LiftRank | null {
  if (profile.bodyweightLbs <= 0 || !isRankable(exerciseId)) return null;

  let best: { metric: RankMetric; value: number; percentile: number } | null = null;
  for (const set of sets) {
    for (const p of performances(exerciseId, set, profile)) {
      const percentile = percentileFor(exerciseId, p.metric, p.value, profile);
      // Ties at the top of the scale still keep the bigger lift.
      if (!best || percentile > best.percentile || (percentile === best.percentile && p.metric === best.metric && p.value > best.value)) {
        best = { ...p, percentile };
      }
    }
  }
  if (!best) return null;

  const { metric, value, percentile } = best;
  const threshold = TIER_THRESHOLDS.find(t => t.threshold > percentile);
  const target = threshold ? valueForPercentile(exerciseId, metric, threshold.threshold, profile) : null;
  return {
    metric,
    best: Math.round(value),
    percentile: Math.round(percentile),
    tier: getStrengthTier(percentile),
    next: threshold && target !== null ? { tier: threshold.label, target, delta: Math.max(1, Math.ceil(target - value)) } : null,
    estimate: isEstimate(exerciseId),
    basedOn: BORROWED_STANDARDS[exerciseId] ?? null,
  };
}
