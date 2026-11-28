import { useSharedValue, useAnimatedStyle, withSequence, withTiming, withSpring } from 'react-native-reanimated';

// Like-button "pop" animation (status-window punch; StatusLikeButton adds the ring + "+1"): returns the heart's animated style and pop().
export function useLikePop() {
  const likeScale = useSharedValue(1);
  const likeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: likeScale.value }],
  }));
  const pop = () => {
    likeScale.value = withSequence(
      withTiming(1.45, { duration: 110 }),
      withSpring(1, { damping: 9, stiffness: 260 })
    );
  };
  return { likeAnimatedStyle, pop };
}
