import { Text } from "@/components/Themed";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent, statusTrack } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, StyleProp, TextStyle } from "react-native";

interface SectionLabelProps {
  children: React.ReactNode;
  /** Swiss section number ("01"); renders faint before the label. */
  index?: number;
  style?: StyleProp<TextStyle>;
}

function SectionLabel({ children, index, style }: SectionLabelProps) {
  const { currentTheme } = useTheme();
  // Status-window label: Orbitron caps in the theme accent.
  return (
    <StatusFontContext.Provider value={true}>
    <Text
      variant="meta"
      weight="bold"
      style={[styles.label, { color: statusAccent(currentTheme) }, style]}
    >
      {index != null ? (
        <Text variant="meta" tone="faint" weight="bold" style={styles.index}>
          {String(index).padStart(2, "0")}{"  "}
        </Text>
      ) : null}
      {children}
    </Text>
    </StatusFontContext.Provider>
  );
}

export default React.memo(SectionLabel);

const styles = StyleSheet.create({
  label: {
    letterSpacing: statusTrack,
    textTransform: "uppercase",
    marginBottom: space.sm,
  },
  index: {
    fontVariant: ["tabular-nums"],
  },
});
