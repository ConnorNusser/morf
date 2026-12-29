// Editable workout draft (source of truth); check-off-first logging. Each
// exercise has an options menu (⋯ → sheet) for reordering and removal.
import { Text, useInk } from '@/components/Themed';
import ActionSheet, { type SheetAction } from '@/components/workout/ActionSheet';
import { useTheme } from '@/contexts/ThemeContext';
import { formatCompact } from '@/lib/gamification/careerStats';
import { plural } from '@/lib/ui/plural';
import { statusAccent, surface } from '@/lib/ui/status';
import { radius, screenGutter, space, tint } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { DraftExercise, DraftSet, WorkoutDraft, isTimedDraftExercise, totalSets, totalVolume } from '@/lib/workout/workoutDraft';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View as RNView } from 'react-native';

interface EditableWorkoutProps {
  draft: WorkoutDraft;
  weightUnit: WeightUnit;
  onEditField: (key: string, index: number, field: 'weight' | 'reps' | 'duration') => void;
  activeField?: { key: string; index: number; field: 'weight' | 'reps' | 'duration' } | null;
  onStartHold?: (key: string, index: number) => void;
  onAddSet: (key: string) => void;
  onAddWarmupSet?: (key: string) => void;
  onRemoveSet: (key: string, index: number) => void;
  onToggleDone: (key: string, index: number) => void;
  onRemoveExercise: (key: string) => void;
  onMoveExercise?: (key: string, dir: -1 | 1) => void;
  onMoveExerciseToEdge?: (key: string, edge: 'top' | 'bottom') => void;
  getPreviousSets?: (exerciseId?: string) => DraftSet[] | null;
  onScrollBeginDrag?: () => void;
  // Bottom padding so the last row can scroll clear of the floating composer dock.
  bottomInset?: number;
}

function fmtPrev(set: DraftSet): string {
  if (set.duration != null && set.duration > 0) return fmtHold(set.duration);
  const w = Number.isInteger(set.weight) ? String(set.weight) : String(parseFloat(set.weight.toFixed(2)));
  return set.weight > 0 ? `${w}×${set.reps}` : `×${set.reps}`; // bodyweight: ×12 (app-wide compact convention)
}

/** m:ss for hold durations. */
function fmtHold(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// One editable number: opens the custom number pad on tap (no OS keyboard).
// Open sets sit in a filled box; finished ones drop the box and recede.
function NumberField({ value, label, done, active, onPress, width }: {
  value: string | number;
  label: string;
  done: boolean;
  active: boolean;
  onPress: () => void;
  width: number;
}) {
  const accent = statusAccent(useTheme().currentTheme);
  return (
    <TouchableOpacity
      style={[styles.field, { width }, !done && styles.fieldOpen, active && { backgroundColor: tint(accent), borderColor: accent }]}
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
    >
      <Text variant="heading" weight={done ? 'medium' : 'bold'} tone={done ? 'secondary' : 'primary'} style={styles.number} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </TouchableOpacity>
  );
}

function SetRow({ exercise, set, index, prev, activeField, onEditField, onRemoveSet, onToggleDone, onStartHold }: {
  exercise: DraftExercise;
  set: DraftSet;
  index: number;
  prev?: DraftSet;
} & Pick<EditableWorkoutProps, 'activeField' | 'onEditField' | 'onRemoveSet' | 'onToggleDone' | 'onStartHold'>) {
  const accent = statusAccent(useTheme().currentTheme);
  const ink = useInk();
  const done = !!set.done;
  const n = index + 1;
  const field = (name: 'weight' | 'reps' | 'duration') => ({
    done,
    active: activeField?.key === exercise.key && activeField.index === index && activeField.field === name,
    onPress: () => onEditField(exercise.key, index, name),
  });

  return (
    <RNView style={styles.setRow}>
      <TouchableOpacity
        style={styles.checkCol}
        hitSlop={{ left: screenGutter, top: 2, bottom: 2 }}
        onPress={() => { playHapticFeedback('light', false); onToggleDone(exercise.key, index); }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={`Set ${n} done`}
      >
        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={32} color={done ? accent : ink.faint} />
      </TouchableOpacity>

      {isTimedDraftExercise(exercise) ? (
        <RNView style={styles.timeCol}>
          <NumberField label={`Set ${n} time`} value={fmtHold(set.duration ?? 0)} width={TIME_W} {...field('duration')} />
          {onStartHold && !done && (
            <TouchableOpacity
              style={styles.holdBtn}
              onPress={() => { playHapticFeedback('medium', false); onStartHold(exercise.key, index); }}
              accessibilityRole="button"
              accessibilityLabel={`Start hold timer for set ${n}`}
            >
              <Ionicons name="play" size={20} color={ink.primary} />
            </TouchableOpacity>
          )}
        </RNView>
      ) : (
        <>
          <NumberField label={`Set ${n} weight`} value={set.weight} width={WEIGHT_W} {...field('weight')} />
          <NumberField label={`Set ${n} reps`} value={set.reps} width={REPS_W} {...field('reps')} />
        </>
      )}

      <Text variant="meta" tone="muted" numberOfLines={1} style={styles.prevCol}>
        {set.isWarmup ? 'Warm-up' : prev ? fmtPrev(prev) : ''}
      </Text>

      <TouchableOpacity
        style={styles.removeCol}
        hitSlop={{ right: screenGutter }}
        onPress={() => { playHapticFeedback('light', false); onRemoveSet(exercise.key, index); }}
        accessibilityRole="button"
        accessibilityLabel={`Remove set ${n}`}
      >
        <Ionicons name="close" size={18} color={ink.faint} />
      </TouchableOpacity>
    </RNView>
  );
}

function ExerciseSection({ exercise, weightUnit, previous, onAddSet, onOpenMenu, ...row }: {
  exercise: DraftExercise;
  weightUnit: WeightUnit;
  previous: DraftSet[] | null;
  onOpenMenu: (key: string) => void;
} & Pick<EditableWorkoutProps, 'onAddSet' | 'activeField' | 'onEditField' | 'onRemoveSet' | 'onToggleDone' | 'onStartHold'>) {
  const ink = useInk();
  const name = exercise.name || 'Unnamed exercise';

  return (
    <RNView style={styles.section}>
      <RNView style={styles.exHeader}>
        <Text variant="title" tone="primary" weight="semiBold" style={styles.exName} numberOfLines={2}>
          {name}
        </Text>
        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => { playHapticFeedback('light', false); onOpenMenu(exercise.key); }}
          accessibilityRole="button"
          accessibilityLabel={`Options for ${name}`}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={ink.secondary} />
        </TouchableOpacity>
      </RNView>

      <RNView style={styles.colHeader}>
        <RNView style={styles.checkSpacer} />
        {isTimedDraftExercise(exercise) ? (
          <RNView style={styles.timeCol}>
            <Text variant="meta" tone="muted" style={[styles.colLabel, { width: TIME_W }]}>Time</Text>
          </RNView>
        ) : (
          <>
            <Text variant="meta" tone="muted" style={[styles.colLabel, { width: WEIGHT_W }]}>{weightUnit}</Text>
            <Text variant="meta" tone="muted" style={[styles.colLabel, { width: REPS_W }]}>Reps</Text>
          </>
        )}
        {previous?.length ? <Text variant="meta" tone="muted" numberOfLines={1} style={styles.prevCol}>Last time</Text> : null}
      </RNView>

      {exercise.sets.map((set, i) => (
        <SetRow key={i} exercise={exercise} set={set} index={i} prev={previous?.[i]} {...row} />
      ))}

      <TouchableOpacity
        style={styles.addSet}
        onPress={() => { playHapticFeedback('light', false); onAddSet(exercise.key); }}
        activeOpacity={0.6}
        accessibilityRole="button"
      >
        <Ionicons name="add" size={20} color={ink.secondary} />
        <Text variant="body" weight="medium" tone="secondary">Add set</Text>
      </TouchableOpacity>
    </RNView>
  );
}

export default function EditableWorkout({ draft, weightUnit, onAddWarmupSet, onRemoveExercise, onMoveExercise, onMoveExerciseToEdge, getPreviousSets, onScrollBeginDrag, bottomInset, ...section }: EditableWorkoutProps) {
  // Which exercise's options sheet is open (by key so draft updates never go stale).
  const [menuKey, setMenuKey] = useState<string | null>(null);

  if (draft.length === 0) return null;

  const sets = totalSets(draft);
  const done = draft.reduce((n, ex) => n + ex.sets.filter(s => s.done).length, 0);
  const volume = totalVolume(draft, weightUnit);

  const menuIndex = draft.findIndex(ex => ex.key === menuKey);
  const menuExercise = menuIndex >= 0 ? draft[menuIndex] : null;

  const actions: SheetAction[] = [];
  if (menuExercise) {
    const { key } = menuExercise;
    const isFirst = menuIndex === 0;
    const isLast = menuIndex === draft.length - 1;
    if (onAddWarmupSet) {
      actions.push({ icon: 'flame-outline', label: 'Add warm-up set', onPress: () => onAddWarmupSet(key) });
    }
    if (draft.length > 1 && onMoveExercise) {
      actions.push(
        { icon: 'arrow-up', label: 'Move up', disabled: isFirst, onPress: () => onMoveExercise(key, -1) },
        { icon: 'arrow-down', label: 'Move down', disabled: isLast, onPress: () => onMoveExercise(key, 1) },
      );
    }
    if (draft.length > 2 && onMoveExerciseToEdge) {
      actions.push(
        { icon: 'arrow-up-circle-outline', label: 'Move to top', disabled: isFirst, onPress: () => onMoveExerciseToEdge(key, 'top') },
        { icon: 'arrow-down-circle-outline', label: 'Move to bottom', disabled: isLast, onPress: () => onMoveExerciseToEdge(key, 'bottom') },
      );
    }
    actions.push({ icon: 'trash-outline', label: 'Remove exercise', destructive: true, onPress: () => onRemoveExercise(key) });
  }

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, bottomInset != null && { paddingBottom: bottomInset }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onScrollBeginDrag={onScrollBeginDrag} showsVerticalScrollIndicator>
        <Text variant="meta" tone="muted" style={styles.summary}>
          {done} of {plural(sets, 'set')} done
          {volume > 0 ? ` · ${formatCompact(volume)} ${weightUnit}` : ''}
        </Text>

        {draft.map(ex => (
          <ExerciseSection
            key={ex.key}
            exercise={ex}
            previous={getPreviousSets?.(ex.exerciseId) ?? null}
            weightUnit={weightUnit}
            onOpenMenu={setMenuKey}
            {...section}
          />
        ))}
      </ScrollView>

      <ActionSheet
        visible={menuExercise != null}
        title={menuExercise?.name || 'Unnamed exercise'}
        subtitle={plural(menuExercise?.sets.length ?? 0, 'set')}
        actions={actions}
        onClose={() => setMenuKey(null)}
      />
    </>
  );
}

// Set grid. Every control is 44pt or taller; the columns fit a 375pt screen.
const TAP = 44;
const WEIGHT_W = 78;
const REPS_W = 62;
const TIME_COL_W = WEIGHT_W + space.sm + REPS_W;
const TIME_W = TIME_COL_W - space.sm - TAP;
// The check icon is narrower than its tap area; pull it out to the gutter edge.
const CHECK_OUTDENT = -6;

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: screenGutter, paddingTop: space.xs, paddingBottom: space.section },
  summary: { marginBottom: space.lg },
  section: { marginBottom: space.section },
  exHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  exName: { flex: 1 },
  menuButton: { width: TAP, height: TAP, alignItems: 'flex-end', justifyContent: 'center' },

  colHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  colLabel: { textAlign: 'center' },
  checkSpacer: { width: TAP + CHECK_OUTDENT },

  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  checkCol: { width: TAP, height: TAP, marginLeft: CHECK_OUTDENT, alignItems: 'center', justifyContent: 'center' },
  timeCol: { width: TIME_COL_W, flexDirection: 'row', gap: space.sm },
  prevCol: { flex: 1, paddingLeft: space.xs, fontVariant: ['tabular-nums'] },
  removeCol: { width: 28, height: TAP, alignItems: 'flex-end', justifyContent: 'center' },

  field: { height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.control, borderWidth: 1.5, borderColor: 'transparent' },
  fieldOpen: { backgroundColor: surface.raised },
  number: { fontVariant: ['tabular-nums'] },
  holdBtn: { width: TAP, height: 48, borderRadius: radius.control, backgroundColor: surface.raised, alignItems: 'center', justifyContent: 'center' },

  addSet: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: TAP, alignSelf: 'flex-start', paddingRight: space.lg },
});
