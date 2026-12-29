import { Text, View } from '@/components/Themed';
import StatusButton from '@/components/ui/StatusButton';
import { useTheme } from '@/contexts/ThemeContext';
import { danger, radius, space } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import playHapticFeedback from '@/lib/utils/haptic';
import { BlurView } from 'expo-blur';
import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  Dimensions,
  Platform,
  Pressable,
  StyleSheet,
} from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import * as Clipboard from 'expo-clipboard';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type AlertType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface AlertConfig {
  title: string;
  message?: string;
  /** Picks the haptic; every alert looks the same. */
  type?: AlertType;
  buttons?: AlertButton[];
  copyableText?: string;
}

interface AlertContextType {
  showAlert: (config: AlertConfig) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | null>(null);

export function useAlert() {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
}

// Longer labels get a full-width row so they never truncate.
const MAX_INLINE_LABEL = 10;

function AlertContent({ config, onDismiss }: { config: AlertConfig; onDismiss: () => void }) {
  const { currentTheme } = useTheme();
  const scale = useSharedValue(0.95);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    scale.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) });
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const buttons = config.buttons ?? [{ text: 'OK' }];
  const stacked = buttons.length > 2 || (buttons.length === 2 && buttons.some(b => b.text.length > MAX_INLINE_LABEL));
  // Stacked: the action reads first and Cancel sits at the bottom.
  const ordered = stacked
    ? [...buttons.filter(b => b.style !== 'cancel'), ...buttons.filter(b => b.style === 'cancel')]
    : buttons;
  const primary = buttons.filter(b => b.style !== 'cancel').pop();

  const press = (button: AlertButton) => {
    playHapticFeedback('light', false);
    button.onPress?.();
    onDismiss();
  };

  const copy = async () => {
    if (!config.copyableText) return;
    await Clipboard.setStringAsync(config.copyableText);
    setCopied(true);
    playHapticFeedback('success', false);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Animated.View style={[styles.alertBox, { backgroundColor: currentTheme.colors.surface }, animatedStyle]}>
      <Text variant="title" weight="semiBold" tone="primary">{config.title}</Text>
      {config.message ? (
        <Text variant="body" tone="secondary" style={styles.message}>{config.message}</Text>
      ) : null}
      {config.copyableText ? (
        <StatusButton
          title={copied ? 'Copied' : 'Copy'}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant="secondary"
          size="small"
          onPress={copy}
          style={styles.copy}
        />
      ) : null}
      <View style={[styles.buttons, !stacked && styles.inline]}>
        {ordered.map(button => (
          <StatusButton
            key={button.text}
            title={button.text}
            variant={button === primary ? 'primary' : 'secondary'}
            color={button.style === 'destructive' ? danger : undefined}
            onPress={() => press(button)}
            style={!stacked && styles.inlineButton}
          />
        ))}
      </View>
    </Animated.View>
  );
}

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState<AlertConfig | null>(null);

  const showAlert = useCallback((config: AlertConfig) => {
    const hapticType = config.type === 'error' ? 'error' :
                       config.type === 'success' ? 'success' :
                       config.type === 'warning' ? 'warning' : 'light';
    playHapticFeedback(hapticType, false);

    setAlertConfig(config);
    setVisible(true);
  }, []);

  const hideAlert = useCallback(() => {
    setVisible(false);
    setTimeout(() => setAlertConfig(null), 200);
  }, []);

  // FullWindowOverlay renders above all modals on iOS
  const alertContent = visible ? (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(100)}
      style={styles.overlay}
      pointerEvents="box-none"
    >
      <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
      <Pressable style={styles.backdrop} onPress={hideAlert} />
      {alertConfig && (
        <AlertContent config={alertConfig} onDismiss={hideAlert} />
      )}
    </Animated.View>
  ) : null;

  return (
    <AlertContext.Provider value={{ showAlert, hideAlert }}>
      {children}
      {Platform.OS === 'ios' ? (
        <FullWindowOverlay>{alertContent}</FullWindowOverlay>
      ) : (
        alertContent
      )}
    </AlertContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  alertBox: {
    width: SCREEN_WIDTH - space.section * 2,
    maxWidth: 340,
    borderRadius: radius.card,
    padding: space.xl,
    gap: space.sm,
  },
  message: { lineHeight: lineHeightFor(type.body) },
  copy: { alignSelf: 'flex-start' },
  buttons: { gap: space.sm, marginTop: space.md },
  inline: { flexDirection: 'row' },
  inlineButton: { flex: 1 },
});
