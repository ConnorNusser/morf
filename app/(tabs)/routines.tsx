import Button from '@/components/Button';
import Card from '@/components/Card';
import { useAlert } from '@/components/CustomAlert';
import IconButton from '@/components/IconButton';
import { Text, useInk } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import NavRow from '@/components/ui/NavRow';
import ScreenBackground from '@/components/ui/ScreenBackground';
import SectionLabel from '@/components/ui/SectionLabel';
import SoftBar from '@/components/ui/SoftBar';
import ActionSheet, { type SheetAction } from '@/components/workout/ActionSheet';
import RoutineEditorModal from '@/components/workout/RoutineEditorModal';
import RoutineGeneratorModal from '@/components/workout/RoutineGeneratorModal';
import RoutineProgressModal from '@/components/workout/RoutineProgressModal';
import RoutineRow from '@/components/workout/RoutineRow';
import { useTheme } from '@/contexts/ThemeContext';
import { useUser } from '@/contexts/UserContext';
import { storageService } from '@/lib/storage/storage';
import { plural } from '@/lib/ui/plural';
import { statusAccent, surface } from '@/lib/ui/status';
import { layout } from '@/lib/ui/styles';
import { danger, radius, screenGutter, scrollBottom, space } from '@/lib/ui/tokens';
import { type } from '@/lib/ui/typography';
import { getUpNextRoutine, isDayCompletedThisCycle } from '@/lib/workout/activeRoutine';
import { loadExerciseRecords } from '@/lib/workout/exerciseRecordsStore';
import { setPendingRoutine } from '@/lib/workout/pendingRoutine';
import { calculateAllRoutines } from '@/lib/workout/progressiveOverload';
import { CalculatedRoutine, ExerciseRecord, LoggedWorkout, Program, Routine, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View as RNView,
} from 'react-native';

interface ProgramGroup {
  program: Program;
  days: CalculatedRoutine[];
}

const startLabel = (program: Program) => (program.status === 'archived' ? 'Restart program' : 'Start program');

export default function RoutinesScreen() {
  const { currentTheme } = useTheme();
  const ink = useInk();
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
      title: 'Delete routine?',
      message: `This permanently deletes "${routineName}".`,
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
      message: `This permanently deletes the program and its ${plural(program.days, 'day')}. This can't be undone.`,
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

  // Program whose "..." menu is open (by id so reloads never go stale).
  const [menuProgramId, setMenuProgramId] = useState<string | null>(null);
  const menuGroup = programGroups.find(g => g.program.id === menuProgramId);

  const programActions = ({ program, days }: ProgramGroup): SheetAction[] => {
    const active = program.status === 'active';
    const actions: SheetAction[] = [];
    if (!active) {
      actions.push({ icon: 'play-outline', label: startLabel(program), onPress: () => handleStartProgram(program.id) });
    }
    actions.push({ icon: 'add', label: 'Add day', opensModal: true, onPress: () => handleAddDay(program.id) });
    if (days.length > 1) {
      actions.push({ icon: 'swap-vertical', label: 'Reorder days', onPress: () => setReorderingProgramId(program.id) });
    }
    actions.push({ icon: 'pencil-outline', label: 'Rename', opensModal: true, onPress: () => openRenameProgram(program) });
    if (active) {
      actions.push(
        { icon: 'pause-outline', label: 'Pause program', onPress: () => handlePauseProgram(program.id) },
        { icon: 'archive-outline', label: 'Archive program', onPress: () => handleArchiveProgram(program.id) },
      );
    }
    actions.push({ icon: 'trash-outline', label: 'Delete program', destructive: true, onPress: () => handleDeleteProgram(program) });
    return actions;
  };

  const renderRoutine = (routine: CalculatedRoutine, index: number, inActiveProgram = false) => {
    const upNext = upNextRoutine?.id === routine.id;
    return (
      <RoutineRow
        key={routine.id}
        routine={routine}
        separator={index > 0}
        upNext={upNext}
        // Done only if actually trained this cycle; flipping the pointer past a day never marks it done.
        done={inActiveProgram && !upNext && isDayCompletedThisCycle(routine, cycleStartedAt)}
        expanded={expandedRoutineId === routine.id}
        onToggle={() => toggleRoutineExpanded(routine.id)}
        onStart={() => handleStartWorkout(routine)}
      >
        <RNView style={styles.rowActions}>
          <Button title="Edit" size="small" variant="secondary" onPress={() => handleEditRoutine(routine)} style={styles.rowAction} />
          <Button
            title={routine.isActive !== false ? 'Pause' : 'Resume'}
            size="small"
            variant="secondary"
            onPress={() => handleToggleActive(routine)}
            style={styles.rowAction}
          />
          <Button
            title="Delete"
            size="small"
            variant="secondary"
            onPress={() => handleDeleteRoutine(routine.id, routine.name)}
            style={styles.rowAction}
            textStyle={styles.deleteText}
          />
        </RNView>
      </RoutineRow>
    );
  };

  const renderReorder = ({ program, days }: ProgramGroup) => {
    const dayIds = days.map(d => d.id);
    return (
      <>
        {days.map((routine, idx) => (
          <RNView key={routine.id} style={styles.reorderRow}>
            <Text variant="body" weight="medium" tone="primary" style={layout.flex1} numberOfLines={1}>{routine.name}</Text>
            <IconButton icon="chevron-up" disabled={idx === 0} onPress={() => handleMoveDay(program.id, dayIds, idx, -1)} />
            <IconButton icon="chevron-down" disabled={idx === days.length - 1} onPress={() => handleMoveDay(program.id, dayIds, idx, 1)} />
          </RNView>
        ))}
        <Button title="Done" variant="secondary" onPress={() => setReorderingProgramId(null)} style={styles.blockButton} />
      </>
    );
  };

  const renderProgram = (group: ProgramGroup) => {
    const { program, days } = group;
    const isActive = program.status === 'active';
    const isReordering = reorderingProgramId === program.id;
    const isExpanded = isActive || expandedProgramId === program.id || isReordering;
    // Counts days actually trained this cycle; the up-next day is excluded even if trained earlier.
    const done = isActive
      ? days.filter(d => d.id !== upNextRoutine?.id && isDayCompletedThisCycle(d, cycleStartedAt)).length
      : 0;
    const meta = isActive
      ? `${done} of ${plural(days.length, 'day')} done this cycle`
      : `${program.status === 'paused' ? 'Paused' : 'Archived'} · ${plural(days.length, 'day')}`;

    return (
      <RNView key={program.id} style={styles.section}>
        <RNView style={styles.programHeader}>
          <TouchableOpacity
            style={styles.programTitle}
            activeOpacity={0.7}
            disabled={isActive}
            onPress={() => toggleProgramExpanded(program.id)}
          >
            <RNView style={layout.flex1}>
              <Text variant={isActive ? 'title' : 'body'} weight="semiBold" tone="primary" numberOfLines={2}>{program.name}</Text>
              <Text variant="meta" tone="muted">{meta}</Text>
            </RNView>
            {!isActive && <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={ink.faint} />}
          </TouchableOpacity>
          <IconButton icon="ellipsis-horizontal" onPress={() => setMenuProgramId(program.id)} />
        </RNView>

        {isActive && <SoftBar progress={days.length ? done / days.length : 0} color={statusAccent(currentTheme)} style={styles.cycleBar} />}

        {isExpanded && (
          <Card style={styles.list}>
            {isReordering ? renderReorder(group) : days.map((d, i) => renderRoutine(d, i, isActive))}
            {!isActive && !isReordering && (
              <Button title={startLabel(program)} variant="secondary" onPress={() => handleStartProgram(program.id)} style={styles.blockButton} />
            )}
          </Card>
        )}
      </RNView>
    );
  };

  return (
    <ScreenBackground>
    <SafeAreaView style={layout.flex1}>
      <RNView style={styles.header}>
        <Text variant="screenTitle" weight="bold" tone="primary">
          Routines
        </Text>
        <RNView style={styles.headerActions}>
          <IconButton icon="sparkles-outline" onPress={() => setShowRoutineGenerator(true)} />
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
            {/* The active program sorts first; exactly one is active at a time. */}
            {programGroups.map(renderProgram)}

            {standaloneRoutines.length > 0 && (
              <RNView style={styles.section}>
                <SectionLabel>My routines</SectionLabel>
                <Card style={styles.list}>{standaloneRoutines.map((r, i) => renderRoutine(r, i))}</Card>
              </RNView>
            )}

            <NavRow label="View progress" onPress={() => setShowRoutineProgress(true)} />
          </>
        ) : (
          <EmptyState
            art={require('@/assets/achievements/scroll.png')}
            title="No routines yet"
            subtitle="Generate a program that fits your goal, or tap + to build your own."
            cta={{ label: 'Generate a program', onPress: () => setShowRoutineGenerator(true) }}
          />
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

      <ActionSheet
        visible={!!menuGroup}
        title={menuGroup?.program.name ?? ''}
        subtitle={menuGroup?.program.source ? `Based on ${menuGroup.program.source.program}` : undefined}
        actions={menuGroup ? programActions(menuGroup) : []}
        onClose={() => setMenuProgramId(null)}
      />

      <Modal visible={!!renamingProgram} transparent animationType="fade" onRequestClose={() => setRenamingProgram(null)}>
        <KeyboardAvoidingView style={styles.renameOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <RNView style={[styles.renameCard, { backgroundColor: currentTheme.colors.surface }]}>
            <Text variant="title" tone="primary" weight="semiBold">Rename program</Text>
            <TextInput
              style={[styles.renameInput, { color: ink.primary }]}
              value={renameText}
              onChangeText={setRenameText}
              placeholder="Program name"
              placeholderTextColor={ink.faint}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              maxLength={60}
              onSubmitEditing={handleRenameSave}
            />
            <RNView style={styles.rowActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setRenamingProgram(null)} style={styles.rowAction} />
              <Button title="Save" onPress={handleRenameSave} style={styles.rowAction} />
            </RNView>
          </RNView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: screenGutter,
    paddingTop: space.sm,
    paddingBottom: space.lg,
  },
  headerActions: { flexDirection: 'row', gap: space.sm },
  scrollContent: { paddingHorizontal: screenGutter, paddingBottom: scrollBottom },
  section: { marginBottom: space.section },
  programHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  programTitle: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md },
  cycleBar: { marginTop: space.md },
  // Rows bring their own vertical padding.
  list: { paddingVertical: space.xs, marginTop: space.md, marginBottom: 0 },
  blockButton: { marginVertical: space.sm },
  rowActions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  rowAction: { flex: 1, minHeight: 44 },
  deleteText: { color: danger },
  reorderRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56 },
  renameOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: screenGutter,
  },
  renameCard: { borderRadius: radius.card, padding: space.xl, gap: space.lg },
  renameInput: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    backgroundColor: surface.raised,
    fontSize: type.body,
  },
});
