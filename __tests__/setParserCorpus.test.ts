// Regression corpus for the offline (no-AI) set parser: real gym shorthand and voice-style
// phrases. Each case pins the resolved exercise id and the exact sets, so a parser change that
// regresses one shape fails loudly. Sets are written "WxR" (weight × reps), "kg" suffix for kg,
// "0xR" for bodyweight reps, "Ns" for timed holds.
import {
  parseWorkoutTextLocal,
  parseFollowUpSets,
  matchExerciseByName,
  exerciseUsageFromHistory,
  setExerciseUsage,
  _resetIndex,
} from '../lib/workout/localWorkoutParser';
import type { ParsedSet } from '../lib/workout/workoutTextParser';
import type { LoggedWorkout, WeightUnit } from '../types';

beforeEach(() => _resetIndex());

const fmt = (s: ParsedSet) =>
  s.duration != null ? `${s.duration}s` : `${s.weight}x${s.reps}${s.unit === 'kg' ? 'kg' : ''}`;

type Case = [input: string, id: string | null, sets: string];
type MultiCase = [input: string, expected: [id: string | null, sets: string][]];

function check(input: string, unit: WeightUnit = 'lbs') {
  const out = parseWorkoutTextLocal(input, unit);
  return out.exercises.map(ex => [ex.matchedExerciseId ?? null, ex.sets.map(fmt).join(',')]);
}

const BB_BENCH = 'bench-press-barbell';
const SQUAT = 'squat-barbell';

const singleLine: Case[] = [
  // weight x reps variants
  ['bench 135x8', BB_BENCH, '135x8'],
  ['Bench 135 x 8', BB_BENCH, '135x8'],
  ['bench 135×8', BB_BENCH, '135x8'],
  ['bench 135 x 8 x 3', BB_BENCH, '135x8,135x8,135x8'],
  ['bench 135x8x3', BB_BENCH, '135x8,135x8,135x8'],
  ['bench 135 times 8', BB_BENCH, '135x8'],
  ['bench 135x8, 155x6', BB_BENCH, '135x8,155x6'],
  ['bench 135x8 135x8 145x6', BB_BENCH, '135x8,135x8,145x6'],
  ['bench 135x8/145x6', BB_BENCH, '135x8,145x6'],
  ['bench 185x5 @8', BB_BENCH, '185x5'],
  ['bench 185x5 rpe 8.5', BB_BENCH, '185x5'],
  // sets x reps with the weight elsewhere
  ['bench 3x8 @ 135', BB_BENCH, '135x8,135x8,135x8'],
  ['bench 3x8 135', BB_BENCH, '135x8,135x8,135x8'],
  ['bench 3x8 at 135', BB_BENCH, '135x8,135x8,135x8'],
  ['squat 5x5 225', SQUAT, '225x5,225x5,225x5,225x5,225x5'],
  ['rdl 185 3x8', 'romanian-deadlift-barbell', '185x8,185x8,185x8'],
  ['incline db press 60 3x10', 'incline-bench-press-dumbbells', '60x10,60x10,60x10'],
  ['leg press 4 sets of 10 at 270', 'leg-press-machine', '270x10,270x10,270x10,270x10'],
  ['leg press 270 for 3 sets of 10', 'leg-press-machine', '270x10,270x10,270x10'],
  ['lat pulldown 3 sets of 12 with 120', 'lat-pulldown-cables', '120x12,120x12,120x12'],
  // "for" / reps words / units
  ['squat 225 for 5', SQUAT, '225x5'],
  ['squats 225lbs 5 reps', SQUAT, '225x5'],
  ['squat 225 lbs for 5 reps', SQUAT, '225x5'],
  ['lat pulldown 120 for 12', 'lat-pulldown-cables', '120x12'],
  ['bench 8 reps at 135', BB_BENCH, '135x8'],
  ['bench 135 pounds 8 reps', BB_BENCH, '135x8'],
  ['ohp 95x5,5,5', 'overhead-press-barbell', '95x5,95x5,95x5'],
  ['deadlift 315x5, 5, 4', 'deadlift-barbell', '315x5,315x5,315x4'],
  ['bench 135 8,8,6', BB_BENCH, '135x8,135x8,135x6'],
  // dumbbell "30s" = 30 lb bells followed by a rep list
  ['db curls 30s 12 10 8', 'bicep-curl-dumbbells', '30x12,30x10,30x8'],
  ['hammer curls 35s x 10', 'hammer-curl-dumbbells', '35x10'],
  // bodyweight
  ['pullups x10', 'pull-up-bodyweight', '0x10'],
  ['pull ups 10 8 6', 'pull-up-bodyweight', '0x10,0x8,0x6'],
  ['pull-ups 10, 8, 6', 'pull-up-bodyweight', '0x10,0x8,0x6'],
  ['chin-ups 3x8', 'chin-up-bodyweight', '0x8,0x8,0x8'],
  ['push ups 20', 'push-up-bodyweight', '0x20'],
  ['pushups 25 20 15', 'push-up-bodyweight', '0x25,0x20,0x15'],
  ['dips bw x 12', 'dip-bodyweight', '0x12'],
  ['dips 45x8', 'dip-bodyweight', '45x8'],
  // timed holds still read as durations
  ['plank 60s', 'plank-bodyweight', '60s'],
  ['plank 1:30', 'plank-bodyweight', '90s'],
  // voice: spelled-out numbers, filler words
  ['bench press one thirty five for eight', BB_BENCH, '135x8'],
  ['squat two twenty five for five', SQUAT, '225x5'],
  ['deadlift three fifteen for three', 'deadlift-barbell', '315x3'],
  ['bench one hundred and thirty five for eight', BB_BENCH, '135x8'],
  ['curls twenty five for twelve', 'bicep-curl-barbell', '25x12'],
  ['leg press three sets of ten at two seventy', 'leg-press-machine', '270x10,270x10,270x10'],
  ['did squats 225 for 5', SQUAT, '225x5'],
  ['just did bench 135 for 8', BB_BENCH, '135x8'],
  ['one arm row 70x10', 'single-arm-row-dumbbells', '70x10'],
  // kg
  ['squat 100kg x 5', SQUAT, '100x5kg'],
  ['deadlift 140 kg 3x5', 'deadlift-barbell', '140x5kg,140x5kg,140x5kg'],
  ['bench 80kg for 8', BB_BENCH, '80x8kg'],
  ['bench 80 kgs x 8', BB_BENCH, '80x8kg'],
  // typos
  ['bech 135x8', BB_BENCH, '135x8'],
  ['sqaut 225x5', SQUAT, '225x5'],
  ['squats 225x5', SQUAT, '225x5'],
  ['deadlfit 315x5', 'deadlift-barbell', '315x5'],
  ['romanain deadlift 185x8', 'romanian-deadlift-barbell', '185x8'],
  ['benhc press 135x8', BB_BENCH, '135x8'],
  ['tricep pushdwon 50x12', 'tricep-pushdown-cables', '50x12'],
  // abbreviations
  ['rdl 185x8', 'romanian-deadlift-barbell', '185x8'],
  ['db rdl 60x10', 'romanian-deadlift-dumbbells', '60x10'],
  ['ohp 95x5', 'overhead-press-barbell', '95x5'],
  ['bss 40x10', 'bulgarian-split-squat-dumbbells', '40x10'],
  ['sldl 185x8', 'stiff-leg-deadlift-barbell', '185x8'],
  ['dl 315x5', 'deadlift-barbell', '315x5'],
  ['bp 185x5', BB_BENCH, '185x5'],
  ['cgbp 155x8', 'close-grip-bench-press-barbell', '155x8'],
  ['db bench 70x8', 'bench-press-dumbbells', '70x8'],
  ['bb row 135x10', 'row-barbell', '135x10'],
  ['db row 70x10', 'row-dumbbells', '70x10'],
  ['bb curl 65x10', 'bicep-curl-barbell', '65x10'],
  ['db shoulder press 50x10', 'shoulder-press-dumbbells', '50x10'],
  ['leg ext 100x12', 'leg-extension-machine', '100x12'],
  ['leg extensions 100x12', 'leg-extension-machine', '100x12'],
  ['ham curls 80x12', 'leg-curl-machine', '80x12'],
  ['tri pushdowns 50x12', 'tricep-pushdown-cables', '50x12'],
  ['skull crushers 60x10', 'skull-crushers-barbell', '60x10'],
  ['lat raises 20x15', 'lateral-raise-dumbbells', '20x15'],
  ['lateral raises 20x15', 'lateral-raise-dumbbells', '20x15'],
  ['face pulls 40x15', 'face-pull-cables', '40x15'],
  ['pec dec 120x12', 'chest-fly-machine', '120x12'],
  ['incline db 60x10', 'incline-bench-press-dumbbells', '60x10'],
  ['hip thrusts 225x10', 'hip-thrust-barbell', '225x10'],
  ['t-bar row 90x10', 't-bar-row-barbell', '90x10'],
  ['tbar rows 90x10', 't-bar-row-barbell', '90x10'],
  ['ez bar curl 60x10', 'ez-bar-curl-barbell', '60x10'],
  ['lunges 95x10', 'lunges-barbell', '95x10'],
  ['shrugs 225x12', 'shrugs-barbell', '225x12'],
  ['military press 95x8', 'overhead-press-barbell', '95x8'],
  // separators and voice phrasing with the name after the numbers
  ['squat 225 for 5 reps and 245 for 3', SQUAT, '225x5,245x3'],
  ['bench 135 for eight eight and six', BB_BENCH, '135x8,135x8,135x6'],
  ['incline bench 155x8 then 155x6', 'incline-bench-press-barbell', '155x8,155x6'],
  ['three sets of ten on lat pulldown at one twenty', 'lat-pulldown-cables', '120x10,120x10,120x10'],
  ['did 5 sets of 5 squats at 225', SQUAT, '225x5,225x5,225x5,225x5,225x5'],
  ['pushups 3 sets of 20', 'push-up-bodyweight', '0x20,0x20,0x20'],
  // name variants: shorthand inside a longer name, extra qualifier words, equipment-only-in-words
  ['sumo dl 315x3', 'sumo-deadlift-barbell', '315x3'],
  ['cable flys 25x15', 'chest-fly-cables', '25x15'],
  ['db flyes 30x12', 'flyes-dumbbells', '30x12'],
  ['weighted pullups 25x8', 'pull-up-bodyweight', '25x8'],
  ['tricep rope pushdown 40x12', 'tricep-pushdown-cables', '40x12'],
  ['seated cable row 120x10', 'row-cables', '120x10'],
  ['one arm db row 80x10', 'single-arm-row-dumbbells', '80x10'],
  ['clean and press 95x5', 'clean-and-press-barbell', '95x5'],
  ['walking lunges 40s 12', 'walking-lunge-dumbbells', '40x12'],
  // unknown lifts stay custom rather than snapping onto a near entry
  ['flumbox press 100x5', null, '100x5'],
  ['flumbox row 100x5', null, '100x5'],
];

// Multi-line notes, including follow-up lines that only carry numbers (continue the lift above).
const multiLine: MultiCase[] = [
  ['bench 135x8\n155x6\n155x5', [[BB_BENCH, '135x8,155x6,155x5']]],
  ['bench 135x8\n135x8 135x8 145x6', [[BB_BENCH, '135x8,135x8,135x8,145x6']]],
  ['bench 135x8\nx8\nx6', [[BB_BENCH, '135x8,135x8,135x6']]],
  ['bench 135x8\n3x8 @ 135', [[BB_BENCH, '135x8,135x8,135x8,135x8']]],
  ['squat 225 for 5\n245 for 3', [[SQUAT, '225x5,245x3']]],
  ['pull ups 10\n8\n6', [['pull-up-bodyweight', '0x10,0x8,0x6']]],
  ['bench 135x8\nsquat 225x5\n245x3', [[BB_BENCH, '135x8'], [SQUAT, '225x5,245x3']]],
];

describe('offline set parser corpus — single line', () => {
  it.each(singleLine)('%s', (input, id, sets) => {
    expect(check(input)).toEqual([[id, sets]]);
  });
});

describe('offline set parser corpus — multi line / continuation', () => {
  it.each(multiLine)('%s', (input, expected) => {
    expect(check(input)).toEqual(expected);
  });
});

describe('offline set parser corpus — kg default unit', () => {
  it('uses the default unit when none is written', () => {
    expect(check('bench 60x10', 'kg')).toEqual([[BB_BENCH, '60x10kg']]);
  });
  it('a per-set lbs override wins over the kg default', () => {
    expect(check('bench 135lbs x 8', 'kg')).toEqual([[BB_BENCH, '135x8']]);
  });
});

describe('offline set parser corpus — not a set', () => {
  it.each(['felt strong today', 'squat', '!!!', '8'])('%s yields no exercise', input => {
    expect(check(input)).toEqual([]);
  });
});

describe('parseFollowUpSets — a numbers-only line continues the previous lift', () => {
  const bench = { exerciseId: BB_BENCH, sets: [{ weight: 135, reps: 8, unit: 'lbs' as const }] };
  const pullups = { exerciseId: 'pull-up-bodyweight', sets: [{ weight: 0, reps: 10, unit: 'lbs' as const }] };
  const fu = (text: string, prev = bench) => parseFollowUpSets(text, 'lbs', prev)?.map(fmt).join(',') ?? null;

  it.each([
    ['155x6', '155x6'],
    ['x8', '135x8'],
    ['8', '135x8'],
    ['10 8 6', '135x10,135x8,135x6'],
    ['3x8 @ 135', '135x8,135x8,135x8'],
    ['145 for 6', '145x6'],
    ['same again', '135x8'],
    ['one more', '135x8'],
  ])('%s', (text, sets) => {
    expect(fu(text)).toBe(sets);
  });

  it('continues a bodyweight lift as reps', () => {
    expect(fu('8 6', pullups)).toBe('0x8,0x6');
  });

  it('returns null for a line that names an exercise or is not set syntax', () => {
    expect(fu('squat 225x5')).toBeNull();
    expect(fu('felt good')).toBeNull();
    expect(fu('3 sets of 10 on lat pulldown')).toBeNull();
  });
});

describe('history-aware matching', () => {
  const workout = (id: string, daysAgo: number): LoggedWorkout => ({
    id: `w${daysAgo}`,
    title: 't',
    description: '',
    estimatedDuration: 0,
    difficulty: 'Completed',
    createdAt: new Date(Date.now() - daysAgo * 86400000),
    exercises: [{ id, sets: 3, reps: '8', completedSets: [], isCompleted: true } as any],
  });

  it('prefers the variant the user actually trains for an ambiguous name', () => {
    expect(matchExerciseByName('rdl')).toBe('romanian-deadlift-barbell');
    const usage = exerciseUsageFromHistory([workout('romanian-deadlift-dumbbells', 2)]);
    expect(matchExerciseByName('rdl', usage)).toBe('romanian-deadlift-dumbbells');
  });

  it('the module-level usage feeds line parsing too', () => {
    setExerciseUsage(exerciseUsageFromHistory([workout('calf-raise-machine', 1)]));
    expect(check('calf raises 180x15')).toEqual([['calf-raise-machine', '180x15']]);
  });

  it('weights recency: the more recent variant wins a frequency tie', () => {
    const usage = exerciseUsageFromHistory([workout('row-dumbbells', 30), workout('row-cables', 1)]);
    expect(matchExerciseByName('row', usage)).toBe('row-cables');
  });

  it('an explicit equipment word still beats history', () => {
    const usage = exerciseUsageFromHistory([workout('romanian-deadlift-dumbbells', 2)]);
    expect(matchExerciseByName('bb rdl', usage)).toBe('romanian-deadlift-barbell');
  });
});
