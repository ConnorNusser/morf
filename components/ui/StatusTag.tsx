// Status-window inline tag: "[QUEST]" in the accent, followed by body text.
import { Text } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent } from "@/lib/ui/status";
import React from "react";

interface Props {
  tag: string;
  children?: React.ReactNode;
  color?: string;
}

function StatusTag({ tag, children, color }: Props) {
  const { currentTheme } = useTheme();
  const c = color ?? statusAccent(currentTheme);
  return (
    <Text variant="meta" tone="secondary">
      <Text variant="meta" weight="bold" style={{ color: c }}>{`[${tag.toUpperCase()}] `}</Text>
      {children}
    </Text>
  );
}

export default React.memo(StatusTag);
