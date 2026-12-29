// What the muscle page shows: the next set to aim for, rank over time, and the
// workout request behind its Train button. Pure + clock-injectable.
import { RANK_GROUPS, regionMeta, regionsForExercise } from '@/lib/data/bodyRegions';
import { e1rmLbs, StrengthTier } from '@/lib/data/strengthStandards';
import { DAY_MS } from '@/lib/utils/utils';
import { getExercise } from '@/lib/workout/exerciseCatalog';
import { convertWeight, LoggedWorkout, WeightUnit } from '@/types';
import { BodyGraphProfile, computeBodyGraph, MuscleRank, muscleRanks, NextTierTarget, RegionState } from './bodyGraph';
import { isRealistic, unitLabel } from './bodyGraphDisplay';

export interface MuscleGoal {
  next: NextTierTarget;
  /** What ranks up: the whole muscle, or its weakest part when that's nearer. */
  label: string;
}

const weakestFirst = (regions: RegionState[]) =>
  regions.filter(r => r.percentile !== null).sort((a, b) => a.percentile! - b.percentile!);

export function muscleGoal(muscle: MuscleRank): MuscleGoal | null {
  if (muscle.next && isRealistic(muscle.next)) return { next: muscle.next, label: muscle.label };
  const part = weakestFirst(muscle.regions).find(r => r.next && isRealistic(r.next));
  return part ? { next: part.next!, label: regionMeta(part.region).label } : null;
}

export interface TargetSet {
  /** In the user's unit; null when the target is reps alone. */
  weight: number | null;
  reps: number;
  /** The weight is added on top of bodyweight. */
  added: boolean;
}

const REP_CHOICES = [8, 5, 3];
const PLATE_STEP: Record<WeightUnit, number> = { lbs: 5, kg: 2.5 };

/** Sets that would each reach the goal, at weights you can load. */
export function targetSets(next: NextTierTarget, profile: BodyGraphProfile, unit: WeightUnit): TargetSet[] {
  if (next.metric === 'reps') return [{ weight: null, reps: next.target, added: false }];
  const added = next.metric === 'total';
  const base = added ? profile.bodyWeightLbs : 0;
  const step = PLATE_STEP[unit];
  return REP_CHOICES.flatMap(reps => {
    for (let weight = step; weight < 2000; weight += step) {
      if (e1rmLbs(base + convertWeight(weight, unit, 'lbs'), reps, 'lbs') >= next.target) return { weight, reps, added };
    }
    return [];
  });
}

/** "210 lb × 8" / "+25 lb × 5" / "11 reps". */
export function formatTargetSet({ weight, reps, added }: TargetSet, unit: WeightUnit): string {
  return weight === null ? `${reps} reps` : `${added ? '+' : ''}${weight} ${unitLabel(unit)} × ${reps}`;
}

const HISTORY_WEEKS = 26;

export interface RankPoint {
  date: string; // ISO
  percentile: number;
  /** Set when the muscle ranked up since the week before, with the lift that improved most. */
  rankUp?: { tier: StrengthTier; lift: string | null; date: string };
}

const liftPercentiles = (muscle: MuscleRank) =>
  new Map(muscle.regions.flatMap(r => r.lifts).map(l => [l.exerciseId, l.percentile]));

function mostImproved(before: MuscleRank, now: MuscleRank): string | null {
  const old = liftPercentiles(before);
  const [best] = [...liftPercentiles(now)]
    .map(([id, p]) => ({ id, gain: p - (old.get(id) ?? 0) }))
    .filter(l => l.gain > 0)
    .sort((a, b) => b.gain - a.gain);
  return best ? (getExercise(best.id)?.name ?? null) : null;
}

// Only sets no earlier set already matched or beat: the rest can't move a rank,
// and dropping them keeps long histories fast.
function recordSets(history: LoggedWorkout[], include: (exerciseId: string) => boolean): LoggedWorkout[] {
  const kept = new Map<string, { weight: number; reps: number; unit?: WeightUnit }[]>();
  return [...history]
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map(w => ({
      ...w,
      exercises: (w.exercises ?? [])
        .filter(ex => include(ex.id))
        .map(ex => {
          const best = kept.get(ex.id) ?? [];
          kept.set(ex.id, best);
          const completedSets = (ex.completedSets ?? []).filter(s => {
            if (!s.completed || s.isWarmup) return false;
            if (best.some(k => k.unit === s.unit && k.weight >= s.weight && k.reps >= s.reps)) return false;
            best.push(s);
            return true;
          });
          return { ...ex, completedSets };
        })
        .filter(ex => ex.completedSets.length > 0),
    }))
    .filter(w => w.exercises.length > 0);
}

/** The muscle's percentile each week for six months, from the first time it was ranked. */
export function muscleHistory(
  history: LoggedWorkout[],
  profile: BodyGraphProfile,
  label: string,
  now: Date = new Date(),
): RankPoint[] {
  const regions = new Set(RANK_GROUPS.find(g => g.label === label)?.regions ?? []);
  const relevant = recordSets(history, id => {
    const known = getExercise(id);
    return !!known && regionsForExercise(known).primary.some(r => regions.has(r));
  });
  const rankAt = (at: Date) =>
    muscleRanks(computeBodyGraph(relevant.filter(w => new Date(w.createdAt) <= at), profile, at), profile).find(m => m.label === label);
  // The session that first reached this rank, within the week ending at `end`.
  const reachedOn = (tier: StrengthTier, end: Date): Date => {
    const start = end.getTime() - 7 * DAY_MS;
    const days = relevant.map(w => new Date(w.createdAt)).filter(d => d.getTime() > start && d <= end);
    return days.sort((a, b) => a.getTime() - b.getTime()).find(d => rankAt(d)?.tier === tier) ?? end;
  };

  const points: RankPoint[] = [];
  let previous: MuscleRank | null = null;
  for (let weeks = HISTORY_WEEKS; weeks >= 0; weeks--) {
    const at = new Date(now.getTime() - weeks * 7 * DAY_MS);
    const rank = rankAt(at);
    if (!rank || rank.percentile === null) continue;
    const rankedUp = previous?.tier && rank.tier !== previous.tier && rank.percentile > previous.percentile!;
    points.push({
      date: at.toISOString(),
      percentile: rank.percentile,
      ...(rankedUp ? { rankUp: { tier: rank.tier!, lift: mostImproved(previous!, rank), date: reachedOn(rank.tier!, at).toISOString() } } : {}),
    });
    previous = rank;
  }
  return points;
}

/** Free-text request for the workout generator, built around the goal. */
export function trainMuscleRequest(muscle: MuscleRank, goal: MuscleGoal | null, sets: TargetSet[], unit: WeightUnit): string {
  const base = `A ${muscle.label.toLowerCase()} workout`;
  if (!goal || !sets.length) return base;
  const lift = getExercise(goal.next.exerciseId)?.name ?? goal.next.exerciseId;
  return `${base} that starts with ${lift}, with a top set of ${formatTargetSet(sets[Math.min(1, sets.length - 1)], unit)}`;
}
