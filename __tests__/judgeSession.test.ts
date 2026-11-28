import { judgeSession, repsAt } from '@/lib/workout/judgeSession';
import { calculateRoutine, getExerciseAdherenceStatus } from '@/lib/workout/progressiveOverload';
import { loadStep } from '@/lib/workout/progression';
import { LoggedWorkout, Routine } from '@/types';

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
