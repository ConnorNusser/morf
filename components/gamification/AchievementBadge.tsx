import { useInk } from '@/components/Themed';
import { Rarity, RARITY_META } from '@/lib/gamification/rarity';
import { tint } from '@/lib/ui/tokens';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';

// Tinted disc badge: bespoke emblem art if present, else a monoline Ionicon; rarity is the ring colour, locked is muted, new gets a 2px ring.
interface Props {
  icon: string; // Ionicons name (fallback)
  emblem?: ImageSourcePropType; // bespoke art; takes precedence over the glyph
  rarity: Rarity;
  size?: number;
  unlocked?: boolean;
  isNew?: boolean;
}

export default function AchievementBadge({
  icon,
  emblem,
  rarity,
  size = 44,
  unlocked = true,
  isNew = false,
}: Props) {
  const ink = useInk();
  const accent = RARITY_META[rarity].accent;
  const glyphSize = Math.round(size * 0.46);

  const backgroundColor = unlocked ? tint(accent) : 'transparent';
  const borderColor = unlocked ? accent : ink.ghost;
  const glyphColor = unlocked ? accent : ink.ghost;

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          borderColor,
          borderWidth: isNew ? 2 : 1,
        },
      ]}
    >
      {emblem ? (
        <Image
          source={emblem}
          style={{ width: size * 0.72, height: size * 0.72, opacity: unlocked ? 1 : 0.35 }}
          resizeMode="contain"
        />
      ) : (
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={glyphSize} color={glyphColor} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
});
