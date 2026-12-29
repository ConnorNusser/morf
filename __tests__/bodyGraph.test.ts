import { ALL_BODY_REGIONS, BODY_REGIONS, regionsForExercise } from '@/lib/data/bodyRegions';
import { EXERCISE_REGIONS } from '@/lib/data/exerciseRegions';
import { calculateStrengthPercentile, getStrengthTier, MALE_STANDARDS } from '@/lib/data/strengthStandards';
import {
  computeBodyGraph,
  findLaggingRegion,
  muscleRanks,
  muscleRankUps,
  regionPercentile,
  RegionState,
  trainingLevel,
} from '@/lib/gamification/bodyGraph';
import { muscleHint } from '@/lib/gamification/bodyGraphDisplay';
import { EXERCISE_CATALOG } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout } from '@/types';

const NOW = new Date(2026, 5, 30, 12);
const profile = { bodyWeightLbs: 180, gender: 'male' as const, age: 30 };

function workout(id: string, daysAgo: number, exs: { id: string; weight: number; reps: number; sets?: number }[]): LoggedWorkout {
  return {
    id,
    title: id,
    description: '',
    estimatedDuration: 45,
    difficulty: 'moderate',
    createdAt: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(),
    exercises: exs.map(({ id: exId, weight, reps, sets = 3 }) => ({
      id: exId,
      sets,
      reps: String(reps),
      isCompleted: true,
      completedSets: Array.from({ length: sets }, (_, i) => ({ setNumber: i + 1, weight, reps, unit: 'lbs', completed: true })),
    })),
  } as unknown as LoggedWorkout;
}

const byRegion = (states: RegionState[]) => new Map(states.map(s => [s.region, s]));

describe('exercise → region map', () => {
  const groupOf = new Map(BODY_REGIONS.map(r => [r.id, r.group]));

  it('covers every catalog exercise with at least one primary region', () => {
    for (const ex of EXERCISE_CATALOG) {
      expect(EXERCISE_REGIONS[ex.id]?.[0].length ?? 0).toBeGreaterThan(0);
    }
  });

  it('has no entries for ids missing from the catalog', () => {
    const ids = new Set(EXERCISE_CATALOG.map(e => e.id));
    expect(Object.keys(EXERCISE_REGIONS).filter(id => !ids.has(id))).toEqual([]);
  });

  // The catalog files shrugs under shoulders; anatomically they're traps.
  const KNOWN_REGROUPED = new Set(['shrugs-barbell', 'shrugs-dumbbells']);

  it("primary regions roll up to the exercise's own muscle groups", () => {
    for (const ex of EXERCISE_CATALOG) {
      const groups = new Set([...ex.primaryMuscles, ...ex.secondaryMuscles]);
      if (groups.has('full-body') || KNOWN_REGROUPED.has(ex.id)) continue;
      for (const r of EXERCISE_REGIONS[ex.id][0]) {
        expect({ id: ex.id, region: r, ok: groups.has(groupOf.get(r)!) }).toEqual({ id: ex.id, region: r, ok: true });
      }
    }
  });

  it('never lists a region as both primary and secondary', () => {
    for (const [id, [p, s]] of Object.entries(EXERCISE_REGIONS)) {
      expect({ id, overlap: p.filter(r => s.includes(r)) }).toEqual({ id, overlap: [] });
    }
  });

  it('every rankable lift has a primary region', () => {
    for (const id of Object.keys(MALE_STANDARDS)) {
      if (EXERCISE_CATALOG.some(e => e.id === id)) expect(EXERCISE_REGIONS[id][0].length).toBeGreaterThan(0);
    }
  });

  it('falls back to muscle groups for custom exercises', () => {
    expect(regionsForExercise({ id: 'custom-x', primaryMuscles: ['arms'], secondaryMuscles: ['chest'] })).toEqual({
      primary: ['biceps', 'triceps'],
      secondary: ['chest'],
    });
  });
});

describe('computeBodyGraph', () => {
  it('returns all 16 regions, unranked and untrained with no history', () => {
    const states = computeBodyGraph([], profile, NOW);
    expect(states.map(s => s.region)).toEqual(ALL_BODY_REGIONS);
    expect(states.every(s => s.tier === null && s.training === 'none' && !s.fresh)).toBe(true);
  });

  it('ranks a region from its primary lifts and matches the lift percentile', () => {
    const states = byRegion(computeBodyGraph([workout('a', 1, [{ id: 'bench-press-barbell', weight: 185, reps: 5 }])], profile, NOW));
    const chest = states.get('chest')!;
    expect(chest.tier).not.toBeNull();
    expect(chest.lifts.map(l => l.exerciseId)).toEqual(['bench-press-barbell']);
    expect(chest.percentile).toBe(chest.lifts[0].percentile);
    // Triceps only gets secondary credit from bench: volume, no tier.
    expect(states.get('triceps')!.tier).toBeNull();
    expect(states.get('triceps')!.setsPerWeek).toBeGreaterThan(0);
  });

  it('ranks a muscle on its best lifts, so extra light work barely moves it', () => {
    const bench = { id: 'bench-press-barbell', weight: 225, reps: 5 };
    const light = [
      { id: 'chest-fly-machine', weight: 40, reps: 12, sets: 20 },
      { id: 'flyes-dumbbells', weight: 10, reps: 12, sets: 20 },
      { id: 'bench-press-machine', weight: 50, reps: 12, sets: 20 },
      { id: 'incline-bench-press-dumbbells', weight: 15, reps: 12, sets: 20 },
    ];
    const chest = (exs: typeof light) => byRegion(computeBodyGraph([workout('a', 1, exs as never)], profile, NOW)).get('chest')!;
    const all = chest([bench as never, ...light]);
    expect(all.lifts[0].exerciseId).toBe('bench-press-barbell');
    expect(all.percentile!).toBe(Math.round(regionPercentile(all.lifts.slice(0, 3))));
    const mean = all.lifts.reduce((n, l) => n + l.percentile, 0) / all.lifts.length;
    expect(all.percentile!).toBeGreaterThan(mean);
  });

  it('counts a machine estimate half as much as a free-weight lift', () => {
    expect(regionPercentile([{ percentile: 80, estimate: true }, { percentile: 40, estimate: false }])).toBe(60);
    expect(regionPercentile([{ percentile: 80, estimate: true }])).toBe(80);
  });

  it('ranks lats from pull-ups', () => {
    const lats = byRegion(computeBodyGraph([workout('a', 1, [{ id: 'pull-up-bodyweight', weight: 0, reps: 13 }])], profile, NOW)).get('lats')!;
    expect(lats.percentile).toBe(50);
    expect(lats.next).toMatchObject({ metric: 'reps', exerciseId: 'pull-up-bodyweight' });
  });

  it('credits primary 1.0 and secondary 0.5 sets over a 4-week window', () => {
    const ws = [
      workout('in', 3, [{ id: 'bench-press-barbell', weight: 135, reps: 8, sets: 8 }]),
      workout('out', 40, [{ id: 'bench-press-barbell', weight: 135, reps: 8, sets: 8 }]), // outside window
    ];
    const states = byRegion(computeBodyGraph(ws, profile, NOW));
    expect(states.get('chest')!.setsPerWeek).toBe(2);
    expect(states.get('triceps')!.setsPerWeek).toBe(1);
  });

  it('marks regions trained within 72h as fresh', () => {
    const states = byRegion(
      computeBodyGraph(
        [workout('a', 1, [{ id: 'squat-barbell', weight: 225, reps: 5 }]), workout('b', 5, [{ id: 'row-barbell', weight: 135, reps: 8 }])],
        profile,
        NOW,
      ),
    );
    expect(states.get('quads')!.fresh).toBe(true);
    expect(states.get('upper-back')!.fresh).toBe(false);
    expect(states.get('upper-back')!.lastTrained).not.toBeNull();
  });

  it('skips tiers without bodyweight but still reports volume', () => {
    const states = byRegion(computeBodyGraph([workout('a', 1, [{ id: 'bench-press-barbell', weight: 185, reps: 5 }])], { ...profile, bodyWeightLbs: 0 }, NOW));
    expect(states.get('chest')!.tier).toBeNull();
    expect(states.get('chest')!.setsPerWeek).toBeGreaterThan(0);
  });

  it('next-tier target actually reaches the next tier', () => {
    const states = byRegion(computeBodyGraph([workout('a', 1, [{ id: 'bench-press-barbell', weight: 155, reps: 5 }])], profile, NOW));
    const next = states.get('chest')!.next!;
    expect(next.exerciseId).toBe('bench-press-barbell');
    expect(next.delta).toBeGreaterThan(0);
    const pct = calculateStrengthPercentile(next.target, 180, 'male', 'bench-press-barbell', 30);
    expect(getStrengthTier(Math.round(pct))).toBe(next.tier);
  });
});

describe('trainingLevel + findLaggingRegion', () => {
  it('bands weekly sets', () => {
    expect([0, 3, 6, 11.9, 12].map(trainingLevel)).toEqual(['none', 'light', 'moderate', 'moderate', 'high']);
  });

  const region = (r: RegionState['region'], percentile: number | null) =>
    ({ region: r, percentile, tier: percentile === null ? null : getStrengthTier(percentile) }) as RegionState;

  it('flags the weakest region two or more sub-tiers below overall', () => {
    // Overall 65 = B+; hamstrings 35 = C (4 below), biceps 56 = B (1 below).
    const lag = findLaggingRegion([region('hamstrings', 35), region('biceps', 56), region('abs', null)], 65);
    expect(lag?.region).toBe('hamstrings');
  });

  it('returns null when nothing trails enough or the user is unranked', () => {
    expect(findLaggingRegion([region('biceps', 56)], 65)).toBeNull();
    expect(findLaggingRegion([region('hamstrings', 10)], 0)).toBeNull();
  });
});

describe('muscleRanks', () => {
  const graph = (lifts: { id: string; weight: number; reps: number }[]) =>
    computeBodyGraph([workout('a', 1, lifts)], profile, NOW);
  const bench = (weight: number) => ({ id: 'bench-press-barbell', weight, reps: 5 });
  const squat = { id: 'squat-barbell', weight: 185, reps: 5 };
  const rdl = (weight: number) => ({ id: 'romanian-deadlift-barbell', weight, reps: 5 });
  const find = (regions: RegionState[], label: string) => muscleRanks(regions, profile).find(m => m.label === label)!;

  it('shows five muscles, unranked without lifts', () => {
    const ranks = muscleRanks(graph([]), profile);
    expect(ranks.map(m => m.label)).toEqual(['Chest', 'Back', 'Shoulders', 'Arms', 'Legs']);
    expect(ranks.every(m => m.tier === null && m.next === null)).toBe(true);
  });

  it('reaches the promised rank when the suggested gain is made', () => {
    const before = find(graph([bench(185)]), 'Chest');
    const after = find(graph([{ id: before.next!.exerciseId, weight: Math.ceil(before.next!.target), reps: 1 }]), 'Chest');
    expect(after.tier).toBe(before.next!.tier);
  });

  it('hints at a realistic gain, or names the weak spot', () => {
    const chest = find(graph([bench(185)]), 'Chest');
    expect(muscleHint(chest, 'lbs')).toMatch(/lb more on Bench Press 1RM for /);
    const legs = find(graph([squat, rdl(275)]), 'Legs');
    expect(muscleHint({ ...legs, next: { ...legs.next!, target: 450, delta: 124 } }, 'lbs')).toBe('Weakest spot: quads');
    expect(muscleHint(find(graph([]), 'Arms'), 'lbs')).toBeNull();
  });

  it('averages the regions inside a muscle', () => {
    const regions = graph([squat, rdl(275)]);
    const ranked = regions.filter(r => ['quads', 'hamstrings', 'glutes', 'calves'].includes(r.region) && r.percentile !== null);
    const mean = ranked.reduce((sum, r) => sum + r.percentile!, 0) / ranked.length;
    expect(Math.abs(find(regions, 'Legs').percentile! - mean)).toBeLessThanOrEqual(1);
  });

  it('reports rank ups, but not first-time lifts', () => {
    expect(muscleRankUps(graph([bench(135)]), graph([bench(225)]), profile)).toEqual(['Chest']);
    expect(muscleRankUps(graph([bench(225)]), graph([bench(135)]), profile)).toEqual([]);
    expect(muscleRankUps(graph([squat]), graph([squat, rdl(405)]), profile)).not.toContain('Back');
  });
});
