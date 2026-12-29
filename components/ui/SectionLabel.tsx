import { Text } from "@/components/Themed";
import { space } from "@/lib/ui/tokens";
import React from "react";
import { StyleProp, StyleSheet, TextStyle } from "react-native";

/** Section heading: sentence case, neutral. Write the label as it should read. */
function SectionLabel({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Text variant="body" weight="semiBold" tone="primary" style={[styles.label, style]}>
      {children}
    </Text>
  );
}

export default React.memo(SectionLabel);

const styles = StyleSheet.create({ label: { marginBottom: space.sm } });
