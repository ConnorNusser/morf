// Session wins (docs/workout-reward-spec.md): every logged session ends with at
// least one honest "you got better" moment. Pure: built from the reward diff
// (computeSessionRewards), the percentile move and history. The UI shows the
// top win as the hero "SYSTEM" notice and up to two more below it.
import { getStrengthTier, StrengthTier, TIER_THRESHOLDS } from '@/lib/data/strengthStandards';
import { convertWeight, LoggedWorkout, WeightUnit } from '@/types';
import { isRankUp, rankForLevel } from './ranks';
import type { SessionRewards } from './sessionRewards';
import { getTierBandProgress } from './tierTimeline';

export type WinKind =
  | 'tierUp'
  | 'rankUp'
  | 'pr'
  | 'repPr'
  | 'achievement'
  | 'percentile'
  | 'weeklyGoal'
  | 'streak'
  | 'sessionRecord'
  | 'xp';

// Spec §3 order: lower = bigger. The floor (xp) always exists.
export const WIN_RANK: Record<WinKind, number> = {
  tierUp: 1,
  rankUp: 2,
  pr: 3,
  repPr: 4,
  achievement: 5,
  percentile: 6,
  weeklyGoal: 7,
  streak: 8,
  sessionRecord: 9,
  xp: 10,
};

// Isekai "system message" labels, shown as [TAG].
export const WIN_TAG: Record<WinKind, string> = {
  tierUp: 'Class up',
  rankUp: 'Rank up',
  pr: 'New record',
  repPr: 'Skill up',
  achievement: 'Title acquired',
  percentile: 'Stat up',
  weeklyGoal: 'Quest',
  streak: 'Combo',
  sessionRecord: 'Feat',
  xp: 'EXP',
};

export interface Win {
  kind: WinKind;
  rank: number;
  tag: string;
  title: string;
  detail?: string;
}

export interface WinInput {
  rewards: SessionRewards;
  percentileMove?: { before: number; after: number } | null;
  /** History including the session just logged. */
  history: LoggedWorkout[];
  /** The session just logged (defaults to the newest in history). */
  workoutId?: string;
  weeklyGoal?: number;
  unit: WeightUnit;
  /** Display name for an exercise id (catalog/custom lookup lives in the UI layer). */
  nameFor?: (exerciseId: string) => string;
  now?: Date;
}

const pretty = (t: string) => t.replace('-', '−');
const isWorking = (s: { completed: boolean; isWarmup?: boolean }) => s.completed && s.isWarmup !== true;

function newest(history: LoggedWorkout[]): LoggedWorkout | null {
  return history.reduce<LoggedWorkout | null>(
    (b, w) => (!b || new Date(w.createdAt) > new Date(b.createdAt) ? w : b),
    null,
  );
}

function workingSets(w: LoggedWorkout): number {
  return (w.exercises ?? []).reduce((n, ex) => n + (ex.completedSets ?? []).filter(isWorking).length, 0);
}

// Best reps at the same (rounded) weight, before this session. A rep PR = more
// reps than ever at a weight you've lifted before (spec rank 4).
export function detectRepPrs(
  session: LoggedWorkout,
  prior: LoggedWorkout[],
  unit: WeightUnit,
): { exerciseId: string; weight: number; reps: number; previous: number }[] {
  const key = (id: string, lbs: number) => `${id}@${Math.round(lbs / 5) * 5}`;
  const best = new Map<string, number>();
  for (const w of prior) {
    for (const ex of w.exercises ?? []) {
      for (const s of ex.completedSets ?? []) {
        if (!isWorking(s) || s.weight <= 0 || s.reps <= 0) continue;
        const k = key(ex.id, convertWeight(s.weight, s.unit, 'lbs'));
        best.set(k, Math.max(best.get(k) ?? 0, s.reps));
      }
    }
  }
  const out: { exerciseId: string; weight: number; reps: number; previous: number }[] = [];
  for (const ex of session.exercises ?? []) {
    let top: { weight: number; reps: number; previous: number } | null = null;
    for (const s of ex.completedSets ?? []) {
      if (!isWorking(s) || s.weight <= 0 || s.reps <= 0) continue;
      const lbs = convertWeight(s.weight, s.unit, 'lbs');
      const prev = best.get(key(ex.id, lbs));
      if (prev != null && s.reps > prev && (!top || s.reps - prev > top.reps - top.previous)) {
        top = { weight: Math.round(convertWeight(lbs, 'lbs', unit)), reps: s.reps, previous: prev };
      }
    }
    if (top) out.push({ exerciseId: ex.id, ...top });
  }
  return out;
}

// Most working sets of any session this calendar month (needs ≥3 prior sessions).
export function isSessionRecord(session: LoggedWorkout, prior: LoggedWorkout[], now: Date): boolean {
  const d = new Date(session.createdAt);
  const sameMonth = prior.filter(w => {
    const x = new Date(w.createdAt);
    return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth() && x <= now;
  });
  if (sameMonth.length < 3) return false;
  const sets = workingSets(session);
  return sets > 0 && sameMonth.every(w => workingSets(w) < sets);
}

export function rankSessionWins(input: WinInput): Win[] {
  const { rewards, percentileMove, history, unit } = input;
  const nameFor = input.nameFor ?? ((id: string) => id);
  const now = input.now ?? new Date();
  const session = (input.workoutId && history.find(w => w.id === input.workoutId)) || newest(history);
  const prior = session ? history.filter(w => w.id !== session.id) : history;
  const wins: Win[] = [];
  const push = (kind: WinKind, title: string, detail?: string) =>
    wins.push({ kind, rank: WIN_RANK[kind], tag: WIN_TAG[kind], title, detail });

  // 1. Strength tier up (overall percentile crossed a band)
  if (percentileMove && percentileMove.after > 0) {
    const from = percentileMove.before > 0 ? getStrengthTier(percentileMove.before) : null;
    const to = getStrengthTier(percentileMove.after);
    const rank = (t: StrengthTier) => TIER_THRESHOLDS.findIndex(x => x.label === t);
    if (!from || rank(to) > rank(from)) {
      push('tierUp', from ? `${pretty(from)} → ${pretty(to)}` : `Ranked ${pretty(to)}`, 'Strength class advanced');
    }
  }

  // 2. Level rank up
  if (isRankUp(rewards.levelBefore.level, rewards.levelAfter.level)) {
    push('rankUp', `Rank ${rankForLevel(rewards.levelAfter.level).name}`, `Level ${rewards.levelAfter.level}`);
  }

  // 3. e1RM PRs
  for (const { lift, previous } of rewards.newPRs) {
    const now1 = Math.round(lift.estimatedOneRM);
    push(
      'pr',
      previous == null ? `${lift.name} ${now1} ${unit}` : `${lift.name} ${Math.round(previous)} → ${now1} ${unit}`,
      previous == null ? 'First recorded max' : `+${now1 - Math.round(previous)} ${unit} est. 1RM`,
    );
  }

  // 4. Rep PRs (only for lifts without an e1RM PR this session, to avoid doubling up)
  if (session) {
    const prIds = new Set(rewards.newPRs.map(p => p.lift.exerciseId));
    for (const r of detectRepPrs(session, prior, unit)) {
      if (prIds.has(r.exerciseId)) continue;
      push('repPr', `${nameFor(r.exerciseId)}: ${r.reps} reps @ ${r.weight}`, `Best was ${r.previous} reps`);
    }
  }

  // 5. Achievements
  for (const a of rewards.newAchievements) push('achievement', a.title, a.description);

  // 6. Percentile moved (no tier change)
  if (percentileMove && percentileMove.before > 0 && !wins.some(w => w.kind === 'tierUp')) {
    const delta = Math.round((percentileMove.after - percentileMove.before) * 10) / 10;
    if (delta >= 0.1) {
      const band = getTierBandProgress(percentileMove.after);
      push('percentile', `STR +${delta} percentile`, band.nextTier ? `${band.toNext} to ${pretty(band.nextTier)}` : undefined);
    }
  }

  // 7. Weekly goal (hit = the ledger paid the bonus on this session)
  const sx = rewards.sessionXp;
  const goal = input.weeklyGoal ?? 0;
  if (sx && sx.weeklyGoal > 0) {
    push('weeklyGoal', 'Weekly quest cleared', `+${sx.weeklyGoal} EXP`);
  } else if (session && goal > 0) {
    const ws = new Date(session.createdAt);
    const monday = new Date(ws);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const days = new Set(
      history
        .filter(w => new Date(w.createdAt) >= monday && new Date(w.createdAt) <= now)
        .map(w => new Date(w.createdAt).toDateString()),
    ).size;
    if (days < goal) push('weeklyGoal', `${days} of ${goal} this week`, goal - days === 1 ? 'One to go' : `${goal - days} to go`);
  }

  // 8. Streak kept (multiplier > 1 means 2+ consecutive weeks)
  if (sx && sx.multiplier > 1) {
    const weeks = Math.round((sx.multiplier - 1) / 0.05) + 1;
    push('streak', `${weeks}-week combo`, `×${sx.multiplier.toFixed(2)} EXP`);
  }

  // 9. Session record
  if (session && isSessionRecord(session, prior, now)) push('sessionRecord', 'Biggest session this month', `${workingSets(session)} working sets`);

  // 10. Floor: always present
  const lv = rewards.levelAfter;
  push('xp', `+${rewards.xpGained} EXP`, lv.xpToNext > 0 ? `${lv.xpToNext} to Lv ${lv.level + 1}` : undefined);

  return wins.sort((a, b) => a.rank - b.rank);
}

// ---- Variable bonus (spec §5) ------------------------------------------------

export type BonusKind = 'xpSurge' | 'luckyLift' | 'rankShard';
export const BONUS_CHANCE = 0.25;
export const BONUS_PITY = 4; // a bonus at least every 4 qualifying sessions
export const BONUS_LABEL: Record<BonusKind, { title: string; detail: string }> = {
  xpSurge: { title: 'EXP surge ×1.5', detail: 'This session’s EXP boosted' },
  luckyLift: { title: 'Lucky lift', detail: 'Your next PR earns double EXP' },
  rankShard: { title: 'Rank shard', detail: '+75 EXP toward your next rank' },
};

// FNV-1a → [0,1). Deterministic per workout id so replays never re-roll.
export function seededUnit(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * Bonus per workout id, rolled chronologically with a pity counter. Only
 * sessions with ≥ minSets working sets roll. Pure, so the XP ledger can apply
 * the same bonuses the completion screen announces.
 */
export function rollBonuses(history: LoggedWorkout[], minSets = 3): Map<string, BonusKind> {
  const out = new Map<string, BonusKind>();
  const chronological = [...history].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  let dry = 0;
  for (const w of chronological) {
    if (workingSets(w) < minSets) continue;
    const r = seededUnit(`bonus:${w.id}`);
    dry++;
    if (r < BONUS_CHANCE || dry >= BONUS_PITY) {
      const pick = seededUnit(`kind:${w.id}`);
      out.set(w.id, pick < 0.5 ? 'xpSurge' : pick < 0.8 ? 'rankShard' : 'luckyLift');
      dry = 0;
    }
  }
  return out;
}

// ---- Next goal (spec §4.5) ---------------------------------------------------

export function nextGoalLine(opts: { percentile: number; daysThisWeek?: number; weeklyGoal?: number }): string | null {
  const { percentile, daysThisWeek, weeklyGoal } = opts;
  if (weeklyGoal && daysThisWeek != null && daysThisWeek < weeklyGoal && weeklyGoal - daysThisWeek === 1) {
    return 'One session to clear your weekly quest';
  }
  if (percentile > 0) {
    const band = getTierBandProgress(percentile);
    if (band.nextTier) return `${band.toNext} percentile to class ${pretty(band.nextTier)}`;
  }
  if (weeklyGoal && daysThisWeek != null && daysThisWeek < weeklyGoal) {
    return `${weeklyGoal - daysThisWeek} sessions to clear your weekly quest`;
  }
  return null;
}
