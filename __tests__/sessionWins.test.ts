import { computeXpLedger } from '@/lib/gamification/xp';
import { levelForXp } from '@/lib/gamification/levelCurve';
import type { SessionRewards } from '@/lib/gamification/sessionRewards';
import {
  BONUS_PITY,
  detectRepPrs,
  nextGoalLine,
  rankSessionWins,
  rollBonuses,
  seededUnit,
} from '@/lib/gamification/sessionWins';
import { LoggedWorkout } from '@/types';

const workout = (id: string, day: string, sets: [string, number, number][]): LoggedWorkout =>
  ({
    id,
    title: id,
    description: '',
    estimatedDuration: 60,
    difficulty: '',
    createdAt: new Date(`${day}T12:00:00`),
    exercises: Object.values(
      sets.reduce<Record<string, any>>((acc, [ex, weight, reps], i) => {
        acc[ex] ??= { id: ex, sets: 0, reps: '', isCompleted: true, completedSets: [] };
        acc[ex].completedSets.push({ setNumber: i + 1, weight, reps, unit: 'lbs', completed: true });
        return acc;
      }, {}),
    ),
  }) as LoggedWorkout;

const rewards = (over: Partial<SessionRewards> = {}): SessionRewards => ({
  newAchievements: [],
  newPRs: [],
  hasRewards: false,
  xpGained: 80,
  levelBefore: levelForXp(100),
  levelAfter: levelForXp(180),
  leveledUp: false,
  regionTierUps: [],
  achievementXpGained: 0,
  ...over,
});

describe('rankSessionWins', () => {
  it('always ends with the XP floor, even for a quiet session', () => {
    const h = [workout('a', '2026-11-02', [['bench', 135, 5], ['bench', 135, 5], ['bench', 135, 5]])];
    const wins = rankSessionWins({ rewards: rewards(), history: h, unit: 'lbs', now: new Date('2026-11-02T13:00:00') });
    expect(wins[wins.length - 1].kind).toBe('xp');
    expect(wins[wins.length - 1].title).toBe('+80 XP');
  });

  it('puts a tier-up first and sorts by spec rank', () => {
    const h = [workout('a', '2026-11-02', [['bench', 135, 5]])];
    const wins = rankSessionWins({
      rewards: rewards(),
      percentileMove: { before: 22, after: 24 },
      history: h,
      unit: 'lbs',
    });
    expect(wins[0].kind).toBe('tierUp');
    expect(wins[0].title).toBe('D+ → C−');
    expect(wins.map(w => w.rank)).toEqual([...wins.map(w => w.rank)].sort((a, b) => a - b));
  });

  it('reports a percentile move without a tier change', () => {
    const h = [workout('a', '2026-11-02', [['bench', 135, 5]])];
    const wins = rankSessionWins({ rewards: rewards(), percentileMove: { before: 24, after: 24.4 }, history: h, unit: 'lbs' });
    expect(wins.find(w => w.kind === 'percentile')?.title).toBe('Up 0.4 percentile points');
  });
});

describe('detectRepPrs', () => {
  it('finds more reps at a weight lifted before', () => {
    const prior = [workout('a', '2026-11-01', [['squat', 225, 6]])];
    const now = workout('b', '2026-11-03', [['squat', 225, 8]]);
    expect(detectRepPrs(now, prior, 'lbs')).toEqual([{ exerciseId: 'squat', weight: 225, reps: 8, previous: 6 }]);
  });

  it('ignores a weight never lifted before', () => {
    const prior = [workout('a', '2026-11-01', [['squat', 225, 6]])];
    expect(detectRepPrs(workout('b', '2026-11-03', [['squat', 245, 8]]), prior, 'lbs')).toEqual([]);
  });
});

describe('rollBonuses', () => {
  const sessions = Array.from({ length: 40 }, (_, i) =>
    workout(`w${i}`, `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, [['bench', 135, 5], ['bench', 135, 5], ['bench', 135, 5]]),
  );

  it('is deterministic per workout id', () => {
    expect(seededUnit('bonus:x')).toBe(seededUnit('bonus:x'));
    expect([...rollBonuses(sessions)]).toEqual([...rollBonuses(sessions)]);
  });

  it('never goes more than the pity window without a bonus', () => {
    const rolled = rollBonuses(sessions);
    const ordered = [...sessions].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
    let dry = 0;
    for (const w of ordered) {
      dry = rolled.has(w.id) ? 0 : dry + 1;
      expect(dry).toBeLessThan(BONUS_PITY);
    }
  });

  it('pays bonuses into the XP ledger only when passed', () => {
    const plain = computeXpLedger(sessions);
    const boosted = computeXpLedger(sessions, { bonuses: rollBonuses(sessions) });
    expect(boosted.totalXp).toBeGreaterThan(plain.totalXp);
    expect(plain.workouts.every(w => w.bonus === 0)).toBe(true);
  });
});

describe('nextGoalLine', () => {
  it('prefers a one-away weekly goal, then the next tier', () => {
    expect(nextGoalLine({ percentile: 24, daysThisWeek: 3, weeklyGoal: 4 })).toBe('One more session to hit your weekly goal');
    expect(nextGoalLine({ percentile: 24 })).toBe('7 more percentile points to C');
  });
});
