// The app's card: a neutral filled surface with an optional heading.
// `glow` turns it into the reward frame (accent border, Orbitron type inside)
// and is only for earned moments such as PRs and workout complete.
import { Text } from "@/components/Themed";
import { useTheme } from "@/contexts/ThemeContext";
import { cardPad, cardSurface, rewardFrame, statusAccent } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import { StatusFontContext } from "@/components/ui/statusFontContext";
import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

interface Props {
  title?: string;
  children: React.ReactNode;
  glow?: boolean;
  /** Glow color. Defaults to the theme accent; ignored without `glow`. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

function StatusPanel({ title, children, glow = false, color, style }: Props) {
  const { currentTheme } = useTheme();
  const c = color ?? statusAccent(currentTheme);
  return (
    <StatusFontContext.Provider value={glow}>
      <View style={[styles.panel, glow ? rewardFrame(c) : cardSurface, style]}>
        {title ? (
          <Text variant="meta" weight="semiBold" tone={glow ? undefined : "secondary"} style={[styles.title, glow && { color: c }]} numberOfLines={1}>
            {title}
          </Text>
        ) : null}
        {children}
      </View>
    </StatusFontContext.Provider>
  );
}

export default React.memo(StatusPanel);

const styles = StyleSheet.create({
  panel: { padding: cardPad, marginVertical: space.xs },
  title: { marginBottom: space.md },
});
