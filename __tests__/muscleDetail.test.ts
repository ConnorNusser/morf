import { computeBodyGraph, muscleRanks } from '@/lib/gamification/bodyGraph';
import { formatTargetSet, muscleGoal, muscleHistory, targetSets, trainMuscleRequest } from '@/lib/gamification/muscleDetail';
import { LoggedWorkout, WeightUnit } from '@/types';

const NOW = new Date(2026, 5, 30, 12);
const DAY = 864e5;
const profile = { bodyWeightLbs: 180, gender: 'male' as const, age: 30 };
type Lift = { id: string; weight: number; reps: number; unit?: WeightUnit };
const workout = (daysAgo: number, lifts: Lift[]) =>
  ({
    id: `w${daysAgo}`,
    createdAt: new Date(NOW.getTime() - daysAgo * DAY),
    exercises: lifts.map(({ id, weight, reps, unit = 'lbs' }) => ({
      id,
      completedSets: [{ setNumber: 1, weight, reps, unit, completed: true }],
    })),
  }) as unknown as LoggedWorkout;
const rank = (lifts: Lift[], label: string) =>
  muscleRanks(computeBodyGraph([workout(1, lifts)], profile, NOW), profile).find(m => m.label === label)!;
const bench = (weight: number, reps: number, unit?: WeightUnit) => ({ id: 'bench-press-barbell', weight, reps, unit });

describe('targetSets', () => {
  it.each(['lbs', 'kg'] as const)('every option really reaches the rank (%s)', unit => {
    const goal = muscleGoal(rank([bench(185, 5)], 'Chest'))!;
    const sets = targetSets(goal.next, profile, unit);
    expect(sets.map(s => s.reps)).toEqual([8, 5, 3]);
    for (const s of sets) {
      expect(s.weight! % (unit === 'kg' ? 2.5 : 5)).toBe(0);
      expect(rank([bench(s.weight!, s.reps, unit)], 'Chest').tier).toBe(goal.next.tier);
    }
  });

  it('asks for reps, or for weight on top of bodyweight', () => {
    const next = { tier: 'B', exerciseId: 'pull-up-bodyweight', delta: 2 } as const;
    expect(targetSets({ ...next, metric: 'reps', target: 11 }, profile, 'lbs').map(s => formatTargetSet(s, 'lbs'))).toEqual(['11 reps']);
    const five = targetSets({ ...next, metric: 'total', target: 240 }, profile, 'lbs').find(s => s.reps === 5)!;
    expect(five.added).toBe(true);
    expect(formatTargetSet(five, 'lbs')).toMatch(/^\+\d+ lb × 5$/);
  });
});

describe('muscleGoal', () => {
  it('falls back to the weakest part when the whole muscle is out of reach', () => {
    const legs = rank([{ id: 'squat-barbell', weight: 185, reps: 5 }, { id: 'romanian-deadlift-barbell', weight: 275, reps: 5 }], 'Legs');
    const far = { ...legs, next: { ...legs.next!, target: 500, delta: 200 } };
    expect(muscleGoal(far)?.label).toBe('Quads');
  });
  it('is null when unranked', () => {
    expect(muscleGoal(rank([], 'Chest'))).toBeNull();
  });
});

describe('muscleHistory', () => {
  it('starts at the first ranked session and follows progress', () => {
    const points = muscleHistory([workout(60, [bench(135, 5)]), workout(5, [bench(205, 5)])], profile, 'Chest', NOW);
    expect(points.length).toBe(9); // 60 days, one point a week
    const last = points[points.length - 1];
    expect(last.percentile).toBeGreaterThan(points[0].percentile);
    expect(points.filter(p => p.rankUp)).toEqual([last]);
    expect(last.rankUp?.lift).toBe('Bench Press (Barbell)');
    // Dated to the session itself, not the end of its week.
    expect(new Date(last.rankUp!.date).getTime()).toBe(NOW.getTime() - 5 * DAY);
  });
  it('ignores lifts for other muscles', () => {
    expect(muscleHistory([workout(60, [bench(135, 5)])], profile, 'Legs', NOW)).toEqual([]);
  });
});

it('builds the workout around the goal', () => {
  const chest = rank([bench(185, 5)], 'Chest');
  const goal = muscleGoal(chest);
  const request = trainMuscleRequest(chest, goal, targetSets(goal!.next, profile, 'lbs'), 'lbs');
  expect(request).toMatch(/^A chest workout that starts with Bench Press \(Barbell\), with a top set of \d+ lb × 5$/);
  expect(trainMuscleRequest(rank([], 'Chest'), null, [], 'lbs')).toBe('A chest workout');
});
