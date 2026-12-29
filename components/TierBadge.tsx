// The strength rank mark: a letter in its tier color. "badge" sits on a quiet
// tint; "text" is the bare letter. Orbitron is allowed here (docs/ui-conventions.md).
import { useAlert } from '@/components/CustomAlert';
import { Text } from '@/components/Themed';
import { getBaseTier, getStrengthTier, StrengthTier, TIER_THRESHOLDS } from '@/lib/data/strengthStandards';
import { STATUS_FONT } from '@/lib/ui/status';
import { tierFoil } from '@/lib/ui/tierFoil';
import { radius, space, tint } from '@/lib/ui/tokens';
import { type as typeScale } from '@/lib/ui/typography';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

type TierBadgeSize = 'tiny' | 'small' | 'medium' | 'large';

interface TierBadgeProps {
  tier?: StrengthTier;
  percentile?: number;
  size?: TierBadgeSize;
  /** badge = letter on a tint; text and outline = letter only. */
  variant?: 'badge' | 'outline' | 'text';
  /** Kept for existing callers; badges never have a border. */
  bordered?: boolean;
  /** Tap explains the tier. Set false inside tappable rows. */
  showTooltip?: boolean;
}

/** Readable tier color for a rank letter or its bar. */
const tierMarkColor = (tier: StrengthTier): string =>
  tierFoil(TIER_THRESHOLDS.find(t => t.label === tier)?.threshold ?? 0).light;

const TIER_DESCRIPTIONS: Record<string, { title: string; description: string; percentileRange: string }> = {
  'S': {
    title: 'S rank: elite',
    description: 'You are among the strongest in the world. This level typically requires years of dedicated training and exceptional genetics.',
    percentileRange: '85th to 99th+ percentile',
  },
  'A': {
    title: 'A rank: advanced',
    description: 'Excellent strength level. You\'re stronger than most regular gym-goers and have developed significant muscle and technique.',
    percentileRange: '70th to 84th percentile',
  },
  'B': {
    title: 'B rank: intermediate',
    description: 'Solid strength foundation. You\'ve moved beyond beginner gains and are making consistent progress.',
    percentileRange: '47th to 69th percentile',
  },
  'C': {
    title: 'C rank: developing',
    description: 'Building strength steadily. Keep training consistently and you\'ll see significant improvements.',
    percentileRange: '23rd to 46th percentile',
  },
  'D': {
    title: 'D rank: novice',
    description: 'Early stages of strength development. Focus on proper form and progressive overload.',
    percentileRange: '6th to 22nd percentile',
  },
  'E': {
    title: 'E rank: beginner',
    description: 'Just starting your strength journey. Everyone starts here; consistency is key.',
    percentileRange: '0 to 5th percentile',
  },
};

export default function TierBadge({
  tier,
  percentile,
  size = 'medium',
  variant = 'badge',
  showTooltip = true,
}: TierBadgeProps) {
  const { showAlert } = useAlert();

  const displayTier = tier ?? (percentile !== undefined ? getStrengthTier(percentile) : 'C');
  const color = tierMarkColor(displayTier);
  const { font, h, v } = SIZES[size];

  const letter = (
    <Text style={[styles.letter, { color, fontSize: font }]}>{displayTier.replace('-', '−')}</Text>
  );
  const mark =
    variant === 'badge' ? (
      <View style={[styles.badge, { backgroundColor: tint(color), paddingHorizontal: h, paddingVertical: v }]}>
        {letter}
      </View>
    ) : (
      letter
    );
  if (!showTooltip) return mark;

  const info = TIER_DESCRIPTIONS[getBaseTier(displayTier)];
  return (
    <TouchableOpacity
      onPress={() =>
        showAlert({
          title: info.title,
          message: `${info.description}\n\n${info.percentileRange}`,
          type: 'info',
          buttons: [{ text: 'Got it', style: 'default' }],
        })
      }
      activeOpacity={0.7}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={info.title}
    >
      {mark}
    </TouchableOpacity>
  );
}

const SIZES: Record<TierBadgeSize, { font: number; h: number; v: number }> = {
  tiny: { font: typeScale.meta, h: space.sm, v: 2 },
  small: { font: typeScale.meta, h: space.sm, v: space.xs },
  medium: { font: typeScale.emphasis, h: space.md, v: space.xs },
  large: { font: typeScale.hero, h: space.lg, v: space.sm },
};

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderRadius: radius.badge },
  letter: { fontFamily: STATUS_FONT.bold, textAlign: 'center' },
});
