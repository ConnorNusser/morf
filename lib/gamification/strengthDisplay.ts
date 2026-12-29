// Copy for the strength rank, shared by every surface that shows it.
import { plural } from '@/lib/ui/plural';
import { getTierBandProgress } from './tierTimeline';

/** "C-" with a real minus sign. */
export const prettyTier = (tier: string): string => tier.replace('-', '−');

/** "7 more percentile points to C", or null at the top tier. */
export function nextTierLine(percentile: number): string | null {
  const { nextTier, toNext } = getTierBandProgress(percentile);
  return nextTier ? `${plural(Math.ceil(toNext), 'more percentile point')} to ${prettyTier(nextTier)}` : null;
}
