// The app button. "primary" is a solid accent block; "secondary" is a neutral
// fill. Sentence case, no frame or glow.
import { Text } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { readableInkOn } from "@/lib/ui/contrast";
import { statusAccent, surface } from "@/lib/ui/status";
import { radius, space } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleProp, StyleSheet, TextStyle, TouchableOpacity, View, ViewStyle } from "react-native";

export interface StatusButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  size?: "small" | "medium" | "large";
  icon?: keyof typeof Ionicons.glyphMap;
  arrow?: boolean;
  disabled?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const PAD = { small: { v: space.sm, h: space.md, min: 36 }, medium: { v: space.md, h: space.xl, min: 48 }, large: { v: space.lg, h: space.section, min: 56 } };
const LABEL = { small: "meta", medium: "body", large: "emphasis" } as const;

function StatusButton({ title, onPress, variant = "primary", size = "medium", icon, arrow, disabled, color, style, textStyle }: StatusButtonProps) {
  const { currentTheme } = useTheme();
  const c = color ?? statusAccent(currentTheme);
  const primary = variant === "primary";
  const ink = primary ? readableInkOn(c) : color ?? currentTheme.colors.text;
  const p = PAD[size];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[
        styles.button,
        { paddingVertical: p.v, paddingHorizontal: p.h, minHeight: p.min, justifyContent: arrow ? "space-between" : "center" },
        { backgroundColor: primary ? c : surface.raised },
        disabled && styles.disabled,
        style,
      ]}
    >
        <View style={styles.labelRow}>
          {icon ? <Ionicons name={icon} size={size === "small" ? 15 : 18} color={ink} /> : null}
          <Text variant={LABEL[size]} weight="semiBold" style={[styles.label, { color: ink }, textStyle]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {arrow ? <Ionicons name="caret-forward" size={18} color={ink} /> : null}
    </TouchableOpacity>
  );
}

export default React.memo(StatusButton);

const styles = StyleSheet.create({
  button: { flexDirection: "row", alignItems: "center", gap: space.sm, borderRadius: radius.control },
  labelRow: { flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 },
  label: { textAlign: "center" },
  disabled: { opacity: 0.5 },
});
