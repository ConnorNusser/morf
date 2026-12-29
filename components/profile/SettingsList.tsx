// The settings list on Profile: a titled card of rows split by hairlines.
// Rows navigate (onPress), expand in place (children), or hold a control (right).
import { Text, useInk } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import { useTheme } from '@/contexts/ThemeContext';
import { useExpandToggle } from '@/hooks/useExpandToggle';
import { cardPad, cardSurface } from '@/lib/ui/status';
import { danger, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Switch, TouchableOpacity, View } from 'react-native';

export function SettingsGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View>
      {title ? <SectionLabel>{title}</SectionLabel> : null}
      <View style={[cardSurface, styles.card]}>
        <View style={styles.rows}>{children}</View>
      </View>
    </View>
  );
}

interface SettingsRowProps {
  label: string;
  /** Current setting, shown muted under the label. */
  value?: string;
  onPress?: () => void;
  /** Control on the right, e.g. a segmented switch. */
  right?: React.ReactNode;
  destructive?: boolean;
  /** Shown under the row when it is expanded. */
  children?: React.ReactNode;
}

export function SettingsRow({ label, value, onPress, right, destructive, children }: SettingsRowProps) {
  const ink = useInk();
  const [expanded, toggle] = useExpandToggle();
  const expandable = children != null;
  const press = onPress ?? (expandable ? toggle : undefined);
  const chevron = expandable ? (expanded ? 'chevron-up' : 'chevron-down') : 'chevron-forward';

  return (
    <View style={[styles.row, { borderTopColor: ink.hairline }]}>
      <TouchableOpacity
        style={styles.header}
        onPress={press}
        disabled={!press}
        // Rows that only hold a control must not swallow it for VoiceOver.
        accessible={!!press}
        activeOpacity={0.7}
        accessibilityRole={press ? 'button' : undefined}
        accessibilityState={expandable ? { expanded } : undefined}
      >
        <View style={styles.text}>
          <Text variant="body" tone="primary" style={destructive ? styles.destructive : null}>{label}</Text>
          {value ? <Text variant="meta" tone="muted">{value}</Text> : null}
        </View>
        {right ?? (press && !destructive ? <Ionicons name={chevron} size={18} color={ink.muted} /> : null)}
      </TouchableOpacity>
      {expanded ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

interface SettingsSwitchProps {
  label: string;
  description?: string;
  value: boolean;
  onChange: (on: boolean) => void;
}

export function SettingsSwitch({ label, description, value, onChange }: SettingsSwitchProps) {
  const { currentTheme } = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={styles.text}>
        <Text variant="body" tone="primary">{label}</Text>
        {description ? <Text variant="meta" tone="muted">{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={on => {
          playHapticFeedback('selection', false);
          onChange(on);
        }}
        trackColor={{ false: currentTheme.colors.border, true: currentTheme.colors.primary }}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: cardPad, overflow: 'hidden' },
  // Every row draws a rule above itself; the first one is clipped by the card.
  rows: { marginTop: -StyleSheet.hairlineWidth },
  row: { borderTopWidth: StyleSheet.hairlineWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 52 },
  text: { flex: 1, gap: space.xs / 2 },
  body: { paddingTop: space.xs, paddingBottom: space.lg, gap: space.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  destructive: { color: danger },
});
