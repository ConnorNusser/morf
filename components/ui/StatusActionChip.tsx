// Status-window action chip: a small framed icon + Orbitron count (comments,
// shares, …). StatusLikeButton builds on it with the "+1" burst animation.
import { Text } from "@/components/Themed";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent, statusFrame } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from "react-native";

export interface StatusActionChipProps {
  icon: keyof typeof Ionicons.glyphMap;
  count?: number;
  /** Lit = full accent frame + glow (e.g. you've liked it). */
  active?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Rendered inside the chip (animated icon/overlays). Replaces the plain icon. */
  iconSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

function StatusActionChip({ icon, count, active, onPress, accessibilityLabel, iconSlot, style }: StatusActionChipProps) {
  const { currentTheme } = useTheme();
  const c = statusAccent(currentTheme);
  const fg = active ? c : currentTheme.colors.text + "B3";
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.chip, statusFrame(c, active ? "full" : "soft"), !active && styles.quiet, style]}
    >
      {iconSlot ?? <Ionicons name={icon} size={18} color={fg} />}
      {count != null && count > 0 ? (
        <StatusFontContext.Provider value={true}>
          <Text variant="meta" weight="bold" style={[styles.count, { color: fg }]}>
            {count}
          </Text>
        </StatusFontContext.Provider>
      ) : null}
    </TouchableOpacity>
  );
}

export default React.memo(StatusActionChip);

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs + 2,
    paddingHorizontal: space.md,
    paddingVertical: space.xs + 2,
    minHeight: 34,
  },
  quiet: { shadowOpacity: 0 },
  count: { fontVariant: ["tabular-nums"] },
});
