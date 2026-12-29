// The app's on/off switch, lit in the theme's accent.
import { useTheme } from "@/contexts/ThemeContext";
import React from "react";
import { Switch } from "react-native";

interface Props {
  value: boolean;
  onValueChange: (on: boolean) => void;
  label: string;
}

export default function ThemeSwitch({ value, onValueChange, label }: Props) {
  const { border, primary } = useTheme().currentTheme.colors;
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: border, true: primary }}
      accessibilityLabel={label}
    />
  );
}
