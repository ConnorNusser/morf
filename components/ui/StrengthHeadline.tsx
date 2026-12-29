// Overall strength from just a percentile: the OverallStatsCard used on
// Profile and Career.
import OverallStatsCard from '@/components/OverallStatsCard';
import { getStrengthTier } from '@/lib/data/strengthStandards';
import React from 'react';

interface Props {
  percentile: number; // 0 = unranked
  /** Ignored; kept for callers of earlier designs. */
  letterSize?: number;
}

export default function StrengthHeadline({ percentile }: Props) {
  return (
    <OverallStatsCard
      stats={{
        overallPercentile: percentile,
        strengthLevel: getStrengthTier(percentile),
        improvementTrend: 'improving',
      }}
    />
  );
}
