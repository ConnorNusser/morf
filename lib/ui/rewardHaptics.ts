// One haptic map for every reward moment (docs/workout-reward-spec.md §6).
import type { WinKind } from '@/lib/gamification/sessionWins';
import playHapticFeedback, { HapticType } from '@/lib/utils/haptic';

const WIN_HAPTIC: Record<WinKind, HapticType[]> = {
  tierUp: ['success', 'heavy'],
  rankUp: ['success', 'heavy'],
  pr: ['success'],
  repPr: ['success'],
  achievement: ['medium'],
  percentile: ['light'],
  weeklyGoal: ['light'],
  streak: ['light'],
  sessionRecord: ['light'],
  xp: ['selection'],
};

/** Plays the kind's signature; a second beat lands 120 ms after the first. */
export function playWinHaptic(kind: WinKind): void {
  WIN_HAPTIC[kind].forEach((h, i) => {
    if (i === 0) playHapticFeedback(h, false);
    else setTimeout(() => playHapticFeedback(h, false), 120 * i);
  });
}

export const playTickHaptic = () => playHapticFeedback('light', false);
export const playBonusHaptic = () => {
  playHapticFeedback('medium', false);
  setTimeout(() => playHapticFeedback('success', false), 140);
};
/** The XP bar emptying into a new level. */
export const playLevelWrapHaptic = () => playHapticFeedback('heavy', false);
