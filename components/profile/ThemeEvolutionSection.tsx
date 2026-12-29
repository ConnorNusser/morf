// Theme picker. Each card is a small live preview of its theme: ground, light
// and emblem. Locked themes stay visible so there is something to earn.
import { SettingsGroup, SettingsRow } from '@/components/profile/SettingsList';
import { Text } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import { useTheme } from '@/contexts/ThemeContext';
import { useSound } from '@/hooks/useSound';
import { getThemeDisplayName, getThemeRequirement, isThemeUnlocked } from '@/lib/storage/userProfile';
import { ActiveTheme, BACKDROP_LIGHT, Theme, themes } from '@/lib/ui/theme';
import { inkColor, radius, screenGutter, space, withAlpha } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';

const THEME_LIST = Object.values(themes);

interface ThemeCardProps {
  theme: Theme;
  current: boolean;
  unlocked: boolean;
  lightOn: boolean;
  onPress: () => void;
}

function ThemeCard({ theme, current, unlocked, lightOn, onPress }: ThemeCardProps) {
  const { background, border, primary } = theme.colors;
  const name = getThemeDisplayName(theme.name);
  const status = current ? 'Current' : unlocked ? 'Tap to use' : getThemeRequirement(theme.name);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={current || !unlocked}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${status}`}
      accessibilityState={{ selected: current, disabled: !unlocked }}
      // The outline is the card's own theme: it separates grounds this dark, and marks the selection.
      style={[styles.card, { backgroundColor: background, borderColor: current ? primary : border }]}
    >
      {lightOn && theme.backdrop !== 'flat'
        ? BACKDROP_LIGHT[theme.backdrop].map((light, i) => (
            <LinearGradient
              key={i}
              pointerEvents="none"
              colors={[withAlpha(primary, 'ghost'), primary + '00']}
              {...light}
              style={StyleSheet.absoluteFill}
            />
          ))
        : null}
      <View style={styles.cardTop}>
        <Ionicons name={theme.emblem} size={32} color={primary} />
        {current ? <Ionicons name="checkmark-circle" size={20} color={primary} /> : null}
        {!unlocked && !current ? <Ionicons name="lock-closed" size={16} color={inkColor(theme, 'muted')} /> : null}
      </View>
      <View>
        <Text variant="body" weight="semiBold" style={{ color: inkColor(theme, 'primary') }}>{name}</Text>
        <Text variant="meta" style={{ color: inkColor(theme, 'secondary') }}>{status}</Text>
      </View>
    </TouchableOpacity>
  );
}

/** `overall` is the lifter's current percentile; falls back to the last known one while it loads. */
export default function ThemeEvolutionSection({ overall }: { overall?: number }) {
  const { currentTheme, currentThemeLevel, setThemeLevel, userPercentile, gradientEnabled, setGradientEnabled } = useTheme();
  const { play: playSelected } = useSound('selectionComplete');
  const percentile = overall ?? userPercentile;

  const select = (level: ActiveTheme) => {
    playHapticFeedback('medium', false);
    playSelected();
    setThemeLevel(level);
  };

  return (
    <View>
      <SectionLabel>Theme</SectionLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.stripContent}>
        {THEME_LIST.map(theme => (
          <ThemeCard
            key={theme.name}
            theme={theme}
            current={theme.name === currentThemeLevel}
            unlocked={isThemeUnlocked(theme.name, percentile)}
            lightOn={gradientEnabled}
            onPress={() => select(theme.name)}
          />
        ))}
      </ScrollView>
      <SettingsGroup>
        <SettingsRow
          label="Background light"
          right={
            <Switch
              value={gradientEnabled}
              onValueChange={setGradientEnabled}
              trackColor={{ false: currentTheme.colors.border, true: currentTheme.colors.primary }}
              accessibilityLabel="Background light"
            />
          }
        />
      </SettingsGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the screen edges so the next card peeks in.
  strip: { marginHorizontal: -screenGutter, marginBottom: space.md },
  stripContent: { paddingHorizontal: screenGutter, gap: space.md },
  card: {
    width: 148,
    height: 176,
    padding: space.md,
    justifyContent: 'space-between',
    borderRadius: radius.card,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
});
