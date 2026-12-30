import { buildDeterministicProgram, provenHardBodyweight, DeterministicBuildOptions } from '@/lib/workout/deterministicRoutineBuilder';
import { ALL_EQUIPMENT } from '@/lib/workout/equipment';
import { EXERCISE_CATALOG } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout } from '@/types';

const byName = new Map(EXERCISE_CATALOG.map(e => [e.name, e]));
const GOALS = ['hypertrophy', 'strength', 'powerbuilding', 'recomp', 'athletic', 'general'] as const;

afterEach(() => jest.restoreAllMocks());

/** Every distinct program the random pick can return, across goals and day counts. */
function allPrograms(extra: Partial<DeterministicBuildOptions>) {
  const random = jest.spyOn(Math, 'random');
  return GOALS.flatMap(goal => [3, 4, 5, 6].flatMap(days => {
    const seen = new Map<string, ReturnType<typeof buildDeterministicProgram>>();
    for (let k = 0; k < 20; k++) {
      random.mockReturnValue((k + 0.5) / 20);
      const p = buildDeterministicProgram({ goal, days, equipment: ALL_EQUIPMENT, experience: 'beginner', exerciseCount: { min: 5, max: 5 }, ...extra });
      seen.set(p.programName, p);
    }
    return [...seen.values()];
  }));
}
const exercisesIn = (p: ReturnType<typeof buildDeterministicProgram>) => p.routines.flatMap(d => d.exercises.map(e => byName.get(e.name)!));
const idsIn = (p: ReturnType<typeof buildDeterministicProgram>) => exercisesIn(p).map(e => e.id);

describe('skipped areas', () => {
  it.each(['legs', 'back', 'chest', 'shoulders', 'arms', 'core'])('skipping %s leaves nothing that mainly trains it', area => {
    const skipped = area === 'legs' ? ['legs', 'glutes'] : [area];
    for (const p of allPrograms({ ignoredMuscles: [area] })) {
      expect(exercisesIn(p).filter(e => e.primaryMuscles.some(m => skipped.includes(m)))).toEqual([]);
      for (const d of p.routines) expect(d.exercises.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('pull-ups and dips for beginners', () => {
  const HARD = ['pull-up-bodyweight', 'dip-bodyweight'];

  it('are left out until proven, whatever the equipment', () => {
    for (const equipment of [ALL_EQUIPMENT, ['barbell', 'dumbbell', 'bodyweight'] as typeof ALL_EQUIPMENT]) {
      for (const p of allPrograms({ equipment })) expect(idsIn(p).filter(id => HARD.includes(id))).toEqual([]);
    }
  });

  it('come back once proven, when asked for, or above beginner', () => {
    const has = (extra: Partial<DeterministicBuildOptions>) => allPrograms(extra).some(p => idsIn(p).includes('pull-up-bodyweight'));
    expect(has({ provenExerciseIds: ['pull-up-bodyweight'] })).toBe(true);
    expect(has({ includedExerciseIds: ['pull-up-bodyweight'] })).toBe(true);
    expect(has({ experience: 'intermediate' })).toBe(true);
  });

  it('count as proven at 8 reps or with added weight', () => {
    const log = (weight: number, reps: number, completed = true) =>
      [{ exercises: [{ id: 'pull-up-bodyweight', completedSets: [{ weight, reps, completed }] }] }] as unknown as LoggedWorkout[];
    expect(provenHardBodyweight(log(0, 7))).toEqual([]);
    expect(provenHardBodyweight(log(0, 8, false))).toEqual([]);
    expect(provenHardBodyweight(log(0, 8))).toEqual(['pull-up-bodyweight']);
    expect(provenHardBodyweight(log(25, 3))).toEqual(['pull-up-bodyweight']);
  });
});
