// Segmented control: a neutral bar with the active segment raised. Generic over
// the key type like SegmentedTabs.
import { Text } from "@/components/Themed";
import { surface } from "@/lib/ui/status";
import { radius, space } from "@/lib/ui/tokens";
import playHapticFeedback from "@/lib/utils/haptic";
import React from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

interface Props<K extends string> {
  tabs: { key: K; label: string }[];
  active: K;
  onChange: (key: K) => void;
}

export default function StatusSegmented<K extends string>({ tabs, active, onChange }: Props<K>) {
  return (
    <View style={[styles.bar]}>
        {tabs.map((t) => {
          const on = t.key === active;
          return (
            <TouchableOpacity
              key={t.key}
              style={[styles.seg, on && styles.on]}
              onPress={() => {
                if (!on) playHapticFeedback("selection", false);
                onChange(t.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text variant="meta" weight="semiBold" numberOfLines={1} tone={on ? "primary" : "muted"}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", padding: 3, gap: 3, backgroundColor: surface.card, borderRadius: radius.control },
  seg: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: space.sm, borderRadius: radius.control - 3 },
  on: { backgroundColor: surface.raised },
});
