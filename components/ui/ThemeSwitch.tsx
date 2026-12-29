// The app's on/off switch. Themes whose accent is the text color (Dark) get a
// dark thumb, so it doesn't vanish into the lit track.
import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import { Switch } from "react-native";

interface Props {
  value: boolean;
  onValueChange: (on: boolean) => void;
  label: string;
}

export default function ThemeSwitch({ value, onValueChange, label }: Props) {
  const { background, border, primary, text } = useTheme().currentTheme.colors;
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: border, true: primary }}
      thumbColor={value && primary === text ? background : text}
      accessibilityLabel={label}
    />
  );
}
