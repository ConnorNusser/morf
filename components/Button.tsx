import StatusButton from '@/components/ui/StatusButton';
import playHapticFeedback, { type HapticType } from '@/lib/utils/haptic';
import { getSound, type SoundName } from '@/lib/utils/sounds';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import React from 'react';
import { TextStyle, ViewStyle } from 'react-native';

interface ButtonProps {
  title: string;
  onPress: () => void;
  /** primary = filled glowing block; secondary = outlined status frame. */
  variant?: 'primary' | 'secondary';
  size?: 'small' | 'medium' | 'large';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  hapticType?: HapticType;
  soundName?: SoundName;
}

/** Canonical button, in the status-window style (components/ui/StatusButton). */
function Button({ title, onPress, variant = 'primary', size = 'medium', icon, disabled = false, style, textStyle, hapticType = 'none', soundName }: ButtonProps) {
  const soundFile = soundName ? getSound(soundName) : null;
  const audioPlayer = useAudioPlayer(soundFile);

  const handlePress = async () => {
    if (disabled) return;
    if (soundFile && audioPlayer) {
      try {
        audioPlayer.seekTo(0);
        audioPlayer.play();
      } catch (error) {
        console.warn('Sound playback failed:', error);
      }
    }
    await playHapticFeedback(hapticType, disabled);
    onPress();
  };

  return (
    <StatusButton
      title={title}
      onPress={handlePress}
      variant={variant}
      size={size}
      icon={icon}
      disabled={disabled}
      style={style}
      textStyle={textStyle}
    />
  );
}

export default React.memo(Button);
