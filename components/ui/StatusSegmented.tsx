// Status-window segmented control: one framed bar, the active segment filled in
// the accent with Orbitron caps. Generic over the key type like SegmentedTabs.
import { Text } from "@/components/Themed";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { readableInkOn } from "@/lib/ui/contrast";
import { statusAccent, statusFrame, statusRadius } from "@/lib/ui/status";
import { space } from "@/lib/ui/tokens";
import playHapticFeedback from "@/lib/utils/haptic";
import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

interface Props<K extends string> {
  tabs: { key: K; label: string }[];
  active: K;
  onChange: (key: K) => void;
}

export default function StatusSegmented<K extends string>({ tabs, active, onChange }: Props<K>) {
  const { currentTheme } = useTheme();
  const c = statusAccent(currentTheme);
  return (
    <View style={[styles.bar, statusFrame(c, "soft")]}>
      <StatusFontContext.Provider value={true}>
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.seg, on && { backgroundColor: c }]}
              onPress={() => {
                if (!on) playHapticFeedback("selection", false);
                onChange(t.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text variant="meta" weight="bold" numberOfLines={1} style={[styles.label, { color: on ? readableInkOn(c) : currentTheme.colors.text + "B3" }]}>
                {t.label.toUpperCase()}
              </Text>
            </TouchableOpacity>
          );
        })}
      </StatusFontContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", padding: 3, gap: 3 },
  seg: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: space.sm, borderRadius: statusRadius - 2 },
  label: { letterSpacing: 1 },
});
