// Like button: a heart that pops once when tapped.
import { useInk } from "@/components/Themed";
import StatusActionChip from "@/components/ui/StatusActionChip";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent } from "@/lib/ui/status";
import playHapticFeedback from "@/lib/utils/haptic";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback } from "react";
import { StyleProp, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

interface Props {
  liked: boolean;
  count: number;
  onToggle: () => void;
  style?: StyleProp<ViewStyle>;
}

function StatusLikeButton({ liked, count, onToggle, style }: Props) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const reduced = useReducedMotion();
  const heart = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));

  const handlePress = useCallback(() => {
    playHapticFeedback("light", false);
    if (!reduced) {
      heart.value = withSequence(
        withTiming(liked ? 0.85 : 1.25, { duration: 110 }),
        withSpring(1, { damping: 12, stiffness: 260 }),
      );
    }
    onToggle();
  }, [liked, reduced, heart, onToggle]);

  return (
    <StatusActionChip
      icon="heart"
      count={count}
      active={liked}
      onPress={handlePress}
      accessibilityLabel={liked ? "Unlike" : "Like"}
      style={style}
      iconSlot={
        <Animated.View style={heartStyle}>
          <Ionicons
            name={liked ? "heart" : "heart-outline"}
            size={20}
            color={liked ? statusAccent(currentTheme) : ink.muted}
          />
        </Animated.View>
      }
    />
  );
}

export default React.memo(StatusLikeButton);
