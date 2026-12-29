import { e1rmLbs as sharedE1rmLbs } from '@/lib/data/strengthStandards';
import { ExerciseHistoryEntry } from '@/types';

// One bucket per training day, so trends and PR days count the same sessions.
export const dayKeyOf = (d: Date) => {
  const date = new Date(d);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export const e1rmLbs = (e: Pick<ExerciseHistoryEntry, 'weight' | 'reps' | 'unit'>) =>
  sharedE1rmLbs(e.weight, e.reps, e.unit);
