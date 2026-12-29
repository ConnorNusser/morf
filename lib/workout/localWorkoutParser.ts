// Offline, forgiving workout-note tokenizer — the path every set takes when AI is off (no key,
// offline, timeout). Matching is name-based with an equipment default; set syntax covers gym
// shorthand ("3x8 @ 135", "185 3x8", "30s 12 10 8") and voice phrasing ("one thirty five for eight").
import type { ParsedExercise, ParsedSet, ParsedWorkout } from '@/lib/workout/workoutTextParser';
import { getAvailableExercises } from '@/lib/workout/exerciseCatalog';
import { LoggedWorkout, WeightUnit } from '@/types';

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Like normalize but KEEPS parenthetical equipment ("Overhead Press (Machine)" -> "overhead press machine") so a paren'd qualifier stays searchable as words.
function normalizeKeepEquip(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Per-word singular ("presses" -> "press", "flies" -> "fly", "pullups" -> "pullup"); "press"/"abs" untouched.
function singular(tok: string): string {
  if (tok.length <= 3) return tok;
  if (/(ss|sh|ch|x)es$/.test(tok) || tok.endsWith('yes')) return tok.slice(0, -2);
  if (tok.endsWith('ies')) return `${tok.slice(0, -3)}y`;
  if (tok.endsWith('s') && !/(ss|us)$/.test(tok)) return tok.slice(0, -1);
  return tok;
}

// Space- and plural-insensitive comparison key: "Pull-ups" / "pull ups" / "pullup" all -> "pullup".
function matchKey(normalized: string): string {
  return normalized.split(' ').map(singular).join('');
}

interface IndexedExercise {
  id: string;
  name: string;
  base: string; // equipment stripped
  baseKey: string;
  fullNorm: string; // equipment kept
  aliasBases: string[]; // equipment-stripped alternate names
  aliasKeys: string[];
  equipment: string[];
  isBarbell: boolean;
  isBodyweight: boolean;
  isTimed: boolean;
}

let exerciseIndex: IndexedExercise[] | null = null;
function getIndex(): IndexedExercise[] {
  if (!exerciseIndex) {
    exerciseIndex = getAvailableExercises(500).map(e => {
      const base = normalize(e.name);
      const aliasBases = (e.aliases ?? []).map(a => normalize(a)).filter(Boolean);
      const equipment = (e.equipment ?? []).map(eq => eq.toLowerCase());
      return {
        id: e.id,
        name: e.name,
        base,
        baseKey: matchKey(base),
        fullNorm: normalizeKeepEquip(e.name),
        aliasBases,
        aliasKeys: aliasBases.map(matchKey),
        equipment,
        isBarbell: /barbell/i.test(e.name),
        isBodyweight: equipment.length > 0 && equipment.every(eq => eq === 'bodyweight'),
        isTimed: e.trackingType === 'timed',
      };
    });
  }
  return exerciseIndex;
}

// ---- History-aware ranking -------------------------------------------------------------------

/** exerciseId -> preference score (more sessions, more recent = higher). */
export type ExerciseUsage = Map<string, number>;

let defaultUsage: ExerciseUsage = new Map();

/** Score each exercise by how often and how recently it was trained. Pure. */
export function exerciseUsageFromHistory(history: LoggedWorkout[]): ExerciseUsage {
  const sorted = [...history].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const usage: ExerciseUsage = new Map();
  sorted.forEach((w, rank) => {
    // 1 per session, plus a recency bonus that decays with session rank.
    const weight = 1 + 1 / (rank + 1);
    for (const ex of w.exercises ?? []) usage.set(ex.id, (usage.get(ex.id) ?? 0) + weight);
  });
  return usage;
}

/** Set the history the matcher uses to break ties between variants ("rdl" -> the DB RDL you actually do). */
export function setExerciseUsage(usage: ExerciseUsage): void {
  defaultUsage = usage;
}

/** Reset the cached exercise index and usage hints (tests). */
export function _resetIndex(): void {
  exerciseIndex = null;
  defaultUsage = new Map();
}

// Generic-name default when nothing else decides: the variant people usually mean.
const EQUIPMENT_PRIORITY = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell'];
function equipRank(e: IndexedExercise): number {
  if (e.isBarbell) return 0;
  const i = EQUIPMENT_PRIORITY.findIndex(eq => e.equipment.includes(eq));
  return i === -1 ? EQUIPMENT_PRIORITY.length : i;
}

// Names whose usual variant isn't the one the equipment order would pick.
const PLAIN_NAME_DEFAULTS: Record<string, string> = {
  'leg extension': 'leg-extension-machine',
  'leg curl': 'leg-curl-machine',
  'chest press': 'bench-press-machine',
  'sissy squat': 'sissy-squat-bodyweight',
  pullover: 'dumbbell-pullover-dumbbells',
};
const plainDefaults = new Map<string, string>();
function plainDefault(qKey: string): string | undefined {
  if (!plainDefaults.size) {
    for (const [name, id] of Object.entries(PLAIN_NAME_DEFAULTS)) plainDefaults.set(matchKey(name), id);
  }
  return plainDefaults.get(qKey);
}

// Rank: the user's history first, then a direct name hit over an alias hit, then the usual equipment,
// then the plainest form (so "(Machine)" beats "(Smith Machine)" for a bare "machine").
function prefer(matches: IndexedExercise[], qKey: string, usage: ExerciseUsage): IndexedExercise {
  const score = (e: IndexedExercise) => usage.get(e.id) ?? 0;
  const usual = plainDefault(qKey);
  const direct = (e: IndexedExercise) => (e.id === usual ? -1 : e.baseKey === qKey ? 0 : 1);
  return [...matches].sort(
    (a, b) =>
      score(b) - score(a) ||
      direct(a) - direct(b) ||
      equipRank(a) - equipRank(b) ||
      a.base.length - b.base.length ||
      a.fullNorm.length - b.fullNorm.length,
  )[0];
}

// Equipment words → catalog tag. 'smith' isn't a tag (smith machines are tagged 'machine'); we match it against the variant's name instead.
const EQUIPMENT_SYNONYMS: Record<string, string> = {
  machine: 'machine',
  dumbbell: 'dumbbell', dumbbells: 'dumbbell', dumbell: 'dumbbell', dumbells: 'dumbbell', db: 'dumbbell', dbs: 'dumbbell',
  barbell: 'barbell', bb: 'barbell',
  cable: 'cable', cables: 'cable',
  kettlebell: 'kettlebell', kb: 'kettlebell',
  bodyweight: 'bodyweight', bw: 'bodyweight',
  smith: 'smith',
};

// Requested equipment, if any. Smith wins over a bare "machine" when both appear (more specific).
function detectEquipment(t: string): string | null {
  const tags = t.split(' ').map(tok => EQUIPMENT_SYNONYMS[tok]).filter(Boolean);
  if (!tags.length) return null;
  return tags.includes('smith') ? 'smith' : tags[0];
}

// Qualifiers that describe how the lift was loaded, not which lift it is ("weighted pull-ups").
const LOAD_QUALIFIERS = new Set(['weighted', 'loaded']);

function stripEquipment(t: string): string {
  return t.split(' ').filter(tok => !EQUIPMENT_SYNONYMS[tok] && !LOAD_QUALIFIERS.has(tok)).join(' ').trim();
}

const toks = (s: string) => s.split(' ').filter(Boolean).map(singular);

// Catalog names (2+ words) wholly contained in the query: "tricep rope pushdown" -> "tricep pushdown",
// "paused bench press" -> "bench press". The most specific (longest) contained name wins.
function matchByContainment(index: IndexedExercise[], q: string): IndexedExercise[] {
  const qt = new Set(toks(q));
  let best: IndexedExercise[] = [];
  let bestLen = 0;
  for (const e of index) {
    for (const n of [e.base, ...e.aliasBases]) {
      const nt = toks(n);
      // A single contained word ("row" in "flumbox row") is too weak to claim a match.
      if (nt.length < Math.max(2, bestLen) || !nt.every(w => qt.has(w))) continue;
      if (nt.length > bestLen) { best = []; bestLen = nt.length; }
      if (!best.includes(e)) best.push(e);
    }
  }
  return best;
}

// Checks the catalog tag and the name words, so 'smith' (not a tag) still resolves via the name.
function hasEquipment(e: IndexedExercise, equip: string): boolean {
  return e.equipment.includes(equip) || e.fullNorm.split(' ').includes(equip);
}

function keyHits(e: IndexedExercise, qKey: string): boolean {
  return e.baseKey === qKey || e.aliasKeys.includes(qKey);
}

// Exact (space/plural-insensitive) hit, then prefix. Empty query matches nothing (an empty prefix would match everything).
function matchByBase(index: IndexedExercise[], q: string): IndexedExercise[] {
  if (!q) return [];
  const qKey = matchKey(q);
  let matches = index.filter(e => keyHits(e, qKey));
  if (!matches.length) {
    const pfx = (b: string) => b.startsWith(q) || q.startsWith(b);
    matches = index.filter(e => pfx(e.base) || e.aliasBases.some(pfx));
  }
  return matches;
}

// Optimal-string-alignment distance: Levenshtein plus adjacent transpositions ("sqaut" -> "squat" is 1).
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// Typo budget: ~1 per 5 chars, min 1. Deliberately tight — over-tolerance snaps a novel lift onto the wrong catalog entry instead of a custom exercise.
function fuzzyBudget(len: number): number {
  return Math.max(1, Math.floor(len * 0.2));
}

// Closest catalog name to a typo'd query, as a match key, or null. Bails on a tie between names that
// resolve to different lifts — guessing between equally-near lifts is the wrong-match failure we avoid.
function bestFuzzyKey(index: IndexedExercise[], q: string): string | null {
  if (q.length < 4) return null; // too short to fuzzy-match safely
  const qs = q.split(' ').map(singular).join(' ');
  const names = new Map<string, string>(); // singular spaced name -> key
  for (const e of index) {
    for (const n of [e.base, ...e.aliasBases]) {
      const s = n.split(' ').map(singular).join(' ');
      names.set(s, matchKey(n));
    }
  }
  let best: { key: string; d: number } | null = null;
  let tied = false;
  for (const [s, key] of names) {
    const d = editDistance(qs, s);
    if (!best || d < best.d) {
      best = { key, d };
      tied = false;
    } else if (d === best.d && key !== best.key) {
      // Same lift under another alias isn't a real tie.
      const ids = (k: string) => index.filter(e => keyHits(e, k)).map(e => e.base).sort().join('|');
      if (ids(key) !== ids(best.key)) tied = true;
    }
  }
  if (!best || best.d > fuzzyBudget(qs.length) || tied) return null;
  return best.key;
}

// Gym shorthand → canonical name, matched against the whole (equipment-stripped) query.
const ABBREVIATIONS: Record<string, string> = {
  bp: 'bench press',
  ohp: 'overhead press',
  military: 'overhead press',
  dl: 'deadlift',
  rdl: 'romanian deadlift',
  sldl: 'stiff leg deadlift',
  sq: 'squat',
  fsq: 'front squat',
  ht: 'hip thrust',
  bor: 'bent over row',
  cgbp: 'close grip bench press',
  lat: 'lat pulldown',
  lats: 'lat pulldown',
  pulldown: 'lat pulldown',
  bss: 'bulgarian split squat',
  curl: 'bicep curl',
  chin: 'chin up',
  pullup: 'pull up',
  pushup: 'push up',
  incline: 'incline bench press',
  decline: 'decline bench press',
  hammer: 'hammer curl',
  skull: 'skull crusher',
  'pec dec': 'pec deck',
  'leg ext': 'leg extension',
  'tricep ext': 'tricep extension',
  'db press': 'bench press',
};

// Single-word shorthand expanded inside a longer name ("leg ext" -> "leg extension", "tri pushdown").
const TOKEN_ALIASES: Record<string, string> = {
  ext: 'extension', exts: 'extension',
  tri: 'tricep', tris: 'tricep', triceps: 'tricep',
  bi: 'bicep', bis: 'bicep', biceps: 'bicep',
  inc: 'incline', incl: 'incline',
  decl: 'decline',
  rev: 'reverse',
  cg: 'close grip',
  sa: 'single arm',
  flys: 'fly', flies: 'fly',
  dl: 'deadlift', dls: 'deadlift', rdl: 'romanian deadlift', rdls: 'romanian deadlift', sldl: 'stiff leg deadlift', ohp: 'overhead press',
};

function expandTokens(t: string): string {
  return t.split(' ').map(tok => TOKEN_ALIASES[tok] ?? tok).join(' ');
}

function expandAbbreviation(t: string): string {
  const hit = ABBREVIATIONS[t] ?? ABBREVIATIONS[matchKey(t)] ?? ABBREVIATIONS[t.split(' ').map(singular).join(' ')];
  return hit ? normalize(hit) : t;
}

function resolveExercise(name: string, usage: ExerciseUsage = defaultUsage): IndexedExercise | null {
  let t = normalize(name);
  if (!t) return null;
  t = expandAbbreviation(t);
  const index = getIndex();

  // Match the core lift name, then use the equipment qualifier to pick the variant. Detect from the paren-keeping form so "RDL (Dumbbells)" resolves like "rdl dumbbells".
  const wantEquip = detectEquipment(normalizeKeepEquip(name)) ?? detectEquipment(t);
  const core = expandAbbreviation(expandTokens(stripEquipment(t)));
  const full = expandTokens(t);

  let matches = matchByBase(index, core);
  if (!matches.length && core !== full) matches = matchByBase(index, full);
  if (!matches.length) matches = matchByContainment(index, core);
  // Last resort: typo tolerance, then the same equipment disambiguation.
  if (!matches.length) {
    const fuzzyKey = bestFuzzyKey(index, core) ?? (core !== full ? bestFuzzyKey(index, full) : null);
    if (fuzzyKey) matches = index.filter(e => keyHits(e, fuzzyKey));
  }
  if (!matches.length) return null;
  const qKey = matchKey(core);

  if (wantEquip) {
    let byEquip = matches.filter(e => hasEquipment(e, wantEquip));
    // An alias may only live on one variant ("bench" -> barbell); widen to that lift's other variants.
    if (!byEquip.length) {
      const bases = new Set(matches.map(m => m.base));
      byEquip = index.filter(e => bases.has(e.base) && hasEquipment(e, wantEquip));
    }
    // Still none: any variant with that equipment whose name holds every query word ("cable fly" -> Chest Fly (Cables)).
    if (!byEquip.length) {
      const qt = toks(core);
      byEquip = index.filter(e => hasEquipment(e, wantEquip) && [e.base, ...e.aliasBases].some(n => qt.every(w => toks(n).includes(w))));
    }
    if (byEquip.length) return prefer(byEquip, qKey, usage);
    // Requested equipment variant the catalog lacks: with several variants, don't snap to the wrong one — log as custom. (A lone match resolves via the fall-through.)
    if (matches.length > 1) return null;
  }
  return prefer(matches, qKey, usage);
}

/** Resolve a typed exercise name to a known exercise id, or null if unknown. */
export function matchExerciseByName(name: string, usage?: ExerciseUsage): string | null {
  return resolveExercise(name, usage)?.id ?? null;
}

// ---- Number words (voice) ---------------------------------------------------------------------

const ONES: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
};
const TEENS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
// "one arm row" / "single leg" — a number word that's part of the exercise name.
const NAME_AFTER_ONE = /^(arm|armed|leg|legged|hand|handed|side|sided)$/;

// A word, minus a plural "s" (voice "twenty fives" = 25s dumbbells), as a number-word lookup.
function numWord(tok: string | undefined): { kind: 'ones' | 'teen' | 'tens'; v: number; plural: boolean } | null {
  if (!tok) return null;
  for (const [w, plural] of [[tok, false], [tok.endsWith('s') ? tok.slice(0, -1) : '', true]] as const) {
    if (!w) continue;
    if (ONES[w] != null) return { kind: 'ones', v: ONES[w], plural };
    if (TEENS[w] != null) return { kind: 'teen', v: TEENS[w], plural };
    if (TENS[w] != null) return { kind: 'tens', v: TENS[w], plural };
    if (w === 'sixe') return { kind: 'ones', v: 6, plural: true }; // "sixes"
  }
  return null;
}

/** Spelled-out numbers → digits, gym style: "one thirty five" = 135, "two twenty five" = 225. */
export function wordsToNumbers(text: string): string {
  const toks = text.split(/\s+/);
  const out: string[] = [];
  let i = 0;
  // Below-100 compound at i: "thirty five", "twelve", "eight".
  const compound = (j: number): { v: number; next: number; plural: boolean } | null => {
    const a = numWord(toks[j]);
    if (!a) return null;
    if (a.kind === 'tens' && !a.plural) {
      const b = numWord(toks[j + 1]);
      if (b?.kind === 'ones') return { v: a.v + b.v, next: j + 2, plural: b.plural };
    }
    return { v: a.v, next: j + 1, plural: a.plural };
  };
  while (i < toks.length) {
    const tok = toks[i];
    if (tok === 'one' && NAME_AFTER_ONE.test(toks[i + 1] ?? '')) { out.push(tok); i++; continue; }
    // "a hundred", "one hundred (and) thirty five"
    const lead = tok === 'a' ? { kind: 'ones' as const, v: 1, plural: false } : numWord(tok);
    if (lead?.kind === 'ones' && !lead.plural && toks[i + 1] === 'hundred') {
      let v = lead.v * 100;
      let j = i + 2;
      if (toks[j] === 'and') j++;
      const rest = compound(j);
      let plural = false;
      if (rest) { v += rest.v; j = rest.next; plural = rest.plural; }
      out.push(`${v}${plural ? 's' : ''}`);
      i = j;
      continue;
    }
    if (tok === 'a' || !lead) { out.push(tok); i++; continue; }
    // "one thirty five" → 135, "one oh five" → 105, "three fifteen" → 315
    if (lead.kind === 'ones' && !lead.plural) {
      if (toks[i + 1] === 'oh') {
        const o = numWord(toks[i + 2]);
        if (o?.kind === 'ones') { out.push(`${lead.v * 100 + o.v}${o.plural ? 's' : ''}`); i += 3; continue; }
      }
      const nextWord = numWord(toks[i + 1]);
      if (nextWord && nextWord.kind !== 'ones') {
        const rest = compound(i + 1)!;
        out.push(`${lead.v * 100 + rest.v}${rest.plural ? 's' : ''}`);
        i = rest.next;
        continue;
      }
    }
    const c = compound(i)!;
    out.push(`${c.v}${c.plural ? 's' : ''}`);
    i = c.next;
  }
  return out.join(' ');
}

// ---- Set syntax -------------------------------------------------------------------------------

/** Canonicalize a line: lowercase, numbers as digits, units glued ("135lb"), "@" for "at weight", "," between sets. */
function normalizeLine(line: string): string {
  let s = wordsToNumbers(line.toLowerCase().replace(/[×*]/g, 'x'));
  s = s
    .replace(/(\d)\s*(?:times|by)\s*(?=\d)/g, '$1 x ')
    .replace(/(\d)\s*(?:lbs?|pounds?|#)(?![a-z])/g, '$1lb')
    .replace(/(\d)\s*(?:kgs?|kilos?|kilograms?)(?![a-z])/g, '$1kg')
    .replace(/\brpe\s*\d+(?:\.\d+)?/g, ' ')
    // "@8" / "@ 8.5" (no unit, <= 10) is RPE noise; "@ 135" is the weight.
    .replace(/@\s*(\d+(?:\.\d+)?)(?![\d.]|lb|kg)/g, (m, n) => (parseFloat(n) <= 10 ? ' ' : ` @ ${n}`))
    .replace(/\b(?:at|with|on)\s+(?=\d)/g, ' @ ')
    // Set separators: "/", ";", and "and"/"then" between numbers.
    .replace(/[/;]/g, ',')
    .replace(/(\d[a-z]*|\breps?)\s+(?:and|then)\s+(?=\d|x\s*\d)/g, '$1, ');
  return s.replace(/\s+/g, ' ').trim();
}

const W = String.raw`(\d+(?:\.\d+)?)\s*(kg|lb|s)?`; // weight + optional unit / dumbbell "s"
const REPS = String.raw`(?:\s*reps?)?`;
const SETS_OF = String.raw`\s*(?:sets?\s*(?:of\s*)?|x\s*)`;

function unitFrom(token: string | undefined, fallback: WeightUnit): WeightUnit {
  if (token === 'kg') return 'kg';
  if (token === 'lb') return 'lbs';
  return fallback;
}

interface Carry {
  weight: number | null;
  unit: WeightUnit;
}

interface SetContext {
  defaultUnit: WeightUnit;
  bodyweight: boolean;
  timed: boolean;
}

function repeat(n: number, set: ParsedSet): ParsedSet[] {
  return Array.from({ length: Math.max(1, Math.min(n, 20)) }, () => ({ ...set }));
}

// One comma-separated chunk of the set region. `carry` is the last weight seen, so "185x5, 5, 5" repeats 185.
function parseSegment(seg: string, ctx: SetContext, carry: Carry): ParsedSet[] {
  const s = seg.replace(/\breps?\b\s*$/, '').trim() || seg.trim();
  if (!s) return [];
  const set = (weight: number, reps: number, unitTok?: string): ParsedSet => {
    const unit = unitFrom(unitTok, carry.unit);
    carry.weight = weight;
    carry.unit = unit;
    return { weight, reps, unit };
  };
  const carried = (reps: number): ParsedSet => ({
    weight: ctx.bodyweight ? 0 : carry.weight ?? 0,
    reps,
    unit: carry.unit,
  });

  // Timed holds: "1:30", "90s", "90 sec", "2 min" (optionally "x 3" holds) → duration in seconds.
  const hold = (secs: number, count = 1) => repeat(count, { weight: 0, reps: 1, unit: carry.unit, duration: secs });
  let t = s.match(/^(\d+):([0-5]\d)(?:\s*x\s*(\d+))?$/);
  if (t) return hold(parseInt(t[1], 10) * 60 + parseInt(t[2], 10), t[3] ? parseInt(t[3], 10) : 1);
  t = s.match(/^(\d+(?:\.\d+)?)\s*(?:s|secs?|seconds?)(?:\s*x\s*(\d+))?$/);
  // "30s" alone is a hold; "35s x 10" on a weighted lift is 35 lb dumbbells for 10.
  if (t && (!t[2] || ctx.timed)) return hold(Math.round(parseFloat(t[1])), t[2] ? parseInt(t[2], 10) : 1);
  t = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|mins?|minutes?)(?:\s*x\s*(\d+))?$/);
  if (t) return hold(Math.round(parseFloat(t[1]) * 60), t[2] ? parseInt(t[2], 10) : 1);

  let m: RegExpMatchArray | null;
  // sets × reps, then the weight: "3x8 @ 135", "3x8 135", "4 sets of 10 @ 270".
  m = s.match(new RegExp(String.raw`^(\d+)(${SETS_OF})(\d+)${REPS}(?:\s*(?:@|for)\s*|\s+)${W}${REPS}$`));
  if (m && (/set/.test(m[2]) || parseInt(m[1], 10) <= 10)) {
    return repeat(parseInt(m[1], 10), set(parseFloat(m[4]), parseInt(m[3], 10), m[5]));
  }
  // weight, then sets × reps: "185 3x8", "270 for 3 sets of 10", "140kg 3x5".
  m = s.match(new RegExp(String.raw`^${W}(?:\s*for\s*|\s*@\s*|\s+)(\d+)(${SETS_OF})(\d+)${REPS}$`));
  if (m && (/set/.test(m[4]) || parseInt(m[3], 10) <= 10)) {
    return repeat(parseInt(m[3], 10), set(parseFloat(m[1]), parseInt(m[5], 10), m[2]));
  }
  // reps, then the weight: "8 reps @ 135", "8 @ 135".
  m = s.match(new RegExp(String.raw`^(\d+)\s*(?:reps?\s*(?:@|x|of)?|@)\s*${W}$`));
  if (m) return [set(parseFloat(m[2]), parseInt(m[1], 10), m[3])];
  // sets of reps with no weight: "3 sets of 10" (and "3x10" on a bodyweight lift).
  m = s.match(/^(\d+)\s*sets?\s*(?:of\s*)?(\d+)$/) ?? (ctx.bodyweight ? s.match(/^(\d+)\s*x\s*(\d+)$/) : null);
  if (m && parseInt(m[1], 10) <= 10) return repeat(parseInt(m[1], 10), carried(parseInt(m[2], 10)));

  // weight (unit?) x reps (x sets?) — global, so "135x8 135x8" and "135x8x3" both expand to multiple sets.
  const xMatches = [...s.matchAll(new RegExp(String.raw`${W}\s*x\s*(\d+)(?:\s*x\s*(\d+))?`, 'g'))];
  if (xMatches.length > 0) {
    const out: ParsedSet[] = [];
    for (const xm of xMatches) {
      out.push(...repeat(xm[4] ? parseInt(xm[4], 10) : 1, set(parseFloat(xm[1]), parseInt(xm[3], 10), xm[2])));
    }
    return out;
  }

  // "225 for 5", "225lb 5", "225 5", "135 for 8 8 6"
  m = s.match(new RegExp(String.raw`^${W}\s*(?:for\s*|@\s*)(\d+(?:\s+\d+)*)$`)) ??
    (ctx.bodyweight ? null : s.match(new RegExp(String.raw`^${W}\s+(\d+)$`)));
  if (m) {
    const [first, ...more] = m[3].split(/\s+/).map(n => parseInt(n, 10));
    return [set(parseFloat(m[1]), first, m[2]), ...more.map(r => carried(r))];
  }

  // rep-only: "x8", "8", or a list "10 8 6" / "30s 12 10 8" / "135 8 8 6".
  m = s.match(/^x\s*(\d+)$/);
  if (m) return [carried(parseInt(m[1], 10))];
  m = s.match(new RegExp(String.raw`^${W}((?:\s+\d+)*)$`));
  if (m) {
    const nums = [parseFloat(m[1]), ...m[3].trim().split(/\s+/).filter(Boolean).map(n => parseInt(n, 10))];
    const rest = nums.slice(1);
    // The lead number is a weight when it's marked ("30s", "60kg") or, on a loaded lift, outweighs the reps after it.
    // A follow-up "10 8 6" under a 135 lb set is reps, not a 10 lb weight.
    const plausibleWeight = carry.weight == null || nums[0] >= carry.weight * 0.5;
    const leadIsWeight = rest.length > 0 && (!!m[2] || (!ctx.bodyweight && plausibleWeight && nums[0] > Math.max(...rest)));
    if (leadIsWeight) {
      const first = set(nums[0], rest[0], m[2]);
      return [first, ...rest.slice(1).map(r => carried(r))];
    }
    if (!ctx.bodyweight && carry.weight == null) return []; // lone numbers with no context — don't invent a set
    return nums.map(r => carried(Math.round(r)));
  }
  return [];
}

function parseSetRegion(data: string, ctx: SetContext, carry: Carry): ParsedSet[] {
  const sets: ParsedSet[] = [];
  for (const seg of data.split(',')) sets.push(...parseSegment(seg, ctx, carry));
  return sets.filter(s => s.reps > 0);
}

const FILLER_LEAD = /^(?:(?:i|we|then|and|ok|okay|so|just|also|next|did|done|do|log|logged|add|added|hit|got)\s+)*/;
const CONNECTOR_TAIL = /(?:\s+(?:for|at|of|on|with|x|@|did|doing))+$/;

const SET_WORDS = new Set(['set', 'sets', 'of', 'rep', 'reps', 'x', 'for', 'on', 'and', 'then', 'doing', 'with', 'at', '@']);
const cleanName = (n: string) => n.replace(FILLER_LEAD, '').replace(/[,\-:]+$/, '').trim().replace(CONNECTOR_TAIL, '').trim();

function splitNameAndData(clean: string): { name: string; data: string } {
  // Name = everything before the first number or "x<reps>" token (only set data is numeric).
  const boundary = clean.search(/\d|(?:^|\s)x\s*\d|@\s*\d/);
  const name = cleanName(boundary === -1 ? clean : clean.slice(0, boundary));
  const data = boundary === -1 ? '' : clean.slice(boundary);
  if (name || !data) return { name, data };
  // Voice puts the name after the numbers: "3 sets of 10 on lat pulldown @ 120", "5 sets of 5 squats @ 225".
  const words = data.split(' ');
  const start = words.findIndex(w => /^[a-z][a-z\-']*$/.test(w) && !SET_WORDS.has(w));
  if (start === -1) return { name, data };
  let end = start;
  while (end < words.length && /^[a-z][a-z\-']*$/.test(words[end])) end++;
  const from = start > 0 && /^(?:on|doing|of)$/.test(words[start - 1]) ? start - 1 : start;
  return {
    name: cleanName(words.slice(start, end).join(' ')),
    data: [...words.slice(0, from), ...words.slice(end)].join(' '),
  };
}

/** Parse a single note line into one exercise, or null if there's no exercise. */
export function parseLine(line: string, defaultUnit: WeightUnit): ParsedExercise | null {
  let clean = normalizeLine(line);
  const bwWord = /\b(bodyweight|body\s?weight|bw)\b/.test(clean);
  clean = clean.replace(/\b(bodyweight|body\s?weight|bw)\b/g, ' ').replace(/\s+/g, ' ').trim();

  const { name: lcName, data } = splitNameAndData(clean);
  if (!lcName) return null;
  // Keep the user's casing for display/custom names when the name is a verbatim prefix of the line.
  const raw = line.trim();
  const name = raw.toLowerCase().startsWith(lcName) ? raw.slice(0, lcName.length) : lcName;

  let resolved = resolveExercise(name);
  // "40s x 10" is gym speak for 40 lb dumbbells — pick the dumbbell variant unless the name says otherwise.
  if (resolved && !resolved.equipment.includes('dumbbell') && /\b\d+s\s+(?:x\s*)?\d/.test(data) && !detectEquipment(normalizeKeepEquip(name))) {
    const db = resolveExercise(`${name} dumbbell`);
    if (db?.equipment.includes('dumbbell')) resolved = db;
  }
  const isBodyweight = bwWord || !!resolved?.isBodyweight;
  const ctx: SetContext = { defaultUnit, bodyweight: isBodyweight, timed: !!resolved?.isTimed };
  const sets = parseSetRegion(data, ctx, { weight: null, unit: defaultUnit });

  // No parseable sets: bodyweight gets a default; otherwise treat the line as not-an-exercise.
  if (sets.length === 0) {
    if (bwWord) sets.push({ weight: 0, reps: 10, unit: defaultUnit });
    else return null;
  }

  return {
    name,
    matchedExerciseId: resolved?.id,
    isCustom: !resolved,
    sets,
  };
}

const AGAIN = /^(?:same(?: again)?|again|repeat|one more|another(?: one| set)?)$/;

/**
 * Sets from a follow-up line that carries only numbers ("155x6", "x8", "10 8 6", "same again"),
 * continuing `prev` — the exercise logged just before. Null when the line names an exercise
 * (or isn't set syntax), so the caller parses it as a new line instead.
 */
export function parseFollowUpSets(
  text: string,
  defaultUnit: WeightUnit,
  prev: { exerciseId?: string; sets: Pick<ParsedSet, 'weight' | 'unit' | 'reps' | 'duration'>[] },
): ParsedSet[] | null {
  const clean = normalizeLine(text);
  const last = prev.sets[prev.sets.length - 1];
  if (AGAIN.test(text.trim().toLowerCase().replace(/[.!]+$/, ''))) return last ? [{ weight: last.weight, reps: last.reps, unit: last.unit, duration: last.duration }] : null;
  if (!/^(?:[\d@x]|\s)/.test(clean) || splitNameAndData(clean).name) return null;
  const entry = prev.exerciseId ? getIndex().find(e => e.id === prev.exerciseId) : undefined;
  const ctx: SetContext = { defaultUnit, bodyweight: !!entry?.isBodyweight, timed: !!entry?.isTimed };
  const carry: Carry = { weight: last && !ctx.bodyweight ? last.weight : null, unit: last?.unit ?? defaultUnit };
  const sets = parseSetRegion(clean, ctx, carry);
  return sets.length ? sets : null;
}

/** Parse a full note into a workout, one exercise per line; number-only lines continue the lift above. */
export function parseWorkoutTextLocal(text: string, defaultUnit: WeightUnit = 'lbs'): ParsedWorkout {
  const exercises: ParsedExercise[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const prev = exercises[exercises.length - 1];
    if (prev) {
      const more = parseFollowUpSets(line, defaultUnit, { exerciseId: prev.matchedExerciseId, sets: prev.sets });
      if (more) {
        prev.sets.push(...more);
        continue;
      }
    }
    const parsed = parseLine(line, defaultUnit);
    if (parsed) exercises.push(parsed);
  }
  return {
    exercises,
    confidence: exercises.length > 0 ? 0.7 : 0,
    rawText: text,
  };
}
