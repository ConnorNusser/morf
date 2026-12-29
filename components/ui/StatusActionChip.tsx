// Quiet icon + count action (comments, likes). No fill until it's active.
import { Text, useInk } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from "react-native";

export interface StatusActionChipProps {
  icon: keyof typeof Ionicons.glyphMap;
  count?: number;
  /** Lit = accent color (e.g. you've liked it). */
  active?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Replaces the plain icon (e.g. an animated heart). */
  iconSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

function StatusActionChip({ icon, count, active, onPress, accessibilityLabel, iconSlot, style }: StatusActionChipProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const color = active ? statusAccent(currentTheme) : ink.muted;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!active }}
      style={[styles.chip, style]}
    >
      {iconSlot ?? <Ionicons name={icon} size={20} color={color} />}
      {count ? (
        <Text variant="meta" weight="medium" style={[styles.count, { color }]}>
          {count}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

export default React.memo(StatusActionChip);

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 36, minWidth: 36 },
  count: { fontVariant: ["tabular-nums"] },
});
