// Status-window button: squared frame, Orbitron caps label. "primary" is a
// filled, glowing accent block; "secondary" is the outlined frame. Optional
// trailing arrow ("▸" glyph block) for launch actions.
import { Text } from "@/components/Themed";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { readableInkOn } from "@/lib/ui/contrast";
import { statusAccent, statusFrame, statusRadius, statusTrack } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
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
  const ink = primary ? readableInkOn(c) : c;
  const p = PAD[size];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[
        styles.button,
        { paddingVertical: p.v, paddingHorizontal: p.h, minHeight: p.min, justifyContent: arrow ? "space-between" : "center" },
        primary
          ? { backgroundColor: c, borderRadius: statusRadius, shadowColor: c, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }
          : statusFrame(c, "full"),
        disabled && styles.disabled,
        style,
      ]}
    >
      <StatusFontContext.Provider value={true}>
        <View style={styles.labelRow}>
          {icon ? <Ionicons name={icon} size={size === "small" ? 15 : 18} color={ink} /> : null}
          <Text variant={LABEL[size]} weight="bold" style={[styles.label, { color: ink }, textStyle]} numberOfLines={1}>
            {title.toUpperCase()}
          </Text>
        </View>
        {arrow ? <Ionicons name="caret-forward" size={18} color={ink} /> : null}
      </StatusFontContext.Provider>
    </TouchableOpacity>
  );
}

export default React.memo(StatusButton);

const styles = StyleSheet.create({
  button: { flexDirection: "row", alignItems: "center", gap: space.sm },
  labelRow: { flexDirection: "row", alignItems: "center", gap: space.sm, flexShrink: 1 },
  label: { letterSpacing: statusTrack / 2, textAlign: "center" },
  disabled: { opacity: 0.5 },
});
