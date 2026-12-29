import { useTheme } from "@/contexts/ThemeContext";
import { surface } from "@/lib/ui/status";
import { radius } from "@/lib/ui/tokens";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, TouchableOpacity, ViewStyle } from "react-native";

type IoniconsName = keyof typeof Ionicons.glyphMap;

interface IconButtonProps {
  icon: IoniconsName;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
  iconColor?: string;
  /** Spoken label; falls back to a name derived from the icon. */
  accessibilityLabel?: string;
}

const SPOKEN: Partial<Record<IoniconsName, string>> = {
  close: "Close",
  add: "Add",
  mic: "Dictate",
  pencil: "Edit",
  "trash-outline": "Delete",
  "share-outline": "Share",
  "arrow-up": "Send",
  "chevron-back": "Previous",
  "chevron-forward": "Next",
  "chevron-up": "Move up",
  "chevron-down": "Move down",
  "ellipsis-horizontal": "More actions",
  "sparkles-outline": "Generate",
};

/** Icon-only button: 40pt surface square, hitSlop keeps the tap target ≥44pt. */
function IconButton({
  icon,
  onPress,
  disabled = false,
  style,
  iconColor,
  accessibilityLabel,
}: IconButtonProps) {
  const { currentTheme } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? SPOKEN[icon] ?? icon.replace(/^logo-|-outline$/g, "").replace(/-/g, " ")}
      style={[
        styles.button,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Ionicons
        name={icon}
        size={20}
        color={iconColor ?? currentTheme.colors.text}
      />
    </TouchableOpacity>
  );
}

export default React.memo(IconButton);

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: surface.raised,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: {
    opacity: 0.5,
  },
});
