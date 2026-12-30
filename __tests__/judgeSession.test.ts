import { judgeSession, repsAt } from '@/lib/workout/judgeSession';
import { calculateRoutine, getExerciseAdherenceStatus } from '@/lib/workout/progressiveOverload';
import { loadStep } from '@/lib/workout/progression';
import { LoggedWorkout, Routine } from '@/types';

// Fixtures are dated 2026-02-01; pin the clock so time off doesn't ease targets.
beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }).setSystemTime(new Date('2026-02-03T12:00:00Z'));
});
afterAll(() => {
  jest.useRealTimers();
});

const BENCH = 'bench-press-barbell';
const SQUAT = 'squat-barbell';
const DEADLIFT = 'deadlift-barbell';

const set = (weight: number, reps: number, extra: Record<string, unknown> = {}) =>
  ({ weight, reps, unit: 'lbs' as const, completed: true, isWarmup: false, ...extra });

const routine = (reps = 8, sets = 3, ex = BENCH): Routine =>
  ({
    id: 'r1',
    name: 'Push',
    createdAt: new Date('2026-01-01'),
    exercises: [{ exerciseId: ex, exerciseName: ex, sets: Array.from({ length: sets }, () => ({ reps })) }],
  }) as unknown as Routine;

const session = (sets: ReturnType<typeof set>[], ex = BENCH, day = '2026-02-01'): LoggedWorkout =>
  ({
    id: day,
    title: '',
    description: '',
    estimatedDuration: 0,
    difficulty: '',
    createdAt: new Date(day),
    routineId: 'r1',
    exercises: [{ id: ex, sets: 0, reps: '', isCompleted: true, completedSets: sets.map((s, i) => ({ setNumber: i + 1, ...s })) }],
  }) as unknown as LoggedWorkout;

const next = (sets: ReturnType<typeof set>[], r = routine(), ex = BENCH) => {
  const c = calculateRoutine(r, {}, 'lbs', [session(sets, ex)]).exercises[0];
  return { weight: c.workingWeight, reps: c.sets[0].reps, progression: c.progression, status: getExerciseAdherenceStatus(c) };
};

describe('judgeSession', () => {
  it('reads a straight 3x8 as 8 reps at the weight', () => {
    expect(judgeSession([set(135, 8), set(135, 8), set(135, 8)])).toMatchObject({ weight: 135, reps: 8, sets: 3 });
  });

  it('judges a pyramid at its median, not its peak', () => {
    expect(judgeSession([set(135, 8), set(145, 8), set(155, 8)])).toMatchObject({ weight: 145, reps: 8 });
  });

  it('judges against the recorded target weight when there is one', () => {
    const t = { targetWeight: 135, targetReps: 8 };
    // Did 2x8 at target, then tried 145 for 6: strength ≈ 145x6 → ~8.6 reps at 135.
    expect(judgeSession([set(135, 8, t), set(135, 8, t), set(145, 6, t), set(145, 6, t)])).toMatchObject({ weight: 135, reps: 8, targetReps: 8 });
  });

  it('ignores warmups and unchecked sets; bodyweight judges reps', () => {
    expect(judgeSession([set(95, 5, { isWarmup: true }), set(135, 8), { ...set(135, 2), completed: false }, set(135, 8)])).toMatchObject({ weight: 135, reps: 8, sets: 2 });
    expect(judgeSession([set(0, 10), set(0, 9), set(0, 8)])).toMatchObject({ weight: 0, reps: 9 });
    expect(judgeSession([set(95, 5, { isWarmup: true })])).toBeNull();
  });

  it('drops unflagged warmups on legacy sessions', () => {
    const legacy = [set(95, 5), set(135, 8), set(135, 8)].map(s => ({ ...s, isWarmup: undefined }));
    expect(judgeSession(legacy)).toMatchObject({ weight: 135, reps: 8 });
  });

  it('repsAt inverts Epley', () => {
    expect(repsAt(135 * (1 + 8 / 30), 135)).toBe(8);
    expect(repsAt(100, 0)).toBe(0);
  });
});

describe('progression labels now match what happened', () => {
  it('a big miss is a deload, not "on track"', () => {
    const r = next([set(135, 5), set(135, 5), set(135, 5)]);
    expect(r.progression).toBe('decrease');
    expect(r.status).toBe('easing');
    expect(r.weight).toBeLessThan(135);
  });

  it('a big overshoot is an increase, not "on track"', () => {
    const r = next([set(135, 12), set(135, 12), set(135, 12)]);
    expect(r.progression).toBe('increase');
    expect(r.status).toBe('improving');
    expect(r.weight).toBeGreaterThan(135);
  });

  it('with recorded targets, misses and overshoots are judged too', () => {
    const t = { targetWeight: 135, targetReps: 8 };
    expect(next([set(135, 4, t), set(135, 4, t), set(135, 4, t)]).progression).toBe('decrease');
    expect(next([set(135, 14, t), set(135, 14, t), set(135, 14, t)]).progression).toBe('increase');
  });

  it('still translates when the routine itself was edited (recorded target outside the new range)', () => {
    const t = { targetWeight: 135, targetReps: 8 };
    const r = next([set(135, 8, t), set(135, 8, t), set(135, 8, t)], routine(12));
    expect(r.progression).toBe('maintain');
    expect(r.reps).toBe(12);
  });

  it('double progression: 8 → 9 → 10 → load', () => {
    expect(next([set(135, 8), set(135, 8), set(135, 8)])).toMatchObject({ weight: 135, reps: 9 });
    expect(next([set(135, 10), set(135, 10), set(135, 10)])).toMatchObject({ weight: 140, reps: 8 });
  });

  it('an exercise seeded from another day reads "not started", not "on track"', () => {
    const c = calculateRoutine(routine(), {
      [BENCH]: { exerciseId: BENCH, isMainLift: true, weight: 185, reps: 8, unit: 'lbs', updatedAt: new Date(), bestE1RMLbs: 230 } as never,
    }, 'lbs', []).exercises[0];
    expect(c.workingWeight).toBe(185);
    expect(getExerciseAdherenceStatus(c)).toBe('new');
  });
});

describe('loadStep is proportional', () => {
  it('scales with the weight, never below the plate grid', () => {
    expect(loadStep(BENCH, 135, 'lbs')).toBe(5);
    expect(loadStep(BENCH, 315, 'lbs')).toBe(10);
    expect(loadStep(SQUAT, 225, 'lbs')).toBe(10);
    expect(loadStep(DEADLIFT, 405, 'lbs')).toBe(20);
  });
});

describe('the weight actually lifted wins over the weight asked for', () => {
  const fives = routine(5, 5);
  const did = (weight: number, reps: number, targetWeight: number, targetReps = 5) =>
    next(Array.from({ length: 5 }, () => set(weight, reps, { targetWeight, targetReps })), fives);

  it('follows a heavier choice in full', () => {
    expect(did(185, 5, 95)).toMatchObject({ weight: 185, reps: 6, status: 'improving' });
    expect(did(205, 5, 200, 6)).toMatchObject({ weight: 205, reps: 6, status: 'improving' });
  });

  it('follows a lighter choice, and does not call it improving', () => {
    expect(did(100, 5, 200, 6)).toMatchObject({ weight: 100, reps: 6, status: 'easing' });
  });

  it('still eases a choice that was too heavy, measured from what was asked', () => {
    const r = did(225, 2, 200);
    expect(r.weight).toBeLessThan(225);
    expect(r.weight).toBeGreaterThan(200);
    expect(r.status).toBe('improving');
  });

  it('one odd set does not override the target', () => {
    const t = { targetWeight: 135, targetReps: 8 };
    expect(judgeSession([set(135, 8, t), set(135, 8, t), set(185, 2, t)])).toMatchObject({ weight: 135 });
  });
});

describe('time off', () => {
  const NOW = new Date('2026-02-03T12:00:00Z').getTime();
  const after = (days: number, reps = 7) => {
    const at = new Date(NOW - days * 86_400_000);
    const rec = { exerciseId: SQUAT, isMainLift: true, weight: 315, reps, unit: 'lbs', updatedAt: new Date(at.getTime() + 500), bestE1RMLbs: 390 } as never;
    const logged = { ...session(Array.from({ length: 5 }, () => set(315, reps)), SQUAT), createdAt: at };
    const own = calculateRoutine(routine(5, 5, SQUAT), { [SQUAT]: rec }, 'lbs', [logged]).exercises[0];
    const fresh = calculateRoutine(routine(5, 5, SQUAT), { [SQUAT]: rec }, 'lbs', []).exercises[0];
    return { own: `${own.workingWeight}x${own.sets[0].reps} ${getExerciseAdherenceStatus(own)}`, newProgram: fresh.workingWeight };
  };

  it('three weeks or less changes nothing', () => {
    expect(after(20)).toEqual({ own: '335x5 improving', newProgram: 315 });
  });

  it('three to eight weeks repeats last time', () => {
    expect(after(28)).toEqual({ own: '315x7 holding', newProgram: 315 });
  });

  it('longer breaks start lighter, in a new program too', () => {
    expect(after(60)).toEqual({ own: '285x5 easing', newProgram: 285 });
    expect(after(120)).toEqual({ own: '270x5 easing', newProgram: 270 });
    expect(after(400)).toEqual({ own: '235x5 easing', newProgram: 235 });
  });

  it('training the lift in another routine is not time off', () => {
    const at = new Date(NOW - 30 * 86_400_000);
    const rec = { exerciseId: SQUAT, isMainLift: true, weight: 225, reps: 10, unit: 'lbs', updatedAt: new Date(NOW - 86_400_000), bestE1RMLbs: 390 } as never;
    const logged = { ...session(Array.from({ length: 5 }, () => set(315, 7)), SQUAT), createdAt: at };
    expect(calculateRoutine(routine(5, 5, SQUAT), { [SQUAT]: rec }, 'lbs', [logged]).exercises[0].workingWeight).toBe(335);
  });

  it('bodyweight reps ease as well', () => {
    const PULLUP = 'pull-up-bodyweight';
    const at = new Date(NOW - 70 * 86_400_000);
    const logged = { ...session([set(0, 12), set(0, 12), set(0, 12)], PULLUP), createdAt: at };
    expect(calculateRoutine(routine(8, 3, PULLUP), {}, 'lbs', [logged]).exercises[0].sets[0].reps).toBe(10);
  });
});
