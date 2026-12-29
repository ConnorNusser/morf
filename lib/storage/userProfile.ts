import { ActiveTheme } from '@/lib/ui/theme';
import { tierFloorPercentile } from '@/lib/data/strengthStandards';
import {
  Gender,
  HeightUnit,
  ThemeLevel,
  UserProfile,
  WeightUnit,
  convertHeight,
  convertWeight,
  formatHeight
} from '@/types';

export {
  Gender,
  HeightUnit, ThemeLevel,
  UserProfile, WeightUnit, convertHeight,
  convertWeight,
  formatHeight
};

export interface OverallStats {
  overallPercentile: number;
  strengthLevel: string;
  improvementTrend: 'improving' | 'stable' | 'declining';
}

export const THEME_CONFIG: Record<ActiveTheme, {
  displayName: string;
  requiredPercentile: number;
  description: string;
}> = {
  dark: { displayName: 'Dark', requiredPercentile: 0, description: 'Available to everyone' },
  beginner: { displayName: 'Ember', requiredPercentile: 0, description: 'Available to everyone' },
  intermediate: { displayName: 'Grove', requiredPercentile: tierFloorPercentile('C'), description: 'Reach C strength' },
  advanced: { displayName: 'Tide', requiredPercentile: tierFloorPercentile('B'), description: 'Reach B strength' },
  elite: { displayName: 'Nocturne', requiredPercentile: tierFloorPercentile('A'), description: 'Reach A strength' },
  god: { displayName: 'Champion', requiredPercentile: tierFloorPercentile('S'), description: 'Reach S strength' },
};

export const getThemeDisplayName = (level: ActiveTheme): string => THEME_CONFIG[level].displayName;

export const getThemeRequirement = (level: ActiveTheme): string => THEME_CONFIG[level].description;

export const getThemeRequiredPercentile = (level: ActiveTheme): number => THEME_CONFIG[level].requiredPercentile;

export const isThemeUnlocked = (level: ActiveTheme, userPercentile: number): boolean =>
  userPercentile >= getThemeRequiredPercentile(level);
