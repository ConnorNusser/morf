import { LOADED_BODYWEIGHT_STANDARDS, REP_STANDARDS } from '@/lib/data/bodyweightStandards';
import { BORROWED_STANDARDS, FEMALE_STANDARDS, getStrengthTier, MALE_STANDARDS } from '@/lib/data/strengthStandards';
import { percentileFor, rankLift } from '@/lib/history/liftRank';
import { EXERCISE_CATALOG } from '@/lib/workout/exerciseCatalog';

const me = { bodyweightLbs: 180, gender: 'male' as const };
const PULL_UP = 'pull-up-bodyweight';

describe('rankLift', () => {
  it('ranks a weighted lift and names a target that really reaches the next tier', () => {
    const rank = rankLift('bench-press-barbell', [{ weight: 185, reps: 5 }, { weight: 135, reps: 5 }], me)!;
    expect(rank.metric).toBe('e1rm');
    expect(rank.estimate).toBe(false);
    expect(getStrengthTier(percentileFor('bench-press-barbell', 'e1rm', rank.next!.target, me))).toBe(rank.next!.tier);
  });

  it('ranks pull-ups on reps, and on total load once weight is added', () => {
    const strict = rankLift(PULL_UP, [{ weight: 0, reps: 8 }], me)!;
    const weighted = rankLift(PULL_UP, [{ weight: 0, reps: 8 }, { weight: 70, reps: 5 }], me)!;
    expect(strict).toMatchObject({ metric: 'reps', best: 8 });
    expect(weighted.metric).toBe('total');
    expect(weighted.percentile).toBeGreaterThan(strict.percentile);
  });

  it('reads a logged bodyweight as bodyweight, not as added load', () => {
    expect(rankLift(PULL_UP, [{ weight: 180, reps: 8 }], me)).toEqual(rankLift(PULL_UP, [{ weight: 0, reps: 8 }], me));
  });

  it('gives a first rep credit where beginners do none', () => {
    expect(rankLift(PULL_UP, [{ weight: 0, reps: 1 }], { ...me, gender: 'female' })!.percentile).toBeGreaterThanOrEqual(25);
  });

  it('marks machines and borrowed standards as estimates', () => {
    expect(rankLift('t-bar-row-machine', [{ weight: 180, reps: 5 }], me)).toMatchObject({ estimate: true, basedOn: null });
    expect(rankLift('low-row-machine', [{ weight: 180, reps: 5 }], me)).toMatchObject({ estimate: true, basedOn: 'seated-row-machine' });
  });

  it('never makes up a rank', () => {
    expect(rankLift('v-squat-machine', [{ weight: 300, reps: 5 }], me)).toBeNull();
    expect(rankLift('bench-press-barbell', [{ weight: 185, reps: 5 }], { ...me, bodyweightLbs: 0 })).toBeNull();
    expect(rankLift('bench-press-barbell', [], me)).toBeNull();
  });
});

describe('standards data', () => {
  const ids = new Set(EXERCISE_CATALOG.map(e => e.id));

  it('refers only to catalog lifts, and borrowed sources have data', () => {
    for (const id of [...Object.keys(REP_STANDARDS), ...Object.keys(LOADED_BODYWEIGHT_STANDARDS), ...Object.keys(BORROWED_STANDARDS)]) {
      expect({ id, known: ids.has(id) }).toEqual({ id, known: true });
    }
    for (const [id, source] of Object.entries(BORROWED_STANDARDS)) {
      expect({ id, ok: source in MALE_STANDARDS && source in FEMALE_STANDARDS && !(id in MALE_STANDARDS) }).toEqual({ id, ok: true });
    }
  });

  it('rises from point to point', () => {
    const rows = [...Object.values(MALE_STANDARDS), ...Object.values(FEMALE_STANDARDS)].map(s => [s.beginner, s.intermediate, s.advanced, s.elite, s.god]);
    const points = [...Object.values(REP_STANDARDS), ...Object.values(LOADED_BODYWEIGHT_STANDARDS)].flatMap(s => [s.male, s.female]);
    for (const row of [...rows, ...points]) expect([...row].sort((a, b) => a - b)).toEqual(row);
  });
});
