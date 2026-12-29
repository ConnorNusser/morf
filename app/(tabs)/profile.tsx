import { useAlert } from '@/components/CustomAlert';
import DashboardHeader from '@/components/DashboardHeader';
import AppInfoSection from '@/components/profile/AppInfoSection';
import CareerSection from '@/components/profile/CareerSection';
import CustomExercisesSection from '@/components/profile/CustomExercisesSection';
import ExercisesSection from '@/components/profile/ExercisesSection';
import EquipmentFilterSection from '@/components/profile/EquipmentFilterSection';
import LiftDisplayPreferencesSection from '@/components/profile/LiftDisplayPreferencesSection';
import NotificationPreferencesSection from '@/components/profile/NotificationPreferencesSection';
import PersonalInformationSection from '@/components/profile/PersonalInformationSection';
import ProfileHero from '@/components/profile/ProfileHero';
import ProfileStatSheet from '@/components/profile/ProfileStatSheet';
import { SettingsGroup, SettingsRow } from '@/components/profile/SettingsList';
import SocialModal from '@/components/profile/SocialModal';
import ThemeEvolutionSection from '@/components/profile/ThemeEvolutionSection';
import WeightUnitPreferenceSection from '@/components/profile/WeightUnitPreference';
import { Text, View } from '@/components/Themed';
import ScreenBackground from '@/components/ui/ScreenBackground';
import { useUser } from '@/contexts/UserContext';
import { CareerData } from '@/lib/gamification/careerData';
import { analyticsService } from '@/lib/services/analytics';
import { storageService } from '@/lib/storage/storage';
import { layout } from '@/lib/ui/styles';
import { screenGutter, scrollBottom, space } from '@/lib/ui/tokens';
import { userService } from '@/lib/services/userService';
import { userSyncService } from '@/lib/services/userSyncService';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet } from 'react-native';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const { userProfile, isLoading, refreshProfile } = useUser();
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [username, setUsername] = useState<string>('');
  const [friendCount, setFriendCount] = useState(0);
  const [pictureUrl, setPictureUrl] = useState<string | null>(null);
  // Hero reuses CareerSection's load (level, tier, percentile) instead of loading twice.
  const [career, setCareer] = useState<CareerData | null>(null);
  // Bumped when lift visibility changes, so the lists above reload.
  const [liftsVersion, setLiftsVersion] = useState(0);

  const loadSocialData = useCallback(async () => {
    try {
      const storedUsername = await analyticsService.getUsername();
      if (storedUsername) {
        setUsername(storedUsername);
      }
      const [friends, me] = await Promise.all([
        userSyncService.getFriends(),
        userSyncService.getCurrentUser(),
      ]);
      setFriendCount(friends.length);
      setPictureUrl(me?.profile_picture_url ?? null);
    } catch (error) {
      console.error('Error loading social data:', error);
    }
  }, []);

  const loadUserData = async () => {
    await userService.calculateRealUserProgress();
  };

  useEffect(() => {
    if (userProfile) {
      loadUserData();
    }
  }, [userProfile]);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      loadUserData();
      loadSocialData();
    }, [refreshProfile, loadSocialData])
  );

  const handleResetStats = () => {
    showAlert({
      title: 'Reset workout data?',
      message: 'This will permanently delete all your workout history, lift records, and exercise data. Your profile information (name, age, weight) will be kept.\n\nThis action cannot be undone.',
      type: 'warning',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await storageService.clearWorkoutHistory();

              // Clear lifts but keep other profile info
              if (userProfile) {
                const updatedProfile = {
                  ...userProfile,
                  lifts: [],
                  secondaryLifts: [],
                };
                await storageService.saveUserProfile(updatedProfile);
              }

              await storageService.clearCustomExercises();

              await refreshProfile();
              await loadUserData();
              setLiftsVersion(v => v + 1);

              showAlert({ title: 'Data reset', message: 'All workout data has been cleared.', type: 'success' });
            } catch (error) {
              console.error('Error resetting stats:', error);
              showAlert({ title: 'Could not reset data', message: 'Please try again.', type: 'error' });
            }
          },
        },
      ],
    });
  };

  if (isLoading) {
    return (
      <ScreenBackground>
        <View style={styles.loadingContainer}>
          <Text variant="body" tone="muted">Loading...</Text>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <>
      <ScreenBackground>
        <ScrollView style={layout.flex1} contentContainerStyle={[styles.content, { paddingTop: insets.top }]}>
          <DashboardHeader title="Profile" />

          <ProfileHero
            uri={pictureUrl}
            username={username}
            friendCount={friendCount}
            career={career}
            onIdentityPress={() => setShowSocialModal(true)}
          />
          <ProfileStatSheet version={liftsVersion} />
          <CareerSection onLoaded={setCareer} version={liftsVersion} />
          <ThemeEvolutionSection overall={career?.overall} />

          <SettingsGroup title="Training">
            <PersonalInformationSection userProfile={userProfile} />
            <WeightUnitPreferenceSection />
            <EquipmentFilterSection />
            <LiftDisplayPreferencesSection onPreferencesUpdate={() => setLiftsVersion(v => v + 1)} />
            <NotificationPreferencesSection />
          </SettingsGroup>

          <SettingsGroup title="Exercises">
            <ExercisesSection />
            <CustomExercisesSection />
          </SettingsGroup>

          <AppInfoSection />

          <SettingsGroup>
            <SettingsRow label="Reset workout data" onPress={handleResetStats} destructive />
          </SettingsGroup>
        </ScrollView>
      </ScreenBackground>

      <SocialModal
        visible={showSocialModal}
        onClose={() => {
          setShowSocialModal(false);
          loadSocialData();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: screenGutter,
    paddingBottom: scrollBottom,
    gap: space.section,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
