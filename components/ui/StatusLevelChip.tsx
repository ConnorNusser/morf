// Account level, shown inline. Levels are plain numbers; letters belong to
// strength ranks only.
import { Text } from "@/components/Themed";
import { surface } from "@/lib/ui/status";
import { radius, space } from "@/lib/ui/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

interface Props {
  level?: number;
  /** "md" = header size. */
  size?: "sm" | "md";
}

function StatusLevelChip({ level, size = "sm" }: Props) {
  if (level == null || level < 1) return null;
  return (
    <View style={[styles.chip, size === "md" && styles.md]} accessibilityLabel={`Level ${level}`}>
      <Text variant="meta" weight="semiBold" tone="primary" style={styles.text} numberOfLines={1}>
        Level {level}
      </Text>
    </View>
  );
}

export default React.memo(StatusLevelChip);

const styles = StyleSheet.create({
  chip: { backgroundColor: surface.raised, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  md: { paddingHorizontal: space.md, paddingVertical: space.sm },
  text: { fontVariant: ["tabular-nums"] },
});
