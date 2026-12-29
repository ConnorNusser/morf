import { useTheme } from '@/contexts/ThemeContext';
import { TabBarProvider, useTabBar } from '@/contexts/TabBarContext';
import { UserProvider } from '@/contexts/UserContext';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';

import { useInk } from '@/components/Themed';
import { HapticTab } from '@/components/HapticTab';
import TabIcon from '@/components/icons/TabIcons';
import WorkoutTabIcon from '@/components/WorkoutTabIcon';
import { OnboardingModal } from '@/components/OnboardingModal';
import TabBarBackground from '@/components/ui/TabBarBackground';
import { userService } from '@/lib/services/userService';
import { space } from '@/lib/ui/tokens';

// Icons only; titles are still read by VoiceOver. The workout tab has no icon
// here: WorkoutTabIcon swaps between a dumbbell and a running clock.
const TABS = [
  { name: 'index', title: 'Home', icon: 'home' },
  { name: 'history', title: 'History', icon: 'history' },
  { name: 'workout', title: 'Workout', icon: null },
  { name: 'routines', title: 'Routines', icon: 'routines' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
] as const;

// Tab bar with transparent background on scroll
function AnimatedTabBar(props: BottomTabBarProps) {
  const { tabBarBackgroundVisible } = useTabBar();
  const { currentTheme } = useTheme();
  const ink = useInk();

  const backgroundAnimatedStyle = useAnimatedStyle(() => {
    return {
      opacity: withTiming(tabBarBackgroundVisible.value, {
        duration: 200,
      }),
    };
  });

  const { state, descriptors, navigation } = props;

  return (
    <View style={styles.tabBarContainer}>
      <Animated.View style={[styles.tabBarBackground, backgroundAnimatedStyle]}>
        <TabBarBackground />
      </Animated.View>
      <View style={styles.tabBarContent}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const color = isFocused ? currentTheme.colors.primary : ink.muted;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <HapticTab
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.title}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabItem}
            >
              {route.name === 'workout'
                ? <WorkoutTabIcon focused={isFocused} color={color} />
                : options.tabBarIcon?.({ focused: isFocused, color, size: 24 })}
            </HapticTab>
          );
        })}
      </View>
    </View>
  );
}

function TabsContent() {
  return (
    <Tabs
      tabBar={(props) => <AnimatedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: icon ? ({ focused, color }) => <TabIcon name={icon} focused={focused} color={color} /> : undefined }}
        />
      ))}
    </Tabs>
  );
}

export default function TabLayout() {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);

  useEffect(() => {
    checkForFirstTimeUser();
  }, []);

  const checkForFirstTimeUser = async () => {
    try {
      const existingProfile = await userService.getRealUserProfile();

      if (!existingProfile) {
        setShowOnboarding(true);
      }
    } catch (error) {
      console.error('Error checking user profile:', error);
    } finally {
      setIsCheckingProfile(false);
    }
  };

  const handleOnboardingComplete = () => {
    setShowOnboarding(false);
  };

  if (isCheckingProfile) {
    return null;
  }

  return (
    <TabBarProvider>
      <UserProvider>
        <TabsContent />

        <OnboardingModal
          visible={showOnboarding}
          onComplete={handleOnboardingComplete}
        />
      </UserProvider>
    </TabBarProvider>
  );
}

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 85,
  },
  tabBarBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabBarContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: Platform.OS === 'ios' ? 24 : space.xs, // clears the home indicator
    paddingHorizontal: space.sm,
  },
  tabItem: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
});
