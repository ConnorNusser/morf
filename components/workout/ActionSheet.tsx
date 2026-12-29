// Bottom sheet with a title and a list of actions (exercise menu, program menu).
import { Text, useInk } from '@/components/Themed';
import BottomSheet from '@/components/ui/BottomSheet';
import { danger, screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

export interface SheetAction {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
  /** The action presents another modal: iOS drops it unless this sheet is gone first. */
  opensModal?: boolean;
}

interface ActionSheetProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  actions: SheetAction[];
  onClose: () => void;
}

const DISMISS_MS = 400;

export default function ActionSheet({ visible, title, subtitle, actions, onClose }: ActionSheetProps) {
  const ink = useInk();

  const run = (action: SheetAction) => {
    playHapticFeedback(action.destructive ? 'medium' : 'light', false);
    onClose();
    if (action.opensModal) setTimeout(action.onPress, DISMISS_MS);
    else action.onPress();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text variant="title" tone="primary" weight="semiBold" numberOfLines={2}>{title}</Text>
          {subtitle ? <Text variant="meta" tone="muted">{subtitle}</Text> : null}
        </View>
        {actions.map(action => {
          const color = action.destructive ? danger : ink.primary;
          return (
            <TouchableOpacity
              key={action.label}
              style={[styles.row, action.disabled && styles.disabled]}
              onPress={() => run(action)}
              disabled={action.disabled}
              activeOpacity={0.6}
              accessibilityRole="button"
              accessibilityState={{ disabled: !!action.disabled }}
            >
              <Ionicons name={action.icon} size={20} color={color} />
              <Text variant="body" weight="medium" style={{ color }}>{action.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: screenGutter, paddingTop: space.sm },
  header: { paddingBottom: space.md, gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  disabled: { opacity: 0.4 },
});
