// Status-window like: a StatusActionChip whose heart pops on like, with a
// glowing frame ring that expands out and a "+1" that floats up — a tiny
// isekai "stat gained" moment. Unlike just settles the heart.
import { Text } from "@/components/Themed";
import StatusActionChip from "@/components/ui/StatusActionChip";
import { StatusFontContext } from "@/components/ui/StatusPanel";
import { useTheme } from "@/contexts/ThemeContext";
import { statusAccent, statusRadius } from "@/lib/ui/status";
import playHapticFeedback from "@/lib/utils/haptic";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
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
  const c = statusAccent(currentTheme);
  const reduced = useReducedMotion();

  const heart = useSharedValue(1);
  const ring = useSharedValue(0); // 0 → 1 expanding
  const plus = useSharedValue(0); // 0 → 1 floating

  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heart.value }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.value === 0 ? 0 : 1 - ring.value,
    transform: [{ scale: 0.6 + ring.value * 1.4 }],
  }));
  const plusStyle = useAnimatedStyle(() => ({
    opacity: plus.value === 0 ? 0 : 1 - plus.value * plus.value,
    transform: [{ translateY: -6 - plus.value * 22 }],
  }));

  const handlePress = useCallback(() => {
    const willLike = !liked;
    playHapticFeedback(willLike ? "medium" : "light", false);
    if (!reduced) {
      heart.value = withSequence(
        withTiming(willLike ? 1.45 : 0.8, { duration: 110 }),
        withSpring(1, { damping: 9, stiffness: 260 }),
      );
      if (willLike) {
        ring.value = 0.001;
        ring.value = withTiming(1, { duration: 520 });
        plus.value = 0.001;
        plus.value = withTiming(1, { duration: 700 });
      }
    }
    onToggle();
  }, [liked, reduced, heart, ring, plus, onToggle]);

  return (
    <StatusActionChip
      icon="heart"
      count={count}
      active={liked}
      onPress={handlePress}
      accessibilityLabel={liked ? "Unlike" : "Like"}
      style={style}
      iconSlot={
        <View style={styles.slot}>
          <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: c, shadowColor: c }, ringStyle]} />
          <Animated.View style={heartStyle}>
            <Ionicons name={liked ? "heart" : "heart-outline"} size={18} color={liked ? c : currentTheme.colors.text + "B3"} />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.plus, plusStyle]}>
            <StatusFontContext.Provider value={true}>
              <Text variant="meta" weight="bold" style={{ color: c }}>+1</Text>
            </StatusFontContext.Provider>
          </Animated.View>
        </View>
      }
    />
  );
}

export default React.memo(StatusLikeButton);

const styles = StyleSheet.create({
  slot: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
  ring: {
    position: "absolute",
    width: 26,
    height: 26,
    borderWidth: 1.5,
    borderRadius: statusRadius,
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
  },
  plus: { position: "absolute", top: -4, left: 14, width: 30 },
});
