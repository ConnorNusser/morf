import { Text, useInk } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { statusAccent, statusFrame } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React, { ComponentProps } from "react";
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from "react-native";

interface NavRowProps {
  label: string;
  onPress: () => void;
  icon?: ComponentProps<typeof Ionicons>["name"];
  variant?: "plain" | "card";
  style?: StyleProp<ViewStyle>;
}

function NavRow({ label, onPress, icon, variant = "plain", style }: NavRowProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();

  return (
    <TouchableOpacity
      style={[
        styles.row,
        // Swiss: a "card" row is a ruled row (hairline above and below), not a filled box.
        variant === "card" && [styles.card, statusFrame(statusAccent(currentTheme), "soft")],
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.labelGroup}>
        {icon && (
          <Ionicons name={icon} size={18} color={currentTheme.colors.primary} />
        )}
        <StatusFontContext.Provider value={variant === "card"}>
          <Text variant="body" tone="primary" weight="medium">
            {label}
          </Text>
        </StatusFontContext.Provider>
      </View>
      <Ionicons name="caret-forward" size={16} color={statusAccent(currentTheme)} />
    </TouchableOpacity>
  );
}

export default React.memo(NavRow);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: space.md,
  },
  card: {
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
    marginVertical: space.sm,
  },
  labelGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
});
