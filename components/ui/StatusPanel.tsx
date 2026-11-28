// "Status window" panel (canvas A1): a glowing theme-colored frame with its
// title notched into the top border, and Orbitron type for every <Text> inside
// (via StatusFontContext, read by components/Themed). Used for Home's sections
// below the strength card: this week, weekly league, leaderboards, last 14 days.
import { useTheme } from "@/contexts/ThemeContext";
import { space, track } from "@/lib/ui/tokens";
import React, { createContext } from "react";
import { StyleProp, StyleSheet, Text as RNText, View, ViewStyle } from "react-native";

export const StatusFontContext = createContext(false);

export const STATUS_FONT = { regular: "Orbitron_500Medium", bold: "Orbitron_700Bold", black: "Orbitron_900Black" } as const;

interface Props {
  title: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

function StatusPanel({ title, children, style }: Props) {
  const { currentTheme } = useTheme();
  const c = currentTheme.colors.primary.slice(0, 7);
  return (
    <View
      style={[
        styles.panel,
        { borderColor: c, backgroundColor: c + "12", shadowColor: c },
        style,
      ]}
    >
      <View style={styles.notchRow} pointerEvents="none">
        <View style={[styles.notch, { backgroundColor: currentTheme.colors.background }]}>
          <RNText style={[styles.title, { color: c }]} numberOfLines={1}>
            {title.toUpperCase()}
          </RNText>
        </View>
      </View>
      <StatusFontContext.Provider value={true}>{children}</StatusFontContext.Provider>
    </View>
  );
}

export default React.memo(StatusPanel);

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1.5,
    borderRadius: 6,
    paddingHorizontal: space.lg,
    paddingTop: space.xl,
    paddingBottom: space.lg,
    marginTop: space.lg,
    marginBottom: space.sm,
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
  },
  notchRow: { position: "absolute", top: -9, left: 0, right: 0, alignItems: "center" },
  notch: { paddingHorizontal: space.sm },
  title: {
    fontFamily: STATUS_FONT.bold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: track.caps * 2,
  },
});
