// Status-window filter chip: small framed tag, Orbitron caps; selected = lit
// accent frame with a faint fill.
import { Text } from "@/components/Themed";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent, statusFrame } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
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
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, statusFrame(c, selected ? "full" : "soft"), !selected && styles.quiet]}
    >
      <StatusFontContext.Provider value={true}>
        <Text variant="meta" weight="bold" style={[styles.label, { color: selected ? c : currentTheme.colors.text + "A6" }]}>
          {label.toUpperCase()}
        </Text>
      </StatusFontContext.Provider>
    </TouchableOpacity>
  );
}

export default React.memo(StatusChip);

const styles = StyleSheet.create({
  chip: { paddingHorizontal: space.md, paddingVertical: space.xs + 2 },
  quiet: { shadowOpacity: 0, backgroundColor: "transparent" },
  label: { letterSpacing: 1 },
});
