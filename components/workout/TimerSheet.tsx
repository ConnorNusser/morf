// Shared shell for the full-screen timers (rest, workout clock, timed hold): one
// big clock in the middle, actions within thumb reach at the bottom.
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface TimerSheetProps {
  visible: boolean;
  title?: string;
  label: string;
  clock: string;
  /** Paused: the clock dims. */
  dimmed?: boolean;
  /** "sheet" swipes down to dismiss; "full" has no way out but its actions. */
  presentation?: 'sheet' | 'full';
  onClose: () => void;
  /** Extra content under the clock. */
  children?: React.ReactNode;
  actions: React.ReactNode;
}

export default function TimerSheet({
  visible,
  title,
  label,
  clock,
  dimmed = false,
  presentation = 'sheet',
  onClose,
  children,
  actions,
}: TimerSheetProps) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const insets = useSafeAreaInsets();
  const sheet = presentation === 'sheet';

  return (
    <Modal
      visible={visible}
      animationType={sheet ? 'slide' : 'fade'}
      presentationStyle={sheet ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: currentTheme.colors.background,
            paddingTop: sheet ? space.sm : insets.top,
            paddingBottom: insets.bottom + space.lg,
          },
        ]}
      >
        {sheet && (
          <>
            <View style={[styles.grabber, { backgroundColor: ink.ghost }]} />
            <IconButton icon="chevron-down" onPress={onClose} />
          </>
        )}
        <View style={styles.center}>
          {title ? (
            <Text variant="title" weight="semiBold" tone="primary" numberOfLines={2} style={styles.centered}>
              {title}
            </Text>
          ) : null}
          <Text variant="body" tone="muted">{label}</Text>
          <Text weight="bold" tone={dimmed ? 'faint' : 'primary'} style={styles.clock} numberOfLines={1} adjustsFontSizeToFit>
            {clock}
          </Text>
          {children}
        </View>
        <View style={styles.actions}>{actions}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: screenGutter },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: radius.pill, marginBottom: space.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  centered: { textAlign: 'center' },
  // The one size above the type scale: a timer has to read from across the rack.
  clock: { fontSize: 88, lineHeight: 96, fontVariant: ['tabular-nums'] },
  actions: { gap: space.md },
});
