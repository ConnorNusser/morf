// Step-by-step program generator: a few questions, then a preview to refine and save.
import Button from '@/components/Button';
import Card from '@/components/Card';
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import Divider from '@/components/ui/Divider';
import ScreenModal from '@/components/ui/ScreenModal';
import StatusChip from '@/components/ui/StatusChip';
import ModalFooter from '@/components/workout/ModalFooter';
import SearchField from '@/components/workout/SearchField';
import { useTheme } from '@/contexts/ThemeContext';
import {
  aiRoutineGenerator,
  GenerateRoutineOptions,
  ProgramTemplate,
  TrainingGoal,
  GeneratedRoutineProgram,
} from '@/lib/ai/aiRoutineGenerator';
import { userService } from '@/lib/services/userService';
import { storageService } from '@/lib/storage/storage';
import { plural } from '@/lib/ui/plural';
import { cardSurface, statusAccent, surface } from '@/lib/ui/status';
import { radius, screenGutter, space, tint } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import { validateRoutines } from '@/lib/workout/trainingAdvancement';
import { getAvailableExercises, getExercisesByEquipment } from '@/lib/workout/exerciseCatalog';
import { Equipment, Program, TrainingAdvancement } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface RoutineGeneratorModalProps {
  visible: boolean;
  onClose: () => void;
  onRoutinesCreated: () => void;
}

type FlowStep = 'goal' | 'focus' | 'experience' | 'days' | 'duration' | 'exercises' | 'generating' | 'preview';

const INPUT_STEPS: FlowStep[] = ['goal', 'focus', 'experience', 'days', 'duration', 'exercises'];

type WorkoutDuration = 30 | 60 | 90 | 120;

const DURATION_OPTIONS: { id: WorkoutDuration; label: string; exercises: string; min: number; max: number }[] = [
  { id: 30, label: '30 min', exercises: '3 to 4 exercises', min: 3, max: 4 },
  { id: 60, label: '1 hour', exercises: 'About 5 exercises', min: 5, max: 5 },
  { id: 90, label: '1.5 hours', exercises: '6 to 7 exercises', min: 6, max: 7 },
  { id: 120, label: '2 hours', exercises: 'About 8 exercises', min: 8, max: 8 },
];

const EXPERIENCE_OPTIONS: { id: TrainingAdvancement; years: number; title: string; desc: string }[] = [
  { id: 'beginner', years: 0, title: 'Less than 1 year', desc: 'New to strength training or returning after a long break' },
  { id: 'intermediate', years: 2, title: '1 to 3 years', desc: 'Consistent training, comfortable with main lifts' },
  { id: 'advanced', years: 4, title: '3+ years', desc: 'Experienced lifter, pushing significant weight' },
];

const TRAINING_GOALS: { id: TrainingGoal; title: string; desc: string }[] = [
  { id: 'hypertrophy', title: 'Build muscle', desc: 'More volume, moderate weights' },
  { id: 'strength', title: 'Get stronger', desc: 'Heavy compound lifts' },
  { id: 'powerbuilding', title: 'Strength and size', desc: 'Heavy lifts first, then volume' },
  { id: 'recomp', title: 'Lose fat, keep muscle', desc: 'Lifting with more conditioning' },
  { id: 'athletic', title: 'Athletic performance', desc: 'Power, speed and explosiveness' },
  { id: 'general', title: 'General fitness', desc: 'A bit of everything' },
];

const MUSCLE_CATEGORIES = ['chest', 'back', 'shoulders', 'arms', 'legs', 'glutes', 'core'];

const BODY_AREAS = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'legs', label: 'Legs' },
  { id: 'core', label: 'Core' },
];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Starting-hint split for the AI; the freeform prompt lets the model adapt it.
function selectProgramTemplate(goal: TrainingGoal, days: number): ProgramTemplate {
  if (goal === 'strength') {
    return days <= 3 ? 'full_body' : 'strength';
  }
  if (goal === 'hypertrophy') {
    if (days <= 3) return 'ppl';
    if (days === 4) return 'upper_lower';
    return days >= 6 ? 'ppl' : 'bro_split';
  }
  if (goal === 'powerbuilding') {
    if (days <= 3) return 'full_body';
    if (days === 4) return 'upper_lower';
    return 'powerbuilding';
  }
  // recomp, athletic, and general all share the default split mapping
  if (days <= 3) return 'full_body';
  if (days === 4) return 'upper_lower';
  return 'ppl';
}

const RoutineGeneratorModal: React.FC<RoutineGeneratorModalProps> = ({
  visible,
  onClose,
  onRoutinesCreated,
}) => {
  const accent = statusAccent(useTheme().currentTheme);
  const ink = useInk();
  const [step, setStep] = useState<FlowStep>('goal');
  const [selectedGoal, setSelectedGoal] = useState<TrainingGoal | null>(null);
  const [selectedFocus, setSelectedFocus] = useState<string[]>([]);
  const [ignoredMuscles, setIgnoredMuscles] = useState<string[]>([]);
  const [selectedExperience, setSelectedExperience] = useState<TrainingAdvancement | null>(null);
  const [selectedDays, setSelectedDays] = useState<number | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<WorkoutDuration | null>(null);
  const [includedExercises, setIncludedExercises] = useState<string[]>([]);
  const [excludedExercises, setExcludedExercises] = useState<string[]>([]);
  const [exerciseSearchQuery, setExerciseSearchQuery] = useState('');
  const [selectedMuscleFilter, setSelectedMuscleFilter] = useState<string | null>(null);
  const [userEquipment, setUserEquipment] = useState<Equipment[]>([]);
  const [generatedProgram, setGeneratedProgram] = useState<GeneratedRoutineProgram | null>(null);
  const [refineInstruction, setRefineInstruction] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Options used for the current generation — reused when refining/regenerating.
  const optionsRef = useRef<GenerateRoutineOptions | null>(null);
  // Identifies the current generation, so closing mid-way discards its result.
  const runId = useRef(0);

  // Load the user's equipment once so the browse list only shows what they can actually do.
  useEffect(() => {
    let active = true;
    (async () => {
      const profile = await userService.getRealUserProfile();
      const equipment = profile?.equipmentFilter?.includedEquipment;
      if (active && equipment && equipment.length > 0) {
        setUserEquipment(equipment);
      }
    })();
    return () => { active = false; };
  }, []);

  const availableExercises = useMemo(() => {
    const source = userEquipment.length > 0
      ? getExercisesByEquipment(userEquipment, 200)
      : getAvailableExercises(200);
    return source.map(e => ({ id: e.id, name: e.name, muscleGroup: e.primaryMuscles[0] || '' }));
  }, [userEquipment]);

  const filteredExercises = useMemo(() => {
    let exercises = availableExercises;

    if (selectedMuscleFilter) {
      exercises = exercises.filter(e => e.muscleGroup === selectedMuscleFilter);
    }

    if (exerciseSearchQuery.trim()) {
      const query = exerciseSearchQuery.toLowerCase().trim();
      exercises = exercises.filter(e =>
        e.name.toLowerCase().includes(query) ||
        (e.muscleGroup && e.muscleGroup.toLowerCase().includes(query))
      );
    }

    return exercises;
  }, [availableExercises, exerciseSearchQuery, selectedMuscleFilter]);

  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      runId.current++; // drop a generation still in flight
      setTimeout(() => {
        setStep('goal');
        setSelectedGoal(null);
        setSelectedFocus([]);
        setIgnoredMuscles([]);
        setSelectedExperience(null);
        setSelectedDays(null);
        setSelectedDuration(null);
        setIncludedExercises([]);
        setExcludedExercises([]);
        setExerciseSearchQuery('');
        setSelectedMuscleFilter(null);
        setGeneratedProgram(null);
        setRefineInstruction('');
        setIsRefining(false);
        setIsSaving(false);
        optionsRef.current = null;
      }, 300);
    }
  }, [visible]);

  const animateTransition = (nextStep: FlowStep) => {
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 80,
      useNativeDriver: true,
    }).start(() => {
      setStep(nextStep);
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleGoalSelect = (goal: TrainingGoal) => {
    setSelectedGoal(goal);
    animateTransition('focus');
  };

  const handleBodyAreaToggle = (areaId: string) => {
    const isFocused = selectedFocus.includes(areaId);
    const isIgnored = ignoredMuscles.includes(areaId);

    if (!isFocused && !isIgnored) {
      setSelectedFocus(prev => [...prev, areaId]);
    } else if (isFocused) {
      setSelectedFocus(prev => prev.filter(f => f !== areaId));
      setIgnoredMuscles(prev => [...prev, areaId]);
    } else {
      setIgnoredMuscles(prev => prev.filter(i => i !== areaId));
    }
  };

  const handleFocusContinue = () => {
    animateTransition('experience');
  };

  const handleExperienceSelect = (experience: TrainingAdvancement) => {
    setSelectedExperience(experience);
    animateTransition('days');
  };

  const handleDaysSelect = (days: number) => {
    setSelectedDays(days);
    animateTransition('duration');
  };

  const handleDurationSelect = (duration: WorkoutDuration) => {
    setSelectedDuration(duration);
    animateTransition('exercises');
  };

  // Cycle through: neutral -> included -> excluded -> neutral
  const handleExerciseCycle = useCallback((exerciseId: string) => {
    const isIncluded = includedExercises.includes(exerciseId);
    const isExcluded = excludedExercises.includes(exerciseId);

    if (!isIncluded && !isExcluded) {
      setIncludedExercises(prev => [...prev, exerciseId]);
    } else if (isIncluded) {
      setIncludedExercises(prev => prev.filter(id => id !== exerciseId));
      setExcludedExercises(prev => [...prev, exerciseId]);
    } else {
      setExcludedExercises(prev => prev.filter(id => id !== exerciseId));
    }
  }, [includedExercises, excludedExercises]);

  const buildOptions = (): GenerateRoutineOptions => {
    const experienceLevel = selectedExperience || 'beginner';
    const durationConfig = DURATION_OPTIONS.find(d => d.id === selectedDuration);
    return {
      programTemplate: selectProgramTemplate(selectedGoal!, selectedDays!),
      trainingGoal: selectedGoal!,
      weeklyDays: selectedDays!,
      focusMuscles: selectedFocus.length > 0 ? selectedFocus : undefined,
      ignoredMuscles: ignoredMuscles.length > 0 ? ignoredMuscles : undefined,
      trainingYears: EXPERIENCE_OPTIONS.find(e => e.id === experienceLevel)?.years,
      experienceLevel,
      workoutDuration: selectedDuration!,
      exercisesPerWorkout: durationConfig ? { min: durationConfig.min, max: durationConfig.max } : undefined,
      includedExercises: includedExercises.length > 0 ? includedExercises : undefined,
      excludedExercises: excludedExercises.length > 0 ? excludedExercises : undefined,
    };
  };

  const runGeneration = async (options: GenerateRoutineOptions) => {
    optionsRef.current = options;
    const run = ++runId.current;
    setStep('generating');
    try {
      const program = await aiRoutineGenerator.generateRoutineProgram(options);
      if (run !== runId.current) return;
      setGeneratedProgram(program);
      setStep('preview');
    } catch (error) {
      console.error('Error generating routine:', error);
      if (run !== runId.current) return;
      // Rare: generateRoutineProgram returns a fallback rather than throwing.
      setStep('exercises');
    }
  };

  const handleExercisesContinue = () => {
    Keyboard.dismiss();
    runGeneration(buildOptions());
  };

  const handleRegenerate = () => {
    if (optionsRef.current) runGeneration(optionsRef.current);
  };

  const handleRefine = async () => {
    const instruction = refineInstruction.trim();
    if (!instruction || !generatedProgram || !optionsRef.current || isRefining) return;
    Keyboard.dismiss();
    setIsRefining(true);
    try {
      const updated = await aiRoutineGenerator.refineRoutineProgram(
        generatedProgram,
        instruction,
        optionsRef.current
      );
      setGeneratedProgram(updated);
      setRefineInstruction('');
    } catch (error) {
      console.error('Error refining routine:', error);
    } finally {
      setIsRefining(false);
    }
  };

  const handleSaveProgram = async () => {
    if (!generatedProgram || isSaving) return;
    setIsSaving(true);
    try {
      const programId = `prog-${Date.now()}`;
      const routines = await aiRoutineGenerator.convertToRoutines(generatedProgram, {
        excludedExerciseIds: excludedExercises.length > 0 ? excludedExercises : undefined,
        programId,
      });
      validateRoutines(routines, selectedExperience || 'beginner');

      const program: Program = {
        id: programId,
        name: generatedProgram.programName,
        programStyle: generatedProgram.programStyle,
        trainingGoal: generatedProgram.trainingGoal,
        source: generatedProgram.source,
        createdAt: new Date(),
        status: 'active',
        days: routines.length,
      };
      await storageService.saveProgram(program);
      for (const routine of routines) {
        await storageService.saveRoutine(routine);
      }
      // Make this the active program — pauses whatever was active before.
      await storageService.setActiveProgram(programId);

      onRoutinesCreated();
      onClose();
    } catch (error) {
      console.error('Error saving routine:', error);
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (step === 'focus') {
      animateTransition('goal');
      setSelectedGoal(null);
    } else if (step === 'experience') {
      animateTransition('focus');
    } else if (step === 'days') {
      animateTransition('experience');
      setSelectedExperience(null);
    } else if (step === 'duration') {
      animateTransition('days');
      setSelectedDays(null);
    } else if (step === 'exercises') {
      animateTransition('duration');
      setSelectedDuration(null);
    } else if (step === 'preview') {
      setGeneratedProgram(null);
      setRefineInstruction('');
      animateTransition('exercises');
    }
  };

  // included -> tinted, excluded -> struck through, shared by areas and exercises
  const renderPick = (label: string, picked: boolean, skipped: boolean) => (
    <>
      <Text
        variant="body"
        weight="medium"
        tone={skipped ? 'faint' : 'primary'}
        style={[picked && { color: accent }, skipped && styles.skipped]}
        numberOfLines={1}
      >
        {label}
      </Text>
      {picked && <Ionicons name="checkmark" size={18} color={accent} />}
      {skipped && <Ionicons name="close" size={18} color={ink.faint} />}
    </>
  );

  const renderOption = (key: string | number, title: string, desc: string | undefined, onPress: () => void) => (
    <TouchableOpacity key={key} style={[cardSurface, styles.option]} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <View style={styles.flex}>
        <Text variant="body" weight="semiBold" tone="primary">{title}</Text>
        {desc ? <Text variant="meta" tone="muted">{desc}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={ink.faint} />
    </TouchableOpacity>
  );

  const renderQuestion = (title: string, subtitle: string | undefined, children: React.ReactNode) => (
    <Animated.ScrollView key={step} style={[styles.flex, { opacity: fadeAnim }]} contentContainerStyle={styles.question} showsVerticalScrollIndicator={false}>
      <View style={styles.titleBlock}>
        <Text variant="heading" weight="bold" tone="primary">{title}</Text>
        {subtitle ? <Text variant="body" tone="secondary" style={styles.lineHeight}>{subtitle}</Text> : null}
      </View>
      {children}
    </Animated.ScrollView>
  );

  const renderFocusStep = () => (
    <>
      {renderQuestion(
        'Any areas to focus on or skip?',
        'Tap once to focus, twice to skip.',
        <View style={styles.chips}>
          {BODY_AREAS.map(area => {
            const picked = selectedFocus.includes(area.id);
            const skipped = ignoredMuscles.includes(area.id);
            return (
              <TouchableOpacity
                key={area.id}
                style={[styles.chip, picked && { backgroundColor: tint(accent) }]}
                onPress={() => handleBodyAreaToggle(area.id)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${area.label}${picked ? ', focus' : skipped ? ', skip' : ''}`}
              >
                {renderPick(area.label, picked, skipped)}
              </TouchableOpacity>
            );
          })}
        </View>,
      )}
      <ModalFooter>
        <Button
          title={selectedFocus.length > 0 || ignoredMuscles.length > 0 ? 'Continue' : 'No preference'}
          onPress={handleFocusContinue}
        />
      </ModalFooter>
    </>
  );

  const renderExerciseItem = ({ item }: { item: { id: string; name: string; muscleGroup: string } }) => {
    const picked = includedExercises.includes(item.id);
    const skipped = excludedExercises.includes(item.id);
    return (
      <TouchableOpacity
        style={styles.exerciseRow}
        onPress={() => handleExerciseCycle(item.id)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}${picked ? ', included' : skipped ? ', excluded' : ''}`}
      >
        <View style={styles.exerciseName}>{renderPick(item.name, picked, skipped)}</View>
        <Text variant="meta" tone="muted">{capitalize(item.muscleGroup)}</Text>
      </TouchableOpacity>
    );
  };

  const renderExercisesStep = () => {
    const counts = [
      includedExercises.length > 0 && `${includedExercises.length} included`,
      excludedExercises.length > 0 && `${excludedExercises.length} excluded`,
    ].filter(Boolean).join(', ');
    return (
      <>
        <View style={styles.exercisesHeader}>
          <Text variant="heading" weight="bold" tone="primary">Any exercises to include or avoid?</Text>
          <Text variant="body" tone="secondary">{counts || 'Optional. Tap once to include, twice to avoid.'}</Text>
          <SearchField value={exerciseSearchQuery} onChangeText={setExerciseSearchQuery} placeholder="Search exercises" />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterBar}
          contentContainerStyle={styles.filters}
          keyboardShouldPersistTaps="handled"
        >
          <StatusChip label="All" selected={selectedMuscleFilter === null} onPress={() => setSelectedMuscleFilter(null)} />
          {MUSCLE_CATEGORIES.map(muscle => (
            <StatusChip
              key={muscle}
              label={capitalize(muscle)}
              selected={selectedMuscleFilter === muscle}
              onPress={() => setSelectedMuscleFilter(selectedMuscleFilter === muscle ? null : muscle)}
            />
          ))}
        </ScrollView>
        <FlatList
          data={filteredExercises}
          renderItem={renderExerciseItem}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={Divider}
          style={styles.flex}
          contentContainerStyle={styles.exerciseList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={20}
          maxToRenderPerBatch={15}
          windowSize={7}
        />
        <ModalFooter>
          <Button title="Generate program" onPress={handleExercisesContinue} />
        </ModalFooter>
      </>
    );
  };

  const renderPreviewStep = () => {
    if (!generatedProgram) return null;
    const { source, routines } = generatedProgram;
    return (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.question}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.titleBlock}>
            <Text variant="heading" weight="bold" tone="primary">{generatedProgram.programName}</Text>
            <Text variant="body" tone="secondary">{plural(routines.length, 'day')} a week</Text>
            {source && (
              <TouchableOpacity style={styles.source} onPress={() => Linking.openURL(source.url)} hitSlop={12} activeOpacity={0.7} accessibilityRole="link">
                <Text variant="meta" tone="muted" style={styles.shrink} numberOfLines={1}>Based on {source.program}</Text>
                <Ionicons name="open-outline" size={14} color={ink.muted} />
              </TouchableOpacity>
            )}
          </View>

          {isRefining && (
            <View style={styles.updating}>
              <ActivityIndicator size="small" color={ink.secondary} />
              <Text variant="meta" tone="secondary">Updating your program…</Text>
            </View>
          )}

          <View style={isRefining && styles.dimmed}>
            {routines.map(day => (
              <Card key={day.dayNumber}>
                <Text variant="emphasis" weight="semiBold" tone="primary">{day.name}</Text>
                <Text variant="meta" tone="muted" style={styles.dayMeta}>
                  {[day.focus || plural(day.exercises.length, 'exercise'), day.estimatedTime].filter(Boolean).join(' · ')}
                </Text>
                {day.exercises.map((ex, i) => (
                  <View key={`${day.dayNumber}-${i}`} style={styles.previewExercise}>
                    <View style={styles.flex}>
                      <Text variant="body" tone="primary" numberOfLines={2}>{ex.name}</Text>
                      {!!ex.notes && <Text variant="meta" tone="muted" numberOfLines={2}>{ex.notes}</Text>}
                    </View>
                    <Text variant="body" tone="secondary" style={styles.tabular}>{ex.sets} × {ex.reps}</Text>
                  </View>
                ))}
              </Card>
            ))}
          </View>

          <Button title="Generate again" variant="secondary" onPress={handleRegenerate} disabled={isRefining} style={styles.regenerate} />
        </ScrollView>

        <ModalFooter>
          <View style={styles.refineRow}>
            <TextInput
              style={[styles.refineInput, { color: ink.primary }]}
              placeholder="Change something"
              placeholderTextColor={ink.faint}
              value={refineInstruction}
              onChangeText={setRefineInstruction}
              editable={!isRefining}
              returnKeyType="send"
              onSubmitEditing={handleRefine}
            />
            <IconButton icon="arrow-up" onPress={handleRefine} disabled={isRefining || !refineInstruction.trim()} />
          </View>
          <Button title={isSaving ? 'Saving…' : 'Save program'} onPress={handleSaveProgram} disabled={isSaving || isRefining} />
        </ModalFooter>
      </KeyboardAvoidingView>
    );
  };

  const renderStep = () => {
    switch (step) {
      case 'goal':
        return renderQuestion("What's your goal?", undefined, TRAINING_GOALS.map(g => renderOption(g.id, g.title, g.desc, () => handleGoalSelect(g.id))));
      case 'focus':
        return renderFocusStep();
      case 'experience':
        return renderQuestion('How long have you been lifting?', 'Sets how much work each day has.',
          EXPERIENCE_OPTIONS.map(o => renderOption(o.id, o.title, o.desc, () => handleExperienceSelect(o.id))));
      case 'days':
        return renderQuestion('How many days a week?', undefined, [3, 4, 5, 6].map(d => renderOption(d, plural(d, 'day'), undefined, () => handleDaysSelect(d))));
      case 'duration':
        return renderQuestion('How long is a workout?', undefined, DURATION_OPTIONS.map(o => renderOption(o.id, o.label, o.exercises, () => handleDurationSelect(o.id))));
      case 'exercises':
        return renderExercisesStep();
      case 'generating':
        return (
          <View style={styles.generating}>
            <ActivityIndicator size="large" color={ink.secondary} />
            <Text variant="body" tone="secondary">Building your program…</Text>
          </View>
        );
      case 'preview':
        return renderPreviewStep();
    }
  };

  const stepIndex = INPUT_STEPS.indexOf(step);
  const canGoBack = step !== 'goal' && step !== 'generating';

  return (
    <ScreenModal
      visible={visible}
      onClose={onClose}
      title={stepIndex >= 0 ? `Step ${stepIndex + 1} of ${INPUT_STEPS.length}` : step === 'preview' ? 'Your program' : undefined}
      leftAction={canGoBack ? <IconButton icon="chevron-back" onPress={handleBack} /> : undefined}
    >
      {renderStep()}
    </ScreenModal>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  lineHeight: { lineHeight: lineHeightFor(type.body) },
  question: { paddingHorizontal: screenGutter, paddingVertical: space.section, gap: space.sm },
  titleBlock: { gap: space.xs, marginBottom: space.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingHorizontal: space.lg, paddingVertical: space.md },
  skipped: { textDecorationLine: 'line-through' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.card,
  },
  exercisesHeader: { paddingHorizontal: screenGutter, paddingTop: space.section, gap: space.sm },
  filterBar: { flexGrow: 0, marginVertical: space.md },
  filters: { paddingHorizontal: screenGutter, gap: space.sm },
  exerciseList: { paddingHorizontal: screenGutter },
  exerciseRow: { minHeight: 60, justifyContent: 'center', paddingVertical: space.sm },
  exerciseName: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  generating: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  updating: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dimmed: { opacity: 0.4 },
  dayMeta: { marginBottom: space.sm },
  previewExercise: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  regenerate: { marginTop: space.sm },
  refineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
    borderRadius: radius.card,
    backgroundColor: surface.card,
  },
  refineInput: { flex: 1, fontSize: type.body, minHeight: 40 },
});

export default RoutineGeneratorModal;
