// Turns ranked session wins into what the reward screen shows: plain words, one
// headline value each, and nothing another card on the screen already says.
import { BonusKind, Win, WinKind } from '@/lib/gamification/sessionWins';
import { Achievement } from '@/lib/gamification/achievements';
import { formatXp } from '@/lib/gamification/levelDisplay';
import { SessionRewards } from '@/lib/gamification/sessionRewards';
import { shortExerciseName } from './shortExerciseName';

export interface RewardItem {
  kind: WinKind;
  label: string;
  /** The headline. When `count` is set it is counted up in place of `value`. */
  value: string;
  count?: { to: number; prefix?: string; suffix?: string };
  detail?: string;
  achievement?: Achievement;
}

/** Wins big enough for the theme's particle effect. */
const CELEBRATED: ReadonlySet<WinKind> = new Set(['tierUp', 'rankUp', 'pr', 'achievement']);
export const isBigWin = (item: RewardItem | undefined): boolean => !!item && CELEBRATED.has(item.kind);

export const BONUS_COPY: Record<BonusKind, { title: string; detail: string }> = {
  xpSurge: { title: 'XP surge', detail: 'This session earned 1.5× XP' },
  luckyLift: { title: 'Lucky lift', detail: 'Your next PR earns double XP' },
  rankShard: { title: 'Level boost', detail: '75 extra XP toward your next level' },
};

export function buildRewardItems(
  wins: Win[] | null | undefined,
  rewards: SessionRewards,
  percentileMove?: { before: number; after: number } | null,
): RewardItem[] {
  const { newPRs, newAchievements, levelBefore, levelAfter, leveledUp, sessionXp, xpGained } = rewards;
  // Wins of one kind keep the order of the reward list they came from.
  let pr = 0;
  let achievement = 0;

  const toItem = ({ kind, title, detail }: Pick<Win, 'kind' | 'title' | 'detail'>): RewardItem | null => {
    switch (kind) {
      case 'tierUp':
        return { kind, label: 'Strength rank up', value: title };
      case 'rankUp':
        return { kind, label: 'Level up', value: `Level ${levelAfter.level}`, detail: `Up from level ${levelBefore.level}` };
      case 'pr': {
        const entry = newPRs[pr++];
        if (!entry) return null;
        const { lift, previous } = entry;
        const now = Math.round(lift.estimatedOneRM);
        const gain = previous == null ? 0 : now - Math.round(previous);
        return {
          kind,
          label: `New ${shortExerciseName(lift.name)} PR`,
          value: `${now} ${lift.unit}`,
          count: { to: now, suffix: ` ${lift.unit}` },
          detail: previous == null ? 'First recorded max' : gain > 0 ? `Up ${gain} ${lift.unit} estimated max` : 'Estimated max',
        };
      }
      case 'repPr':
        return { kind, label: 'Rep PR', value: title, detail };
      case 'achievement': {
        const earned = newAchievements[achievement++];
        return earned
          ? { kind, label: 'Achievement unlocked', value: earned.title, detail: earned.description, achievement: earned }
          : null;
      }
      case 'percentile': {
        if (!percentileMove) return null;
        const delta = Math.round((percentileMove.after - percentileMove.before) * 10) / 10;
        return { kind, label: 'Overall strength', value: `+${delta} ${delta === 1 ? 'point' : 'points'}` };
      }
      case 'weeklyGoal':
        return sessionXp && sessionXp.weeklyGoal > 0
          ? { kind, label: 'Weekly goal', value: 'Goal hit', detail: `+${sessionXp.weeklyGoal} XP` }
          : { kind, label: 'Weekly goal', value: title, detail };
      case 'streak':
        return { kind, label: 'Streak', value: `${parseInt(title, 10)} weeks`, detail: sessionXp && `${sessionXp.multiplier.toFixed(2)}× XP` };
      case 'sessionRecord':
        return { kind, label: 'This month', value: 'Biggest session', detail };
      case 'xp':
        return leveledUp
          ? { kind, label: 'Level up', value: `Level ${levelAfter.level}`, detail: `Up from level ${levelBefore.level}` }
          : { kind, label: 'Session earned', value: `+${formatXp(xpGained)} XP`, count: { to: xpGained, prefix: '+', suffix: ' XP' } };
    }
  };

  // Without the ranked list (reward sequence off) PRs still lead, then XP.
  const source = wins?.length
    ? wins
    : [...newPRs.map(() => ({ kind: 'pr' as const, title: '' })), { kind: 'xp' as const, title: '' }];
  return source.map(toItem).filter((item): item is RewardItem => item !== null);
}

/**
 * The rows under the headline: every PR, plus up to two of the rest. Leaves out
 * wins with their own card further down (level, strength, achievements) and the
 * weekly count, which the next-goal line covers.
 */
export function secondaryItems(items: RewardItem[], hasNextGoal: boolean): RewardItem[] {
  const rows = items.slice(1).filter(i => {
    if (i.kind === 'weeklyGoal') return !hasNextGoal;
    return i.kind === 'pr' || i.kind === 'repPr' || i.kind === 'streak' || i.kind === 'sessionRecord';
  });
  return rows.slice(0, Math.max(2, rows.filter(i => i.kind === 'pr').length));
}
