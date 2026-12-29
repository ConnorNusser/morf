import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const TIMING = { duration: 300, easing: Easing.bezier(0.05, 0.7, 0.1, 1) };

/** Height-animated disclosure: expanding pushes siblings smoothly (no snap). */
export default function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  const height = useSharedValue(0);
  const measured = useSharedValue(0);
  useEffect(() => {
    height.value = withTiming(open ? measured.value : 0, TIMING);
  }, [open, height, measured]);
  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
    opacity: measured.value > 0 ? Math.min(1, height.value / measured.value) : 0,
  }));
  return (
    <Animated.View style={[styles.clip, animatedStyle]}>
      <View
        style={styles.inner}
        onLayout={e => {
          measured.value = e.nativeEvent.layout.height;
          if (open) height.value = withTiming(e.nativeEvent.layout.height, TIMING);
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  inner: { position: 'absolute', left: 0, right: 0 },
});
