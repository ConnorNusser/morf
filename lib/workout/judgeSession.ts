/**
 * judgeSession — one rule for "how did this exercise go?".
 *
 * Every working set becomes an estimated 1RM (Epley, reps capped at 30). The
 * session's strength is the upper-median of those, so one collapsed or one
 * heroic set can't decide it, and pyramids, top-single + back-offs, mixed
 * weights and missed sets all read the same way. That strength is then
 * re-expressed as "reps at the working weight": the weight the routine asked
 * for (recorded on the sets since targets were saved), unless most sets were
 * done at a different weight — then, as with no target, the median weight lifted.
 * The lifter's own choice is the better guide to what they can do. The existing double-progression rule (progression.ts) decides what
 * comes next from those reps, so labels match what actually happened:
 * 135×5,5,5 against a 3×8 target is a miss, 135×12 is an overshoot.
 *
 * Pure; legacy sessions without targets or roles still judge sensibly.
 */
import { epleyFactor } from '@/lib/data/strengthStandards';
import { convertWeight, WeightUnit } from '@/types';
import { LastPerformance } from './progression';

export interface JudgedSet {
  weight: number;
  reps: number;
  unit: WeightUnit;
  completed: boolean;
  isWarmup?: boolean;
  targetWeight?: number;
  targetReps?: number;
}

export interface SessionJudgement extends LastPerformance {
  /** Session strength (upper-median e1RM of working sets), in `unit`. 0 = bodyweight. */
  e1rm: number;
  /** Reps the routine prescribed this session (first working set's target), if recorded. */
  targetReps?: number;
  /** The weight the routine asked for, set only when most sets used another one. */
  overriddenWeight?: number;
  /** Working sets judged. */
  sets: number;
}

const REP_CAP = 30;
// Within 1% is the same weight (unit conversion rounding).
const SAME_WEIGHT = 0.01;

const upperMedian = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.ceil((s.length - 1) / 2)];
};

/** Reps at `weight` implied by an e1RM (inverse Epley), floored, ≥ 0. */
export function repsAt(e1rm: number, weight: number): number {
  if (weight <= 0) return 0;
  return Math.max(0, Math.floor((e1rm / weight - 1) * 30 + 1e-9));
}

/**
 * Judge one exercise's logged sets. Returns null when nothing judgeable was
 * done (no completed working sets). Weights are reported in the sets' unit
 * (the first working set's), converting any mixed-unit sets.
 */
export function judgeSession(sets: JudgedSet[]): SessionJudgement | null {
  const work = sets.filter(s => s.completed && s.reps > 0 && s.isWarmup !== true);
  if (work.length === 0) return null;
  const unit = work[0].unit;
  const inUnit = (w: number, u: WeightUnit) => (u === unit ? w : convertWeight(w, u, unit));
  const targetReps = work.find(s => s.targetReps != null)?.targetReps;

  const loaded = work.filter(s => s.weight > 0);
  // Pure bodyweight: judge reps directly (upper-median).
  if (loaded.length === 0) {
    return { weight: 0, reps: upperMedian(work.map(s => s.reps)), unit, e1rm: 0, targetReps, sets: work.length };
  }

  // Legacy sessions (no recorded roles) can open with unflagged warmups. Drop
  // sets clearly below the working load (< 75% of the heaviest) before judging.
  const hasRoles = sets.some(s => s.isWarmup !== undefined);
  const heaviest = Math.max(...loaded.map(s => inUnit(s.weight, s.unit)));
  const judged = hasRoles ? loaded : loaded.filter(s => inUnit(s.weight, s.unit) >= heaviest * 0.75);

  const e1rm = upperMedian(judged.map(s => inUnit(s.weight, s.unit) * epleyFactor(Math.min(s.reps, REP_CAP))));

  // Working weight: what the routine asked for, unless most sets ignored it.
  const target = judged.find(s => s.targetWeight != null && s.targetWeight > 0);
  const asked = target ? inUnit(target.targetWeight!, target.unit) : undefined;
  const lifted = judged.map(s => inUnit(s.weight, s.unit));
  const overridden = asked != null && lifted.filter(w => Math.abs(w - asked) > asked * SAME_WEIGHT).length > lifted.length / 2;
  const weight = asked == null || overridden ? upperMedian(lifted) : asked;

  return {
    weight,
    reps: repsAt(e1rm, weight),
    unit,
    e1rm,
    targetReps,
    ...(overridden ? { overriddenWeight: asked } : null),
    sets: judged.length,
  };
}
