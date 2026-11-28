// Status-window stat line: "LABEL ........ VALUE" over a dashed accent rule.
import { Text } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

interface Props {
  label: string;
  value: React.ReactNode;
  /** Accent the value (e.g. tier color). */
  color?: string;
  last?: boolean;
}

function StatusRow({ label, value, color, last }: Props) {
  const { currentTheme } = useTheme();
  const c = statusAccent(currentTheme);
  return (
    <View style={[styles.row, !last && { borderBottomColor: c + "40", borderBottomWidth: 1, borderStyle: "dashed" }]}>
      <Text variant="meta" tone="secondary" style={styles.caps} numberOfLines={1}>{label.toUpperCase()}</Text>
      <Text variant="meta" weight="bold" tone={color ? undefined : "primary"} style={[styles.value, color ? { color } : null]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default React.memo(StatusRow);

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingVertical: space.sm - 1, gap: space.md },
  caps: { letterSpacing: 1, flexShrink: 1 },
  value: { fontVariant: ["tabular-nums"] },
});
