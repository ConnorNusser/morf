// Filter chip: neutral fill, accent text and tint when selected.
import { Text } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent, surface } from "@/lib/ui/status";
import { radius, space, tint } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, TouchableOpacity } from "react-native";

interface Props {
  label: string;
  selected?: boolean;
  onPress: () => void;
}

function StatusChip({ label, selected, onPress }: Props) {
  const { currentTheme } = useTheme();
  const c = statusAccent(currentTheme);
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, { backgroundColor: selected ? tint(c) : surface.card }]}
    >
        <Text variant="meta" weight="medium" tone="secondary" style={selected ? { color: c } : null}>
          {label}
        </Text>
    </TouchableOpacity>
  );
}

export default React.memo(StatusChip);

const styles = StyleSheet.create({
  chip: { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill },
});
