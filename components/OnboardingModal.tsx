import { Text, useInk } from '@/components/Themed';
import SoftBar from '@/components/ui/SoftBar';
import StatusButton from '@/components/ui/StatusButton';
import { STATUS_FONT, surface } from '@/lib/ui/status';
import { layout } from '@/lib/ui/styles';
import { radius, space } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import { useTheme } from '@/contexts/ThemeContext';
import { useSound } from '@/hooks/useSound';
import { analyticsService } from '@/lib/services/analytics';
import playHapticFeedback from '@/lib/utils/haptic';
import { userService } from '@/lib/services/userService';
import { userSyncService } from '@/lib/services/userSyncService';
import { getTierColor } from '@/lib/data/strengthStandards';
import { Equipment, Gender, HeightUnit, WeightUnit } from '@/types';
import { ALL_EQUIPMENT } from '@/lib/workout/equipment';
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import EquipmentFilterInput from './inputs/EquipmentFilterInput';
import GenderInput from './inputs/GenderInput';
import HeightInput from './inputs/HeightInput';
import WeightInput from './inputs/WeightInput';

interface OnboardingModalProps {
  visible: boolean;
  onComplete: () => void;
}

export function OnboardingModal({ visible, onComplete }: OnboardingModalProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [height, setHeight] = useState<{ value: number; unit: HeightUnit }>({ value: 5.9, unit: 'feet' });
  const [weight, setWeight] = useState<{ value: number; unit: WeightUnit }>({ value: 185, unit: 'lbs' });
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState<number>(28);
  const [availableEquipment, setAvailableEquipment] = useState<Equipment[]>(ALL_EQUIPMENT);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);

  const { currentTheme } = useTheme();
  const ink = useInk();
  const insets = useSafeAreaInsets();
  const { play: playSound } = useSound('pop');
  const { play: playUnlock } = useSound('unlock');

  const totalSteps = 7;

  const handleNext = () => {
    const next = Math.min(currentStep + 1, totalSteps - 1);
    // Reaching the payoff step is the small win — mark it.
    playHapticFeedback(next === totalSteps - 1 ? 'success' : 'selection', false);
    playSound();
    setCurrentStep(next);
  };

  const handleBack = () => {
    playHapticFeedback('selection', false);
    playSound();
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  const canProceedFromStep = () => {
    switch (currentStep) {
      case 0: return true;
      case 1: return height.value > 0;
      case 2: return weight.value > 0;
      case 3: return true;
      case 4: return age > 0 && age < 120;
      case 5: return availableEquipment.length > 0;
      case 6: return true;
      default: return false;
    }
  };

  const handleComplete = async () => {
    setIsCreatingProfile(true);
    playHapticFeedback('medium', false);
    playUnlock();

    try {
      await userService.createUserProfile({
        height,
        weight,
        gender,
        age,
        weightUnitPreference: weight.unit,
        equipmentFilter: {
          mode: availableEquipment.length === ALL_EQUIPMENT.length ? 'all' : 'custom',
          includedEquipment: availableEquipment,
        },
      });

      // Sync to Supabase, fire and forget.
      userSyncService.syncProfileData({
        height,
        weight,
        gender,
      }).catch(err => console.error('Error syncing profile to Supabase:', err));

      analyticsService.logInfo('auth', 'onboarding_completed', 'User completed onboarding', {
        heightUnit: height.unit,
        weightUnit: weight.unit,
        gender,
        age,
        equipmentCount: availableEquipment.length,
      });

      onComplete();
    } catch (error) {
      console.error('Failed to create profile:', error);
      analyticsService.logErr('auth', 'onboarding_failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setIsCreatingProfile(false);
    }
  };

  const isLastStep = currentStep === totalSteps - 1;

  const renderStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <>
            <Image source={require('@/assets/images/icon-original.png')} style={styles.logo} resizeMode="contain" />
            <StepText
              title="Welcome to Morf"
              subtitle="Log your lifts and see how you rank against real strength standards."
            />
            {/* The strength ranks you climb, E up to S. */}
            <View style={styles.ranks}>
              {(['E', 'D', 'C', 'B', 'A', 'S'] as const).map(t => (
                <Text key={t} variant="heading" style={[styles.rankLetter, { color: getTierColor(t) }]}>{t}</Text>
              ))}
            </View>
            <Text variant="meta" tone="muted">Takes about a minute. No account needed.</Text>
          </>
        );

      case 1:
        return (
          <>
            <StepText title="How tall are you?" subtitle="Rounds out your strength profile." />
            <HeightInput value={height} onChange={setHeight} />
          </>
        );

      case 2:
        return (
          <>
            <StepText title="How much do you weigh?" subtitle="This one matters most. Your lifts are ranked relative to bodyweight." />
            <WeightInput value={weight} onChange={setWeight} />
          </>
        );

      case 3:
        return (
          <>
            <StepText title="What is your gender?" subtitle="Strength standards differ, so we use the right one for you." />
            <GenderInput value={gender} onChange={setGender} />
          </>
        );

      case 4:
        return (
          <>
            <StepText title="How old are you?" subtitle="Strength standards also change with age." />
            <TextInput
              style={[styles.ageInput, { color: ink.primary }]}
              keyboardType="numeric"
              value={age ? age.toString() : ''}
              onChangeText={text => setAge(parseInt(text) || 0)}
              placeholder="28"
              placeholderTextColor={ink.faint}
              maxLength={3}
              accessibilityLabel="Age"
            />
          </>
        );

      case 5:
        return (
          <>
            <StepText title="What equipment do you have?" subtitle="Generated workouts only use what you select." />
            <EquipmentFilterInput value={availableEquipment} onChange={setAvailableEquipment} />
          </>
        );

      case 6:
        return (
          <>
            <Animated.View entering={ZoomIn.duration(280)}>
              <Text style={[styles.startRank, { color: getTierColor('E') }]}>E</Text>
            </Animated.View>
            <StepText title="You start at E" subtitle="Everyone does. Log your first workout to get ranked and start climbing." />
          </>
        );

      default:
        return null;
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <KeyboardAvoidingView
        style={[layout.flex1, { backgroundColor: currentTheme.colors.background, paddingTop: insets.top + space.lg }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.progress}>
          <SoftBar progress={(currentStep + 1) / totalSteps} color={currentTheme.colors.primary} />
          <Text variant="meta" tone="muted">Step {currentStep + 1} of {totalSteps}</Text>
        </View>
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <Animated.View key={currentStep} entering={FadeIn.duration(220)} style={styles.step}>
            {renderStep()}
          </Animated.View>
        </ScrollView>
        <View style={[styles.actions, { paddingBottom: insets.bottom + space.md }]}>
          {currentStep > 0 ? (
            <StatusButton title="Back" variant="secondary" size="large" onPress={handleBack} disabled={isCreatingProfile} />
          ) : null}
          <StatusButton
            title={currentStep === 0 ? 'Get started' : !isLastStep ? 'Next' : isCreatingProfile ? 'Setting up...' : 'Start lifting'}
            size="large"
            onPress={isLastStep ? handleComplete : handleNext}
            disabled={!canProceedFromStep() || isCreatingProfile}
            style={layout.flex1}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function StepText({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.stepText}>
      <Text variant="screenTitle" weight="bold" tone="primary">{title}</Text>
      <Text variant="body" tone="secondary" style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

// The starting rank is the one display glyph here, larger than the type scale.
const START_RANK_SIZE = 88;

const styles = StyleSheet.create({
  progress: { gap: space.sm, paddingHorizontal: space.section },
  scroll: { flexGrow: 1, padding: space.section },
  step: { gap: space.section },
  stepText: { gap: space.sm },
  subtitle: { lineHeight: lineHeightFor(type.body) },
  logo: { width: 80, height: 80, marginTop: space.section },
  ranks: { flexDirection: 'row', gap: space.lg },
  rankLetter: { fontFamily: STATUS_FONT.bold },
  startRank: { fontFamily: STATUS_FONT.black, fontSize: START_RANK_SIZE, lineHeight: lineHeightFor(START_RANK_SIZE) },
  ageInput: {
    fontSize: type.statHero,
    fontWeight: '600',
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  actions: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.section, paddingTop: space.md },
});
