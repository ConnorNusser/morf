import { useAlert } from '@/components/CustomAlert';
import { getProgressionColor } from '@/lib/utils/utils';
import { Text } from '@/components/Themed';
import { formatRelativeDate } from '@/lib/ui/formatters';
import RoutineEditorModal from '@/components/workout/RoutineEditorModal';
import RoutineGeneratorModal from '@/components/workout/RoutineGeneratorModal';
import RoutineProgressModal from '@/components/workout/RoutineProgressModal';
import IconButton from '@/components/IconButton';
import StatusButton from '@/components/ui/StatusButton';
import NavRow from '@/components/ui/NavRow';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusPanel, { StatusFontContext } from '@/components/ui/StatusPanel';
import StatusTag from '@/components/ui/StatusTag';
import { readableInkOn } from '@/lib/ui/contrast';
import { statusAccent, statusFrame, statusGlow } from '@/lib/ui/status';
import ScreenBackground from '@/components/ui/ScreenBackground';
import { useTheme } from '@/contexts/ThemeContext';
import { useUser } from '@/contexts/UserContext';
import { storageService } from '@/lib/storage/storage';
import { setPendingRoutine } from '@/lib/workout/pendingRoutine';
import { getUpNextRoutine, isDayCompletedThisCycle } from '@/lib/workout/activeRoutine';
import { calculateAllRoutines, getExerciseAdherenceStatus, type AdherenceStatus } from '@/lib/workout/progressiveOverload';
import { loadExerciseRecords } from '@/lib/workout/exerciseRecordsStore';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { layout } from '@/lib/ui/styles';
import { styles } from '@/lib/ui/notesScreenStyles';
import { CalculatedRoutine, ExerciseRecord, LoggedWorkout, Program, Routine, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { trend } from '@/lib/ui/tokens';
import {
  Image,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View as RNView,
} from 'react-native';

const getMuscleGroups = (routine: CalculatedRoutine): string[] => {
  const muscleCounts: Record<string, number> = {};

  for (const exercise of routine.exercises || []) {
    const workoutInfo = getCatalogExercise(exercise.exerciseId);
    if (workoutInfo?.primaryMuscles) {
      for (const muscle of workoutInfo.primaryMuscles) {
        const normalized = muscle.toLowerCase();
        muscleCounts[normalized] = (muscleCounts[normalized] || 0) + 1;
      }
    }
  }

  return Object.entries(muscleCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([muscle]) => muscle.charAt(0).toUpperCase() + muscle.slice(1));
};

export default function NotesScreen() {
  const { currentTheme } = useTheme();
  const { showAlert } = useAlert();
  const { userProfile } = useUser();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const [routines, setRoutines] = useState<Routine[]>([]);
  // Global per-exercise records — seed prescriptions for slots with no history of their own.
  const [exerciseRecords, setExerciseRecords] = useState<Record<string, ExerciseRecord>>({});
  // Workout history — each routine's prescription anchors to its own last session in here.
  const [workoutHistory, setWorkoutHistory] = useState<LoggedWorkout[]>([]);
  const [showRoutineEditor, setShowRoutineEditor] = useState(false);
  const [showRoutineGenerator, setShowRoutineGenerator] = useState(false);
  const [showRoutineProgress, setShowRoutineProgress] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<Routine | null>(null);
  // Program a new day is being added to (null = editing a loose routine).
  const [addDayProgramId, setAddDayProgramId] = useState<string | null>(null);
  const [expandedRoutineId, setExpandedRoutineId] = useState<string | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [expandedProgramId, setExpandedProgramId] = useState<string | null>(null);
  const [renamingProgram, setRenamingProgram] = useState<Program | null>(null);
  const [renameText, setRenameText] = useState('');
  // While reordering, the up-next hoist is suspended so the manual order is what the user sees.
  const [reorderingProgramId, setReorderingProgramId] = useState<string | null>(null);
  // Which day the up-next ring points at (set on the home dashboard or advanced on completion).
  const [upNextPointerId, setUpNextPointerId] = useState<string | null>(null);
  // When the current rotation began — a day's checkmark derives from being trained at/after this (see isDayCompletedThisCycle). Only finishing a workout changes it, not flipping the pointer.
  const [cycleStartedAt, setCycleStartedAt] = useState<number>(0);

  const weightUnit: WeightUnit = userProfile?.weightUnitPreference || 'lbs';

  const loadData = useCallback(async () => {
    try {
      const [loadedRoutines, history, loadedPrograms, pointerId, cycleStart] = await Promise.all([
        storageService.getRoutines(),
        storageService.getWorkoutHistory(),
        storageService.getPrograms(),
        storageService.getUpNextPointerId(),
        storageService.getCycleStartedAt(),
      ]);
      setPrograms(loadedPrograms);
      setUpNextPointerId(pointerId);
      setCycleStartedAt(cycleStart);
      const sorted = loadedRoutines.sort((a, b) => {
        if (a.lastUsed && b.lastUsed) {
          return b.lastUsed.getTime() - a.lastUsed.getTime();
        }
        if (a.lastUsed) return -1;
        if (b.lastUsed) return 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
      setRoutines(sorted);
      setWorkoutHistory(history);
      setExerciseRecords(await loadExerciseRecords(history));
    } catch (error) {
      console.error('Error loading data:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const calculatedRoutines = useMemo(() => {
    return calculateAllRoutines(routines, exerciseRecords, weightUnit, workoutHistory);
  }, [routines, exerciseRecords, weightUnit, workoutHistory]);

  // Precompute muscle groups once instead of recomputing getMuscleGroups per card on every render (e.g. each expand/collapse).
  const muscleGroupsByRoutine = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const routine of calculatedRoutines) {
      map.set(routine.id, getMuscleGroups(routine));
    }
    return map;
  }, [calculatedRoutines]);

  // Group day-routines under their program; routines without a programId are loose.
  const { programGroups, standaloneRoutines } = useMemo(() => {
    const byProgram = new Map<string, CalculatedRoutine[]>();
    const standalone: CalculatedRoutine[] = [];
    for (const r of calculatedRoutines) {
      if (r.programId) {
        const arr = byProgram.get(r.programId);
        if (arr) arr.push(r); else byProgram.set(r.programId, [r]);
      } else {
        standalone.push(r);
      }
    }
    // Days sort by user-chosen order; those without one fall back to creation order so legacy programs stay stable.
    for (const arr of byProgram.values()) {
      arr.sort((a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER) ||
        a.createdAt.getTime() - b.createdAt.getTime()
      );
    }
    const rank: Record<Program['status'], number> = { active: 0, paused: 1, archived: 2 };
    const groups = programs
      .map(p => ({ program: p, days: byProgram.get(p.id) ?? [] }))
      .filter(g => g.days.length > 0)
      .sort((a, b) =>
        rank[a.program.status] - rank[b.program.status] ||
        b.program.createdAt.getTime() - a.program.createdAt.getTime()
      );
    return { programGroups: groups, standaloneRoutines: standalone };
  }, [calculatedRoutines, programs]);

  // "Up Next" = the same routine the home dashboard surfaces, via the shared resolver so the two screens agree.
  const upNextRoutine = useMemo(
    () => getUpNextRoutine(calculatedRoutines, programs, upNextPointerId),
    [calculatedRoutines, programs, upNextPointerId]
  );


  const handleDeleteRoutine = useCallback((routineId: string, routineName: string) => {
    showAlert({
      title: 'Delete Routine',
      message: `Are you sure you want to delete "${routineName}"?`,
      type: 'confirm',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await storageService.deleteRoutine(routineId);
            await loadData();
          },
        },
      ],
    });
  }, [loadData, showAlert]);

  const handleToggleActive = useCallback(async (routine: Routine) => {
    const isCurrentlyActive = routine.isActive !== false;
    const updated: Routine = {
      ...routine,
      isActive: !isCurrentlyActive,
    };
    await storageService.saveRoutine(updated);
    await loadData();
  }, [loadData]);

  // Starting a program auto-pauses whatever was active.
  const handleStartProgram = useCallback(async (programId: string) => {
    await storageService.setActiveProgram(programId);
    await loadData();
  }, [loadData]);

  const handlePauseProgram = useCallback(async (programId: string) => {
    await storageService.setProgramStatus(programId, 'paused');
    await loadData();
  }, [loadData]);

  const handleArchiveProgram = useCallback(async (programId: string) => {
    await storageService.setProgramStatus(programId, 'archived');
    await loadData();
  }, [loadData]);

  const handleDeleteProgram = useCallback((program: Program) => {
    showAlert({
      title: `Delete ${program.name}?`,
      message: `This permanently deletes the program and all ${program.days} of its day${program.days === 1 ? '' : 's'}. This can't be undone.`,
      type: 'confirm',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await storageService.deleteProgram(program.id);
            await loadData();
          },
        },
      ],
    });
  }, [loadData, showAlert]);

  const handleMoveDay = useCallback(async (programId: string, dayIds: string[], index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= dayIds.length) return;
    const next = [...dayIds];
    [next[index], next[target]] = [next[target], next[index]];
    await storageService.reorderProgramDays(programId, next);
    await loadData();
  }, [loadData]);

  const toggleProgramExpanded = useCallback((programId: string) => {
    setExpandedProgramId(prev => (prev === programId ? null : programId));
  }, []);

  const openRenameProgram = useCallback((program: Program) => {
    setRenamingProgram(program);
    setRenameText(program.name);
  }, []);

  const handleRenameSave = useCallback(async () => {
    const name = renameText.trim();
    if (renamingProgram && name && name !== renamingProgram.name) {
      await storageService.saveProgram({ ...renamingProgram, name });
      await loadData();
    }
    setRenamingProgram(null);
  }, [renamingProgram, renameText, loadData]);

  const handleCreateRoutine = useCallback(() => {
    setEditingRoutine(null);
    setAddDayProgramId(null);
    setShowRoutineEditor(true);
  }, []);

  const handleEditRoutine = useCallback((routine: Routine) => {
    setEditingRoutine(routine);
    setAddDayProgramId(null);
    setShowRoutineEditor(true);
  }, []);

  const handleAddDay = useCallback((programId: string) => {
    setEditingRoutine(null);
    setAddDayProgramId(programId);
    setShowRoutineEditor(true);
  }, []);

  const handleRoutineEditorClose = useCallback(() => {
    setShowRoutineEditor(false);
    setEditingRoutine(null);
    setAddDayProgramId(null);
  }, []);

  const handleRoutineEditorSave = useCallback(async () => {
    await loadData();
  }, [loadData]);

  const handleStartWorkout = useCallback(async (routine: CalculatedRoutine) => {
    setPendingRoutine(routine);
    router.push('/workout');
  }, [router]);

  const toggleRoutineExpanded = useCallback((routineId: string) => {
    setExpandedRoutineId(prev => prev === routineId ? null : routineId);
  }, []);

  const getProgressionIcon = (progression: 'increase' | 'maintain' | 'decrease') => {
    switch (progression) {
      case 'increase': return 'caret-up';
      case 'decrease': return 'caret-down';
      default: return 'remove-outline';
    }
  };

  // How an exercise reads against the program's own prescription (not est 1RM).
  const adherenceMeta = (status: AdherenceStatus): { label: string; color: string } => {
    switch (status) {
      case 'improving': return { label: 'Improving', color: trend.up };
      case 'easing': return { label: 'Easing back', color: trend.down };
      case 'holding': return { label: 'On track', color: currentTheme.colors.text + '70' };
      default: return { label: 'Not started', color: currentTheme.colors.text + '40' };
    }
  };

  const renderRoutineCard = (routine: CalculatedRoutine, isUpNext = false) => {
    const isExpanded = expandedRoutineId === routine.id;
    const isActive = routine.isActive !== false;
    const highlight = isUpNext && isActive;
    const muscleGroups = muscleGroupsByRoutine.get(routine.id) ?? getMuscleGroups(routine);
    const exerciseCount = routine.exercises?.length || 0;

    return (
      <TouchableOpacity
        key={routine.id}
        style={[styles.routineCard, sx.card, statusFrame(accent, highlight ? 'full' : 'soft'), !highlight && sx.quiet]}
        onPress={() => toggleRoutineExpanded(routine.id)}
        activeOpacity={0.75}
      >
        <RNView style={styles.cardContent}>
          <RNView style={styles.cardInfo}>
            {highlight ? <StatusTag tag="Up next" /> : null}
            <RNView style={styles.routineNameRow}>
              <StatusFontContext.Provider value={true}>
                <Text variant="body" weight="bold" tone="primary" numberOfLines={1} style={[sx.flexShrink, !isActive && sx.dim]}>
                  {routine.name.toUpperCase()}
                </Text>
              </StatusFontContext.Provider>
              {!isActive && <Ionicons name="moon" size={12} color={currentTheme.colors.text + '66'} />}
            </RNView>
            <Text variant="meta" tone="secondary" numberOfLines={1}>
              {exerciseCount} exercise{exerciseCount !== 1 ? 's' : ''}
              {muscleGroups.length > 0 && ` · ${muscleGroups.join(', ')}`}
            </Text>
            {routine.lastUsed && (
              <Text variant="meta" tone="muted">
                Last run {formatRelativeDate(routine.lastUsed)}
              </Text>
            )}
          </RNView>

          <StatusButton
            title="Start"
            size="small"
            variant={highlight ? 'primary' : 'secondary'}
            icon="caret-forward"
            disabled={!isActive}
            onPress={() => handleStartWorkout(routine)}
          />
        </RNView>

        {!isExpanded && (
          <RNView style={styles.expandHint}>
            <Ionicons name="caret-down" size={12} color={accent + '80'} />
          </RNView>
        )}

        {isExpanded && (
          <RNView style={styles.expandedContent}>
            {routine.exercises?.length > 0 && (
              <RNView style={[sx.exList, { borderTopColor: accent + '33' }]}>
                {routine.exercises.map((exercise, index) => {
                  // Judged against the program's own prescription (rep bonuses, working weight), not est 1RM.
                  const adherence = adherenceMeta(getExerciseAdherenceStatus(exercise));
                  return (
                    <RNView
                      key={`${exercise.exerciseId}-${index}`}
                      style={[sx.exRow, index > 0 && { borderTopColor: accent + '1F', borderTopWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' }]}
                    >
                      <RNView style={layout.flex1}>
                        <Text variant="body" weight="medium" tone="primary" numberOfLines={1}>
                          {exercise.exerciseName}
                        </Text>
                        <Text variant="meta" tone="muted">
                          {exercise.sets?.length || 0} × {exercise.sets?.[0]?.reps || 0}
                          {'  '}
                          <Text variant="meta" weight="bold" style={{ color: adherence.color }}>
                            {adherence.label.toUpperCase()}
                          </Text>
                        </Text>
                      </RNView>
                      {exercise.workingWeight > 0 ? (
                        <RNView style={sx.weight}>
                          <StatusFontContext.Provider value={true}>
                            <Text variant="body" weight="bold" tone="primary" style={sx.tabular}>
                              {exercise.workingWeight}
                              <Text variant="meta" tone="muted"> {exercise.unit}</Text>
                            </Text>
                          </StatusFontContext.Provider>
                          <Ionicons
                            name={getProgressionIcon(exercise.progression)}
                            size={12}
                            color={getProgressionColor(exercise.progression, currentTheme.colors.text + '60')}
                          />
                        </RNView>
                      ) : (
                        <Text variant="meta" tone="faint">—</Text>
                      )}
                    </RNView>
                  );
                })}
              </RNView>
            )}

            <RNView style={sx.cardActions}>
              <StatusButton title="Edit" size="small" variant="secondary" icon="options-outline" onPress={() => handleEditRoutine(routine)} />
              <StatusButton
                title={isActive ? 'Pause' : 'Resume'}
                size="small"
                variant="secondary"
                icon={isActive ? 'moon-outline' : 'sunny-outline'}
                onPress={() => handleToggleActive(routine)}
              />
              <StatusButton title="Remove" size="small" variant="secondary" icon="close" color={DANGER} onPress={() => handleDeleteRoutine(routine.id, routine.name)} />
            </RNView>
          </RNView>
        )}
      </TouchableOpacity>
    );
  };

  const accent = statusAccent(currentTheme);

  return (
    <ScreenBackground>
    <SafeAreaView style={layout.flex1}>
      <RNView style={styles.header}>
        <Text variant="screenTitle" weight="bold" tone="primary">
          Routines
        </Text>
        <RNView style={styles.headerActions}>
          <IconButton icon="sparkles" onPress={() => setShowRoutineGenerator(true)} iconColor={currentTheme.colors.primary} />
          <IconButton icon="add" onPress={handleCreateRoutine} />
        </RNView>
      </RNView>

      <ScrollView
        style={layout.flex1}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={currentTheme.colors.primary} />}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="interactive"
      >
        {routines.length > 0 ? (
          <>
            <NavRow label="View progress" icon="stats-chart" variant="card" onPress={() => setShowRoutineProgress(true)} />

            {/* Programs — grouped day-routines; exactly one is active at a time */}
            {programGroups.map(({ program, days }) => {
              const isActiveProgram = program.status === 'active';
              const isReordering = reorderingProgramId === program.id;
              const isExpanded = isActiveProgram || expandedProgramId === program.id || isReordering;
              const dayIds = days.map(d => d.id);
              const statusColor = isActiveProgram
                ? '#34C759'
                : currentTheme.colors.text + (program.status === 'paused' ? '80' : '50');
              const statusLabel = isActiveProgram ? 'Active' : program.status === 'paused' ? 'Paused' : 'Archived';
              // Cycle progress counts days actually trained this cycle (not merely flipped past); the up-next day is excluded from the done count even if trained earlier.
              const completedThisCycle = isActiveProgram
                ? days.filter(d => d.id !== upNextRoutine?.id && isDayCompletedThisCycle(d, cycleStartedAt)).length
                : 0;
              // Program-level lift momentum, summarized once above the day list. Adherence (not est 1RM) so the bar agrees with each exercise row.
              const programExercises = new Map<string, typeof days[number]['exercises'][number]>();
              for (const d of days) {
                for (const e of d.exercises ?? []) {
                  const existing = programExercises.get(e.exerciseId);
                  // Keep the logged instance so a lift trained on one day isn't shown as "new" because another day hasn't run.
                  if (!existing || (!existing.lastPerformed && e.lastPerformed)) {
                    programExercises.set(e.exerciseId, e);
                  }
                }
              }
              const programStatuses = Array.from(programExercises.values()).map(getExerciseAdherenceStatus);
              const programImproving = programStatuses.filter(s => s === 'improving').length;
              const programHasTrend = programStatuses.some(s => s !== 'new');
              return (
                <StatusPanel key={program.id} title={isActiveProgram ? 'Active program' : statusLabel} strength={isActiveProgram ? 'full' : 'soft'} style={sx.program}>
                  <TouchableOpacity
                    style={styles.programHeader}
                    activeOpacity={isActiveProgram ? 1 : 0.7}
                    onPress={() => { if (!isActiveProgram) toggleProgramExpanded(program.id); }}
                  >
                    <RNView style={layout.flex1}>
                      <RNView style={styles.programTitleRow}>
                        <Text variant="title" weight="bold" tone="primary" numberOfLines={1} style={sx.flexShrink}>
                          {program.name}
                        </Text>
                      </RNView>
                      <Text variant="meta" tone="secondary">
                        {program.days} day{program.days === 1 ? '' : 's'}{program.source ? ` · ${program.source.program}` : ''}
                      </Text>
                      {isActiveProgram && days.length > 0 && (
                        <RNView style={styles.cycleRow}>
                          <RNView style={styles.cycleBar}>
                            {days.map((d, i) => (
                              <RNView
                                key={d.id}
                                style={[styles.cycleSegment, sx.cell, i < completedThisCycle ? { backgroundColor: accent, shadowColor: accent, shadowOpacity: statusGlow.bar, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } } : { backgroundColor: accent + '1F' }]}
                              />
                            ))}
                          </RNView>
                          <StatusFontContext.Provider value={true}>
                            <Text variant="meta" weight="bold" style={[sx.tabular, { color: accent }]}>
                              {completedThisCycle}/{days.length}
                            </Text>
                          </StatusFontContext.Provider>
                        </RNView>
                      )}
                    </RNView>
                    {!isActiveProgram && (
                      <Ionicons name={isExpanded ? 'caret-up' : 'caret-down'} size={16} color={accent} />
                    )}
                  </TouchableOpacity>

                  {/* Lift momentum — one adherence summary for the whole program, above the days. */}
                  {isExpanded && programHasTrend && (
                    <RNView style={styles.programMomentum}>
                      <RNView style={styles.momentumBar}>
                        {programStatuses.map((s, i) => {
                          const segColor = s === 'improving' ? trend.up
                            : s === 'easing' ? trend.down
                            : s === 'holding' ? currentTheme.colors.text + '40'
                            : currentTheme.colors.text + '15';
                          return <RNView key={i} style={[styles.momentumSeg, sx.cell, { backgroundColor: segColor }]} />;
                        })}
                      </RNView>
                      <StatusTag tag="Momentum">{programImproving} of {programStatuses.length} lifts improving</StatusTag>
                    </RNView>
                  )}

                  {isExpanded && isReordering && (
                    <RNView style={styles.timeline}>
                      {days.map((routine, idx) => (
                        <RNView key={routine.id} style={[styles.reorderRow, statusFrame(accent, 'soft')]}>
                          <Text weight="medium" style={[styles.reorderName, { color: currentTheme.colors.text }]} numberOfLines={1}>
                            {routine.name}
                          </Text>
                          <RNView style={styles.reorderControls}>
                            <TouchableOpacity
                              onPress={() => handleMoveDay(program.id, dayIds, idx, -1)}
                              disabled={idx === 0}
                              hitSlop={8}
                              style={[styles.reorderBtn, idx === 0 && styles.reorderBtnDisabled]}
                            >
                              <Ionicons name="chevron-up" size={20} color={currentTheme.colors.text} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => handleMoveDay(program.id, dayIds, idx, 1)}
                              disabled={idx === days.length - 1}
                              hitSlop={8}
                              style={[styles.reorderBtn, idx === days.length - 1 && styles.reorderBtnDisabled]}
                            >
                              <Ionicons name="chevron-down" size={20} color={currentTheme.colors.text} />
                            </TouchableOpacity>
                          </RNView>
                        </RNView>
                      ))}
                    </RNView>
                  )}

                  {/* Days — threaded onto a timeline spine so they read as one program */}
                  {isExpanded && !isReordering && (
                    <RNView style={styles.timeline}>
                      {days.map((routine, idx) => {
                        const isUpNext = isActiveProgram && upNextRoutine?.id === routine.id;
                        // Done only if actually trained this cycle; flipping the pointer past a day never marks it done.
                        const isCompleted = isActiveProgram && !isUpNext && isDayCompletedThisCycle(routine, cycleStartedAt);
                        const isFirst = idx === 0;
                        const isLast = idx === days.length - 1;
                        const dotBorder = isUpNext ? currentTheme.colors.primary : currentTheme.colors.text + '35';
                        const dotFill = isUpNext ? currentTheme.colors.primary : currentTheme.colors.surface;
                        const body = renderRoutineCard(routine, isUpNext);
                        return (
                          <RNView key={routine.id} style={styles.timelineRow}>
                            <RNView style={styles.spine}>
                              {!isFirst && <RNView style={[styles.spineLineTop, { backgroundColor: accent + '40' }]} />}
                              {!isLast && <RNView style={[styles.spineLineBottom, { backgroundColor: accent + '40' }]} />}
                              {isCompleted ? (
                                <RNView style={[sx.node, { backgroundColor: accent }]}>
                                  <Ionicons name="checkmark" size={11} color={readableInkOn(accent)} />
                                </RNView>
                              ) : (
                                <RNView style={[sx.node, isUpNext ? { backgroundColor: accent, shadowColor: accent, shadowOpacity: statusGlow.glyph, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } } : { borderWidth: 1.5, borderColor: accent + '66' }]} />
                              )}
                            </RNView>
                            <RNView style={layout.flex1}>{body}</RNView>
                          </RNView>
                        );
                      })}
                    </RNView>
                  )}

                  {isExpanded && !isReordering && (
                    <StatusButton title="Add day" size="small" variant="secondary" icon="add" onPress={() => handleAddDay(program.id)} style={sx.addDay} />
                  )}

                  {/* Program controls — below the day list so the days lead and management reads as a footer. */}
                  <RNView style={[styles.programActions, sx.programActions]}>
                    {isReordering ? (
                      <StatusButton title="Done" size="small" onPress={() => setReorderingProgramId(null)} />
                    ) : (
                      <>
                        {isActiveProgram ? (
                          <>
                            <StatusButton title="Pause" size="small" variant="secondary" onPress={() => handlePauseProgram(program.id)} />
                            <StatusButton title="Archive" size="small" variant="secondary" onPress={() => handleArchiveProgram(program.id)} />
                          </>
                        ) : (
                          <StatusButton title={program.status === 'archived' ? 'Restart' : 'Start'} size="small" onPress={() => handleStartProgram(program.id)} />
                        )}
                        {days.length > 1 && (
                          <StatusButton title="Reorder" size="small" variant="secondary" onPress={() => { setExpandedProgramId(program.id); setReorderingProgramId(program.id); }} />
                        )}
                        <StatusButton title="Rename" size="small" variant="secondary" onPress={() => openRenameProgram(program)} />
                        <StatusButton title="Delete" size="small" variant="secondary" color={DANGER} onPress={() => handleDeleteProgram(program)} />
                      </>
                    )}
                  </RNView>
                </StatusPanel>
              );
            })}

            {/* Loose routines not tied to a program */}
            {standaloneRoutines.length > 0 && (
              <RNView style={styles.section}>
                <SectionLabel style={sx.label}>My routines</SectionLabel>
                {standaloneRoutines.map((routine) => renderRoutineCard(routine))}
              </RNView>
            )}
          </>
        ) : (
          <RNView style={styles.emptyState}>
            <RNView style={[styles.emptyIcon]}>
              <Image
                source={require('@/assets/achievements/scroll.png')}
                style={{ width: 40, height: 40 }}
                resizeMode="contain"
              />
            </RNView>
            <Text variant="title" weight="bold" tone="primary" style={styles.emptyTitle}>
              No routines yet
            </Text>
            <Text variant="body" tone="secondary" style={styles.emptyText}>
              Generate a personalized program{'\n'}based on your goals
            </Text>
            <StatusButton title="Generate with AI" icon="sparkles" onPress={() => setShowRoutineGenerator(true)} style={styles.emptyButton} />
          </RNView>
        )}
      </ScrollView>

      <RoutineEditorModal
        visible={showRoutineEditor}
        routine={editingRoutine}
        programId={addDayProgramId}
        onClose={handleRoutineEditorClose}
        onSave={handleRoutineEditorSave}
      />

      <RoutineGeneratorModal
        visible={showRoutineGenerator}
        onClose={() => setShowRoutineGenerator(false)}
        onRoutinesCreated={() => {
          loadData();
        }}
      />

      <RoutineProgressModal
        visible={showRoutineProgress}
        onClose={() => {
          setShowRoutineProgress(false);
          loadData();
        }}
      />

      <Modal visible={!!renamingProgram} transparent animationType="fade" onRequestClose={() => setRenamingProgram(null)}>
        <RNView style={styles.renameOverlay}>
          <RNView style={[styles.renameCard, { backgroundColor: currentTheme.colors.surface }]}>
            <Text variant="emphasis" tone="primary" weight="semiBold" style={styles.renameTitle}>
              Rename program
            </Text>
            <TextInput
              style={[styles.renameInput, { color: currentTheme.colors.text, borderColor: currentTheme.colors.border, fontWeight: '400' }]}
              value={renameText}
              onChangeText={setRenameText}
              placeholder="Program name"
              placeholderTextColor={currentTheme.colors.text + '50'}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              maxLength={60}
              onSubmitEditing={handleRenameSave}
            />
            <RNView style={styles.renameButtons}>
              <TouchableOpacity style={styles.renameCancel} onPress={() => setRenamingProgram(null)} activeOpacity={0.7}>
                <Text weight="medium" style={[styles.renameCancelText, { color: currentTheme.colors.text + '99' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.renameSave, { backgroundColor: currentTheme.colors.primary }]} onPress={handleRenameSave} activeOpacity={0.85}>
                <Text weight="semiBold" style={[styles.renameSaveText]}>Save</Text>
              </TouchableOpacity>
            </RNView>
          </RNView>
        </RNView>
      </Modal>
    </SafeAreaView>
    </ScreenBackground>
  );
}

const DANGER = '#FF453A';

// Status-window overrides layered on the shared notes-screen styles.
const sx = StyleSheet.create({
  card: { borderRadius: 6, marginBottom: 8 },
  quiet: { shadowOpacity: 0, backgroundColor: 'transparent' },
  dim: { opacity: 0.5 },
  flexShrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
  exList: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 10 },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  weight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  program: { marginBottom: 8 },
  cell: { borderRadius: 1 },
  node: { width: 14, height: 14, borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 16 },
  addDay: { alignSelf: 'flex-start', marginTop: 4 },
  programActions: { flexWrap: 'wrap', gap: 8 },
});
