// Pinned bottom bar of a full-screen modal; holds its one primary action.
import { useInk } from '@/components/Themed';
import { screenGutter, space } from '@/lib/ui/tokens';
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function ModalFooter({ children }: { children: React.ReactNode }) {
  const ink = useInk();
  return <View style={[styles.footer, { borderTopColor: ink.hairline }]}>{children}</View>;
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: screenGutter,
    paddingVertical: space.md,
    gap: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
