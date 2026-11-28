// Status-window panel (canvas A1): glowing theme-colored frame, optional title
// notched into the top border, and Orbitron type for every <Text> inside (via
// StatusFontContext, read by components/Themed). The app's card surface.
import { useTheme } from "@/contexts/ThemeContext";
import { STATUS_FONT, statusAccent, statusFrame, statusPad, statusTrack } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import React, { createContext } from "react";
import { StyleProp, StyleSheet, Text as RNText, View, ViewStyle } from "react-native";

export const StatusFontContext = createContext(false);
export { STATUS_FONT };

interface Props {
  title?: string;
  children: React.ReactNode;
  /** "soft" = dimmer frame for nested/secondary panels. */
  strength?: "full" | "soft";
  /** Accent override (e.g. tier color for strength). Defaults to theme primary. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

function StatusPanel({ title, children, strength = "full", color, style }: Props) {
  const { currentTheme } = useTheme();
  const c = color ?? statusAccent(currentTheme);
  return (
    <View style={[styles.panel, !title && styles.untitled, statusFrame(c, strength), style]}>
      {title ? (
        <View style={styles.notchRow} pointerEvents="none">
          <View style={[styles.notch, { backgroundColor: currentTheme.colors.background }]}>
            <RNText style={[styles.title, { color: c }]} numberOfLines={1}>
              {title.toUpperCase()}
            </RNText>
          </View>
        </View>
      ) : null}
      <StatusFontContext.Provider value={true}>{children}</StatusFontContext.Provider>
    </View>
  );
}

export default React.memo(StatusPanel);

const styles = StyleSheet.create({
  panel: {
    paddingHorizontal: statusPad.h,
    paddingTop: statusPad.top,
    paddingBottom: statusPad.bottom,
    marginTop: space.md,
    marginBottom: space.xs,
  },
  untitled: { paddingTop: statusPad.bottom, marginTop: space.xs },
  notchRow: { position: "absolute", top: -9, left: 0, right: 0, alignItems: "center" },
  notch: { paddingHorizontal: space.sm },
  title: { fontFamily: STATUS_FONT.bold, fontSize: 13, lineHeight: 16, letterSpacing: statusTrack },
});
