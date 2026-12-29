// Pending-set preview below the composer: a "Reading…" skeleton while typing, resolving to a plain card of what will be added. Local parse first (no tokens while typing).
import { Text, useInk } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import { useTheme } from '@/contexts/ThemeContext';
import playHapticFeedback from '@/lib/utils/haptic';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import { matchExerciseByName, parseFollowUpSets } from '@/lib/workout/localWorkoutParser';
import { ParsedSet, workoutTextParser } from '@/lib/workout/workoutTextParser';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, TouchableOpacity, View as RNView } from 'react-native';

const PAUSE_MS = 500;

interface PredictiveCardProps {
  text: string;
  weightUnit: WeightUnit;
  onCommit: () => void;
  /** Last exercise in the workout — a numbers-only line ("155x6") previews as more sets for it. */
  lastExercise?: { name: string; exerciseId?: string; sets: ParsedSet[] };
}

interface PreviewLine {
  name: string;
  summary?: string; // set summary; absent = a recognized exercise to add (no sets yet)
}

const summarize = (sets: ParsedSet[], unit: WeightUnit) =>
  sets.map((s: ParsedSet) => (s.weight > 0 ? `${s.weight} ${unit} × ${s.reps}` : `${s.reps} reps`)).join(',  ');

function toLines(parsed: { exercises: { name: string; matchedExerciseId?: string; sets: ParsedSet[] }[] }, unit: WeightUnit): PreviewLine[] {
  return parsed.exercises
    // Drop 0×0 sets: the AI sometimes guesses a name from a fragment and returns one, which would render as a blank.
    .map(ex => ({ ...ex, sets: ex.sets.filter(s => s.reps > 0) }))
    .filter(ex => ex.sets.length > 0)
    .map(ex => ({
      name: ex.matchedExerciseId ? getCatalogExercise(ex.matchedExerciseId)?.name || ex.name : ex.name,
      summary: summarize(ex.sets, unit),
    }));
}

// Local parse is "good enough" only if it recognized the exercise with real sets; otherwise let the AI interpret it (e.g. abbreviations like "DL").
function localIsReasonable(parsed: { exercises: { matchedExerciseId?: string; sets: ParsedSet[] }[] }): boolean {
  return parsed.exercises.length > 0 &&
    parsed.exercises.every(ex => !!ex.matchedExerciseId && ex.sets.length > 0 && ex.sets.every(s => s.reps > 0));
}

export default function PredictiveCard({ text, weightUnit, onCommit, lastExercise }: PredictiveCardProps) {
  const { currentTheme } = useTheme();
  const { colors } = currentTheme;
  const ink = useInk();
  const [lines, setLines] = useState<PreviewLine[]>([]);
  const [loading, setLoading] = useState(false);
  const pulse = useRef(new Animated.Value(0.5)).current;
  const reqId = useRef(0);

  useEffect(() => {
    if (!text.trim()) {
      setLines([]);
      setLoading(false);
      return;
    }
    setLoading(true); // typing → show the skeleton until we settle
    const id = ++reqId.current;
    const handle = setTimeout(async () => {
      const settle = (next: PreviewLine[]) => { if (id === reqId.current) { setLines(next); setLoading(false); } };
      const refine = (next: PreviewLine[]) => { if (id === reqId.current && next.length > 0) setLines(next); };

      // 0) Numbers only — more sets for the last exercise (mirrors commitText).
      const more = lastExercise ? parseFollowUpSets(text, weightUnit, lastExercise) : null;
      if (lastExercise && more) { settle([{ name: lastExercise.name, summary: summarize(more, weightUnit) }]); return; }

      const local = workoutTextParser.parseLocal(text, weightUnit);
      const localLines = toLines(local, weightUnit);
      const looksLikeSet = /\d/.test(text);
      const trimmed = text.trim();

      // 1) Local read sets — show now, refine names via AI in the background (never blanking what's shown).
      if (localLines.length > 0) {
        settle(localLines);
        if (!localIsReasonable(local)) {
          try { refine(toLines(await workoutTextParser.parseWorkoutText(text, weightUnit), weightUnit)); } catch { /* keep local */ }
        }
        return;
      }

      // 2) Looks like a set we couldn't read (e.g. "DL 225x5") — let the AI interpret it once.
      if (looksLikeSet) {
        try { settle(toLines(await workoutTextParser.parseWorkoutText(text, weightUnit), weightUnit)); }
        catch { settle([]); }
        return;
      }

      // 3) Name only, no sets — recognize the exercise so it can be added (sets autofill from last time); local match first, AI fallback for unknown names.
      const localId = matchExerciseByName(trimmed);
      if (localId) { settle([{ name: getCatalogExercise(localId)?.name || trimmed }]); return; }
      if (/[a-z]/i.test(trimmed) && trimmed.length >= 3) {
        try {
          const first = (await workoutTextParser.parseWorkoutText(text, weightUnit)).exercises[0];
          const nm = first ? (first.matchedExerciseId ? getCatalogExercise(first.matchedExerciseId)?.name || first.name : first.name) : null;
          settle(nm ? [{ name: nm }] : []);
        } catch { settle([]); }
        return;
      }
      settle([]);
    }, PAUSE_MS);
    return () => clearTimeout(handle);
  }, [text, weightUnit, lastExercise]);

  useEffect(() => {
    if (!loading) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 550, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [loading, pulse]);

  if (!text.trim()) return null;

  if (loading) {
    return (
      <RNView style={styles.wrap}>
        <RNView style={[styles.card, { backgroundColor: colors.surface }]}>
          <RNView style={styles.body}>
            <Animated.View style={[styles.barWide, { backgroundColor: ink.ghost, opacity: pulse }]} />
            <Animated.View style={[styles.barNarrow, { backgroundColor: ink.ghost, opacity: pulse }]} />
          </RNView>
          <Text variant="meta" tone="muted">Reading…</Text>
        </RNView>
      </RNView>
    );
  }

  if (lines.length === 0) return null;

  return (
    <RNView style={styles.wrap}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => { playHapticFeedback('medium', false); onCommit(); }}
        style={[styles.card, { backgroundColor: colors.surface }]}
      >
        <RNView style={styles.body}>
          {lines.map((line, i) => (
            <Text key={i} variant="body" tone="primary" numberOfLines={1}>
              {line.name}  <Text tone={line.summary ? 'secondary' : 'muted'}>{line.summary || 'Add exercise'}</Text>
            </Text>
          ))}
        </RNView>
        <RNView style={styles.addBtn}>
          <Ionicons name="add" size={20} color={ink.primary} />
        </RNView>
      </TouchableOpacity>
    </RNView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: screenGutter, paddingBottom: space.sm },
  // Opaque: it floats over the workout list.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    minHeight: 56,
  },
  body: { flex: 1, gap: space.xs, justifyContent: 'center' },
  barWide: { height: 10, borderRadius: radius.pill, width: '70%' },
  barNarrow: { height: 10, borderRadius: radius.pill, width: '45%' },
  addBtn: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: surface.raised },
});
