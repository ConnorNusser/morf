import { xpLines, xpTips } from '@/lib/gamification/levelDisplay';
import { computeXpLedger, WorkoutXp } from '@/lib/gamification/xp';
import { LoggedWorkout } from '@/types';

const workout = (id: string, date: string, weight: number): LoggedWorkout =>
  ({
    id,
    createdAt: new Date(date),
    exercises: [
      {
        id: 'bench-press-barbell',
        completedSets: Array.from({ length: 4 }, () => ({ weight, reps: 5, unit: 'lbs', completed: true })),
      },
    ],
  }) as unknown as LoggedWorkout;

const sum = (w: WorkoutXp) => xpLines(w).reduce((n, l) => n + l.xp, 0);

describe('xpLines', () => {
  it('adds up to the session total, streak, goal and bonus included', () => {
    const history = [
      workout('a', '2026-12-01T12:00:00', 135),
      workout('b', '2026-12-08T12:00:00', 145),
      workout('c', '2026-12-15T12:00:00', 155),
    ];
    const ledger = computeXpLedger(history, { weeklyGoal: 1, bonuses: new Map([['c', 'xpSurge' as const]]) });
    expect(ledger.workouts[2].bonus).toBeGreaterThan(0);
    expect(ledger.workouts[2].multiplier).toBeGreaterThan(1);
    for (const w of ledger.workouts) expect(sum(w)).toBe(w.total);
  });

  it('leaves out what the session did not earn, and offers it as a tip', () => {
    const [first] = computeXpLedger([workout('a', '2026-12-01T12:00:00', 135)]).workouts;
    expect(xpLines(first).map(l => l.label)).toEqual(['Finished a workout', '4 sets']);
    const tips = xpTips(first).map(t => t.label);
    expect(tips).toContain('Beat a personal record');
    expect(tips).not.toContain('Finish a workout');
  });

  it('lists every way to earn before the first workout', () => {
    expect(xpTips(undefined)).toHaveLength(6);
  });
});
