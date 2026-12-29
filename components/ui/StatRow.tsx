// One row of a plain table: a label, a muted value, and an optional trailing
// strength letter in its tier color. Hairline below. Tappable rows get a faint
// chevron. Stack rows directly, no card behind.
import { Text, useInk } from "@/components/Themed";
import { space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";

interface Props {
  label: string;
  value?: string;
  /** Trailing strength letter. */
  mark?: string;
  markColor?: string;
  onPress?: () => void;
  /** Set for rows that expand in place; flips the chevron. */
  expanded?: boolean;
  style?: StyleProp<ViewStyle>;
}

function StatRow({ label, value, mark, markColor, onPress, expanded, style }: Props) {
  const ink = useInk();
  const chevron = expanded == null ? "chevron-forward" : expanded ? "chevron-up" : "chevron-down";
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      accessibilityRole={onPress ? "button" : undefined}
      style={[styles.row, { borderBottomColor: ink.hairline }, style]}
    >
      <Text variant="body" tone="primary" style={styles.label} numberOfLines={1}>{label}</Text>
      {value != null ? <Text variant="body" tone="secondary" style={styles.value} numberOfLines={1}>{value}</Text> : null}
      {mark != null ? (
        <View style={styles.mark}>
          <Text variant="body" weight="bold" style={{ color: markColor ?? ink.secondary }}>{mark}</Text>
        </View>
      ) : null}
      {onPress ? <Ionicons name={chevron} size={16} color={ink.muted} /> : null}
    </TouchableOpacity>
  );
}

export default React.memo(StatRow);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 48,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label: { flex: 1 },
  value: { fontVariant: ["tabular-nums"], textAlign: "right" },
  mark: { minWidth: 32, alignItems: "flex-end" },
});
