import {
  mergeParsed,
  appendToLastExercise,
  draftFromParsed,
  draftToLogText,
  updateSet,
  addSet,
  removeSet,
  removeExercise,
  moveExercise,
  moveExerciseToEdge,
  addNamedExercise,
  addWarmupSet,
  buildDraft,
  draftToParsedWorkout,
  toggleSetDone,
  totalVolume,
  WorkoutDraft,
} from '../lib/workout/workoutDraft';
import { ParsedExercise } from '../lib/workout/workoutTextParser';

const ex = (name: string, sets: [number, number][], matchedExerciseId?: string): ParsedExercise => ({
  name,
  matchedExerciseId,
  isCustom: !matchedExerciseId,
  sets: sets.map(([weight, reps]) => ({ weight, reps, unit: 'lbs' as const })),
});

describe('mergeParsed', () => {
  it('adds new exercises with stable unique keys', () => {
    const d = mergeParsed([], [ex('Bench', [[135, 8]]), ex('Squat', [[225, 5]])]);
    expect(d).toHaveLength(2);
    expect(d[0].key).not.toBe(d[1].key);
  });

  it('appends sets to an existing exercise (same id)', () => {
    let d: WorkoutDraft = mergeParsed([], [ex('Bench', [[135, 8]], 'bench-press-barbell')]);
    d = mergeParsed(d, [ex('Bench Press', [[155, 6]], 'bench-press-barbell')]);
    expect(d).toHaveLength(1);
    expect(d[0].sets).toHaveLength(2);
  });

  it('does not mutate the input draft', () => {
    const d1 = mergeParsed([], [ex('Bench', [[135, 8]])]);
    const d2 = mergeParsed(d1, [ex('Bench', [[155, 6]])]);
    expect(d1[0].sets).toHaveLength(1);
    expect(d2[0].sets).toHaveLength(2);
  });
});

describe('exercise identity and keys', () => {
  // A fresh copy of the module is a fresh JS run: its key counter restarts at 0,
  // exactly like the app relaunching mid-session and restoring a persisted draft.
  const loadFreshRun = () => {
    let mod!: typeof import('../lib/workout/workoutDraft');
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a sync require to get a fresh module instance
      mod = require('../lib/workout/workoutDraft');
    });
    return mod;
  };

  it('keys minted after a relaunch never collide with restored ones', () => {
    const previousRun = loadFreshRun();
    const persisted: WorkoutDraft = previousRun.mergeParsed(
      [],
      [ex('Bench', [[135, 8]]), ex('Squat', [[225, 5]])],
    );

    const currentRun = loadFreshRun(); // relaunch: counter back at 0
    const next: WorkoutDraft = currentRun.mergeParsed(persisted, [ex('Lat Pulldown', [[100, 10]])]);

    expect(new Set(next.map(e => e.key)).size).toBe(3);
    // A keyed edit touches exactly one exercise — colliding keys made
    // updateSet/removeExercise hit two different exercises at once.
    const edited: WorkoutDraft = currentRun.updateSet(next, next[2].key, 0, { weight: 999 });
    expect(edited.filter(e => e.sets[0]?.weight === 999)).toHaveLength(1);
    expect(currentRun.removeExercise(next, next[2].key)).toHaveLength(2);
  });

  it('a typed line with no id merges into a routine row keyed by a custom id', () => {
    // Routine import carries the custom exercise's id; the local parser can't
    // resolve custom names, so the composer line for the same exercise is id-less.
    let d = addNamedExercise([], { name: 'Landmine Twist', exerciseId: 'custom_123', recognized: false });
    d = mergeParsed(d, [ex('landmine twist', [[45, 12]])], { done: true });
    expect(d).toHaveLength(1);
    expect(d[0].exerciseId).toBe('custom_123');
    expect(d[0].sets).toHaveLength(1);
  });

  it('a recognized parse upgrades a name-keyed row with its id', () => {
    let d = mergeParsed([], [ex('Bench Press (Barbell)', [[135, 8]])]);
    d = mergeParsed(d, [ex('Bench Press (Barbell)', [[155, 6]], 'bench-press-barbell')]);
    expect(d).toHaveLength(1);
    expect(d[0].exerciseId).toBe('bench-press-barbell');
    expect(d[0].recognized).toBe(true);
    expect(d[0].sets).toHaveLength(2);
  });

  it('two different resolved ids stay two exercises', () => {
    let d = mergeParsed([], [ex('Bench Press', [[135, 8]], 'bench-press-barbell')]);
    d = mergeParsed(d, [ex('Bench Press', [[90, 10]], 'bench-press-dumbbells')]);
    expect(d).toHaveLength(2);
  });

  it('addNamedExercise no-ops against an id-less row with the same name', () => {
    const d = mergeParsed([], [ex('Bench Press (Barbell)', [[135, 8]])]);
    expect(addNamedExercise(d, { name: 'bench press (barbell)', exerciseId: 'bench-press-barbell', recognized: true })).toBe(d);
  });
});

describe('draftToLogText', () => {
  it('round-trips weighted and bodyweight sets', () => {
    const d = draftFromParsed({ exercises: [ex('Bench', [[135, 8], [155, 6]]), ex('Pull-up', [[0, 10]])], confidence: 1, rawText: '' });
    const text = draftToLogText(d);
    expect(text).toContain('Bench 135x8, 155x6');
    expect(text).toContain('Pull-up x10');
  });

  it('encodes kg so the unit survives serialization', () => {
    const d: WorkoutDraft = [{ key: 'k', name: 'Squat', recognized: false, sets: [{ weight: 100, reps: 5, unit: 'kg' }] }];
    expect(draftToLogText(d)).toBe('Squat 100kgx5');
  });
});

describe('edit helpers', () => {
  const base = (): WorkoutDraft => draftFromParsed({ exercises: [ex('Bench', [[135, 8], [135, 8]])], confidence: 1, rawText: '' });

  it('updateSet patches a single set immutably', () => {
    const d = base();
    const next = updateSet(d, d[0].key, 1, { reps: 6, weight: 145 });
    expect(next[0].sets[1]).toMatchObject({ weight: 145, reps: 6 });
    expect(d[0].sets[1]).toMatchObject({ weight: 135, reps: 8 }); // original untouched
  });

  it('toggleSetDone flips the done flag on one set', () => {
    const d = base();
    const next = toggleSetDone(d, d[0].key, 0);
    expect(next[0].sets[0].done).toBe(true);
    expect(next[0].sets[1].done).toBeFalsy();
    expect(toggleSetDone(next, d[0].key, 0)[0].sets[0].done).toBe(false);
  });

  it('addSet duplicates the last set', () => {
    const d = base();
    const next = addSet(d, d[0].key);
    expect(next[0].sets).toHaveLength(3);
    expect(next[0].sets[2]).toMatchObject({ weight: 135, reps: 8 });
  });

  it('removeSet drops the exercise when its last set goes', () => {
    let d: WorkoutDraft = draftFromParsed({ exercises: [ex('Bench', [[135, 8]])], confidence: 1, rawText: '' });
    d = removeSet(d, d[0].key, 0);
    expect(d).toHaveLength(0);
  });

  it('removeExercise drops the whole card', () => {
    const d = base();
    expect(removeExercise(d, d[0].key)).toHaveLength(0);
  });
});

describe('reordering', () => {
  const four = (): WorkoutDraft =>
    draftFromParsed({
      exercises: [ex('A', [[100, 5]]), ex('B', [[100, 5]]), ex('C', [[100, 5]]), ex('D', [[100, 5]])],
      confidence: 1,
      rawText: '',
    });
  const names = (d: WorkoutDraft) => d.map(e => e.name);

  it('moveExercise shifts one position and clamps at the edges', () => {
    const d = four();
    expect(names(moveExercise(d, d[2].key, -1))).toEqual(['A', 'C', 'B', 'D']);
    expect(names(moveExercise(d, d[0].key, -1))).toEqual(['A', 'B', 'C', 'D']);
    expect(names(moveExercise(d, d[3].key, 1))).toEqual(['A', 'B', 'C', 'D']);
  });

  it('moveExerciseToEdge sends an exercise to the top or bottom', () => {
    const d = four();
    expect(names(moveExerciseToEdge(d, d[2].key, 'top'))).toEqual(['C', 'A', 'B', 'D']);
    expect(names(moveExerciseToEdge(d, d[1].key, 'bottom'))).toEqual(['A', 'C', 'D', 'B']);
  });

  it('moveExerciseToEdge is a no-op when already there or key is unknown', () => {
    const d = four();
    expect(moveExerciseToEdge(d, d[0].key, 'top')).toBe(d);
    expect(moveExerciseToEdge(d, d[3].key, 'bottom')).toBe(d);
    expect(moveExerciseToEdge(d, 'nope', 'top')).toBe(d);
    expect(names(d)).toEqual(['A', 'B', 'C', 'D']); // untouched
  });
});

describe('smart prefill', () => {
  const prev = [{ weight: 135, reps: 8, unit: 'lbs' as const }, { weight: 155, reps: 6, unit: 'lbs' as const }];

  it('addNamedExercise pre-fills sets from the reference values', () => {
    const d = addNamedExercise([], { name: 'Bench Press', exerciseId: 'bench-press-barbell', recognized: true, previous: prev });
    expect(d[0].sets).toEqual(prev.map(s => ({ ...s, done: false })));
  });

  it('addNamedExercise with no reference starts with no sets', () => {
    const d = addNamedExercise([], { name: 'Cable Fly', exerciseId: 'cable-fly', recognized: true });
    expect(d[0].sets).toHaveLength(0);
  });

  it('buildDraft(asTarget) pre-fills working sets from the prescription un-done', () => {
    const parsed = { exercises: [ex('Bench', [[185, 5], [185, 5]], 'bench-press-barbell')], confidence: 1, rawText: '' };
    const d = buildDraft(parsed, { asTarget: true });
    expect(d[0].sets).toHaveLength(2);
    expect(d[0].sets.every(s => s.done === false)).toBe(true);
  });
});

describe('draftToParsedWorkout', () => {
  it('drops sets left explicitly un-done, keeping only performed ones', () => {
    // Routine/target sets start done:false; only the ones checked off should log.
    let d = buildDraft({ exercises: [ex('Bench', [[135, 8], [135, 8]])], confidence: 1, rawText: '' }, { asTarget: true });
    d = toggleSetDone(d, d[0].key, 0); // check off only the first set
    const parsed = draftToParsedWorkout(d);
    expect(parsed.exercises[0].sets).toHaveLength(1);
    expect(parsed.exercises[0].sets[0].completed).toBe(true);
  });

  it('keeps composer/voice sets (checked off with done:true)', () => {
    // The composer/voice path merges sets already checked off (done:true); they log.
    const d = mergeParsed([], [ex('Bench', [[135, 8], [135, 8]])], { done: true });
    const parsed = draftToParsedWorkout(d);
    expect(parsed.exercises[0].sets).toHaveLength(2);
    expect(parsed.exercises[0].sets.every(s => s.completed)).toBe(true);
  });

  it('drops sets that were never checked off (done undefined)', () => {
    // Prefill/restore sets arrive un-checked (done undefined) and must NOT log as
    // completed — they render un-done, so saving them would be the "phantom set" bug.
    const d = draftFromParsed({ exercises: [ex('Bench', [[135, 8], [135, 8]])], confidence: 1, rawText: '' });
    expect(draftToParsedWorkout(d).exercises).toHaveLength(0);
  });

  it('drops an exercise with no performed sets entirely', () => {
    const d = buildDraft({ exercises: [ex('Bench', [[135, 8]])], confidence: 1, rawText: '' }, { asTarget: true });
    // never checked off → nothing performed
    expect(draftToParsedWorkout(d).exercises).toHaveLength(0);
  });
});

describe('set roles', () => {
  it('addWarmupSet prepends a flagged row at ~60% of the top work set', () => {
    let d = draftFromParsed({ exercises: [ex('Bench', [[225, 5], [225, 5]], 'bench-press-barbell')], confidence: 1, rawText: '' });
    d = addWarmupSet(d, d[0].key);
    expect(d[0].sets[0]).toMatchObject({ isWarmup: true, weight: 135, reps: 5, done: false });
    expect(d[0].sets).toHaveLength(3);
  });

  it('addSet appends a WORK set even when the last row is a warmup', () => {
    let d = draftFromParsed({ exercises: [ex('Bench', [[135, 5]])], confidence: 1, rawText: '' });
    d = addWarmupSet(d, d[0].key);
    d = removeSet(d, d[0].key, 1); // only the warmup row remains
    d = addSet(d, d[0].key);
    expect(d[0].sets[1].isWarmup).toBeUndefined();
  });

  it('draftToParsedWorkout stamps the role on every saved set', () => {
    let d = draftFromParsed({ exercises: [ex('Bench', [[225, 5]], 'bench-press-barbell')], confidence: 1, rawText: '' });
    d = addWarmupSet(d, d[0].key);
    d = toggleSetDone(d, d[0].key, 0);
    d = toggleSetDone(d, d[0].key, 1);
    const saved = draftToParsedWorkout(d).exercises[0].sets;
    expect(saved.map(s => s.isWarmup)).toEqual([true, false]); // false, not undefined
  });
});

describe('totalVolume', () => {
  it('sums weight × reps across the draft', () => {
    const d = draftFromParsed({ exercises: [ex('Bench', [[100, 10], [100, 5]])], confidence: 1, rawText: '' });
    expect(totalVolume(d)).toBe(1500);
  });
});

describe('appendToLastExercise', () => {
  it('adds follow-up sets to the last exercise only, checked off', () => {
    const d = draftFromParsed({ exercises: [ex('Squat', [[225, 5]]), ex('Bench', [[135, 8]])], confidence: 1, rawText: '' });
    const next = appendToLastExercise(d, [{ weight: 155, reps: 6, unit: 'lbs' }], { done: true });
    expect(next[0].sets).toHaveLength(1);
    expect(next[1].sets.map(s => [s.weight, s.reps, s.done])).toEqual([[135, 8, undefined], [155, 6, true]]);
    expect(next[1].key).toBe(d[1].key);
  });
  it('is a no-op on an empty draft', () => {
    expect(appendToLastExercise([], [{ weight: 1, reps: 1, unit: 'lbs' }])).toEqual([]);
  });
});
