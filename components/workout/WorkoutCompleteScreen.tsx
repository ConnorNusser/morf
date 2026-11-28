// Post-workout celebration. The hero is a shareable recap card (ViewShot →
import SystemSequence from '@/components/workout/rewards/SystemSequence';
import type { BonusKind, Win } from '@/lib/gamification/sessionWins';
// system share sheet): brand, session title + stats, top lift, PRs, and the
// lifter's overall standing. Below it: the career-style percentile progression
// this session earned, plus any unlocked achievements.
// White-alpha palette throughout is a named exception — this screen is always
// dark regardless of theme.
import { Text, View } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import { useTheme } from '@/contexts/ThemeContext';
import { radius, space, tint, track, trend, xpAccent } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import { getExerciseBadgeInfo } from '@/components/workout/ExerciseBadge';
import { e1rmLbs, getStrengthTier, getTierColor } from '@/lib/data/strengthStandards';
import { getTierBandProgress } from '@/lib/gamification/tierTimeline';
import AchievementBadge from '@/components/gamification/AchievementBadge';
import { ACHIEVEMENT_EMBLEMS } from '@/lib/gamification/achievementEmblems';
import FlipCard from '@/components/gamification/FlipCard';
import MuscleTierUpRow from '@/components/workout/MuscleTierUpRow';
import CareerModal from '@/components/gamification/CareerModal';
import { formatCompact } from '@/lib/gamification/careerStats';
import { RARITY_META, rarityRank } from '@/lib/gamification/rarity';
import { SessionRewards } from '@/lib/gamification/sessionRewards';
import { LevelProgress } from '@/lib/gamification/levelCurve';
import { formatXp, formatXpBreakdown, nextRankLine, upcomingTitle, xpBarSweep } from '@/lib/gamification/levelDisplay';
import { isRankUp, isTierUp, rankForLevel, rankUpLine } from '@/lib/gamification/ranks';
import RankEmblem from '@/components/gamification/RankEmblem';
import { captureAndShare } from '@/lib/ui/shareUtils';
import { getCatalogExercise } from '@/lib/workout/exerciseCatalog';
import {
  convertWeightForPreference,
  convertWeightToLbs,
  getPercentileSuffix,
} from '@/lib/utils/utils';
import { ParsedExercise, ParsedExerciseSummary } from '@/lib/workout/workoutTextParser';
import { UserProfile, UserProgress, WeightUnit, convertWeight } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  Dimensions,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View as RNView,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ViewShot, { captureRef } from 'react-native-view-shot';
import playHapticFeedback from '@/lib/utils/haptic';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Drop trailing "(Equipment)" so PR rows fit on one line.
const shortName = (s: string) => s.replace(/\s*\([^)]*\)\s*$/, '').trim();

// Generated fallback titles ("Workout - 7/9/2026") read as filler on the share
// card — swap them for a clean day-based headline.
function cardTitleFor(title: string | null | undefined): string {
  const t = (title || '').trim();
  if (t && !/^workout\b/i.test(t)) return t;
  const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  return `${day} workout`;
}

// Solid (non-alpha) card surface so ViewShot captures cleanly on the dark screen.
const CARD_BG = '#111116';
const CARD_BORDER = 'rgba(255,255,255,0.12)';
const CARD_HAIRLINE = 'rgba(255,255,255,0.08)';

interface PRInfo {
  exerciseName: string;
  exerciseId?: string;
  newPR: number;
  previousPR: number;
  improvement: number;
  percentile?: number;
}

export interface PercentileMove {
  before: number;
  after: number;
}

interface WorkoutCompleteScreenProps {
  stats: {
    exercises: number;
    sets: number;
    durationStr: string;
    volume?: number; // lbs
  };
  exercises: (ParsedExercise | ParsedExerciseSummary)[];
  userLifts: UserProgress[];
  userProfile: UserProfile | null;
  weightUnit: WeightUnit;
  onDone: () => void;
  isSmallScreen?: boolean;
  rewards?: SessionRewards | null;
  // Generated title of the just-saved session ("Push Day"); null until it lands.
  title?: string | null;
  // Overall strength percentile before → after this session.
  percentileMove?: PercentileMove | null;
  /** Ranked session wins + variable bonus + next goal (reward sequence flag). */
  wins?: Win[] | null;
  bonus?: BonusKind | null;
  nextGoal?: string | null;
}

function AchievementRewardRow({
  achievement,
}: {
  achievement: SessionRewards['newAchievements'][number];
}) {
  const accent = RARITY_META[achievement.rarity].accent;

  const front = (
    <View style={[styles.achRowFace, { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      <AchievementBadge
        icon={achievement.icon}
        emblem={ACHIEVEMENT_EMBLEMS[achievement.id]}
        rarity={achievement.rarity}
        size={34}
      />
      <View style={styles.achTextWrap}>
        <Text variant="body" weight="semiBold" style={styles.achTitle} numberOfLines={1}>
          {achievement.title}
        </Text>
        <Text variant="meta" weight="medium" style={[styles.achSub, { color: accent }]}>
          {RARITY_META[achievement.rarity].label} · unlocked
        </Text>
      </View>
      <Ionicons name="sync-outline" size={14} color="rgba(255,255,255,0.4)" />
    </View>
  );

  const back = (
    <View style={[styles.achRowFace, styles.achRowBack, { backgroundColor: tint(accent), borderColor: accent }]}>
      <View style={styles.achTextWrap}>
        <Text variant="meta" weight="semiBold" style={[styles.achSub, { color: accent }]} numberOfLines={1}>
          {achievement.title}
        </Text>
        <Text variant="meta" style={styles.achBackDesc} numberOfLines={2}>
          {achievement.description}
        </Text>
      </View>
    </View>
  );

  // height 76 absorbs the 12→14pt type-floor snap without clipping the two-line back face.
  return <FlipCard front={front} back={back} height={76} style={styles.achRowWrap} />;
}

function RewardsSection({ rewards }: { rewards: SessionRewards }) {
  const { newAchievements } = rewards;
  const shownAch = newAchievements.slice(0, 3);
  if (shownAch.length === 0) return null;

  // No artificial delay: this only mounts once async rewards land, so a delay just made it lag.
  return (
    <Animated.View entering={FadeIn.duration(400)} style={styles.rewardsSection}>
      <View style={styles.achList}>
        {shownAch.map(a => (
          <AchievementRewardRow key={a.id} achievement={a} />
        ))}
        {newAchievements.length > shownAch.length && (
          <Text variant="meta" style={styles.achMore}>
            +{newAchievements.length - shownAch.length} more unlocked
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

const EMBER_GOLD = require('@/assets/images/celebration/ember-gold.png');
const EMBER_BLUE = require('@/assets/images/celebration/ember-blue.png');
const CARD_BACKDROP = require('@/assets/images/celebration/card-backdrop.jpg');

// A glowing ember that rises from the bottom of the screen, drifts, and fades —
// the confetti replacement, built from generated glow sprites (real alpha).
const Ember = ({ delay, startX, size, sprite }: { delay: number; startX: number; size: number; sprite: number }) => {
  const translateY = useSharedValue(SCREEN_HEIGHT * (0.7 + Math.random() * 0.3));
  const translateX = useSharedValue(startX);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.6);

  useEffect(() => {
    const duration = 3200 + Math.random() * 1200;
    // One sequence per value — a second assignment would replace the first
    // animation before it ever runs.
    opacity.value = withDelay(
      delay,
      withSequence(
        withTiming(0.9, { duration: 500 }),
        withDelay(duration - 1700, withTiming(0, { duration: 1200 })),
      ),
    );
    scale.value = withDelay(delay, withSpring(1, { damping: 10 }));
    translateY.value = withDelay(
      delay,
      withTiming(-size, { duration, easing: Easing.out(Easing.quad) })
    );
    const drift = (Math.random() - 0.5) * 140;
    translateX.value = withDelay(
      delay,
      withTiming(startX + drift, { duration, easing: Easing.inOut(Easing.sin) })
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Animation runs once on mount
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.Image
      source={sprite}
      style={[styles.ember, { width: size, height: size }, animatedStyle]}
    />
  );
};

// One soft bloom behind the header on arrival — swells in, then settles low.
const BurstGlow = () => {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.6);
  useEffect(() => {
    opacity.value = withSequence(
      withTiming(0.55, { duration: 700 }),
      withDelay(1100, withTiming(0.3, { duration: 1500 })),
    );
    scale.value = withSpring(1, { damping: 12, stiffness: 60 });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Animation runs once on mount
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ scale: scale.value }] }));
  return (
    <Animated.Image source={EMBER_GOLD} style={[styles.burst, style]} />
  );
};

const AnimatedCounter = ({
  value,
  suffix = '',
  duration = 1500,
  delay = 0,
  style,
}: {
  value: number;
  suffix?: string;
  duration?: number;
  delay?: number;
  style?: any;
}) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    // Count up 0 → value via RAF rather than hard-jumping when the timeout fires.
    let raf = 0;
    let start: number | null = null;
    const begin = setTimeout(() => {
      const tick = (now: number) => {
        if (start === null) start = now;
        const p = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplayValue(Math.round(value * eased));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => { clearTimeout(begin); if (raf) cancelAnimationFrame(raf); };
  }, [value, delay, duration]);

  return (
    <Text style={style}>
      {displayValue}{suffix}
    </Text>
  );
};

// "+N XP" with the level bar sweeping from where the session started to where
// it ended (wrapping through the end when a level was crossed), and the
// newest workout's breakdown underneath.
function XpGainCard({ rewards, accent }: { rewards: SessionRewards; accent: string }) {
  const { xpGained, levelBefore, levelAfter, sessionXp, achievementXpGained } = rewards;
  const sweep = xpBarSweep(levelBefore, levelAfter);
  const breakdown = formatXpBreakdown(sessionXp, achievementXpGained);
  const reduced = useReducedMotion();
  const fill = useSharedValue(sweep.from);

  useEffect(() => {
    if (reduced) {
      fill.value = sweep.to;
      return;
    }
    const easeOut = Easing.out(Easing.cubic);
    fill.value = sweep.wraps
      ? withDelay(
          400,
          withSequence(
            withTiming(1, { duration: 650, easing: Easing.in(Easing.quad) }),
            withTiming(0, { duration: 0 }),
            withTiming(sweep.to, { duration: 650, easing: easeOut }),
          ),
        )
      : withDelay(400, withTiming(sweep.to, { duration: 1100, easing: easeOut }));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mounts once rewards land
  }, []);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    <Animated.View entering={FadeIn.duration(400)} style={styles.xpCard}>
      <View style={styles.progressHead}>
        <View style={styles.progressValueRow}>
          <Text variant="statHero" weight="bold" style={[styles.xpGain, { color: accent }]}>+</Text>
          <AnimatedCounter value={xpGained} suffix=" XP" delay={300} duration={1100} style={[styles.xpGain, { color: accent }]} />
        </View>
        <Text variant="meta" weight="bold" style={styles.progressLabel}>
          {sweep.wraps ? `LV ${levelBefore.level} → ${levelAfter.level}` : `LV ${levelAfter.level}`}
        </Text>
      </View>
      <View style={styles.xpTrack}>
        <Animated.View style={[styles.xpFill, { backgroundColor: accent }, fillStyle]} />
      </View>
      <View style={styles.xpCaptionRow}>
        <Text variant="meta" style={styles.xpBreakdown} numberOfLines={2}>
          {breakdown}
        </Text>
        <Text variant="meta" style={styles.progressValue}>
          {formatXp(levelAfter.xpToNext)} to {levelAfter.level + 1}
        </Text>
      </View>
    </Animated.View>
  );
}

// Only mounts when the session crossed a level. Reaching a new rung of the
// ladder springs the new crest in with "Promoted to Gold II" in the blended
// crest: a new METAL is a "RANK UP" with the biggest crest and a success
// haptic, a new division within the metal is "PROMOTED" with a smaller crest.
// A plain level-up keeps the "LEVEL N" banner with the crest beside it, and
// teases the next rank when it's within reach.
function LevelUpBanner({ before, after, accent }: { before: LevelProgress; after: LevelProgress; accent: string }) {
  const rankUp = isRankUp(before.level, after.level);
  const tierUp = isTierUp(before.level, after.level);
  const scale = useSharedValue(0.85);
  const crest = useSharedValue(rankUp ? 0.2 : 1);
  useEffect(() => {
    scale.value = withSpring(1, { damping: 10, stiffness: 120 });
    if (rankUp) crest.value = withDelay(250, withSpring(1, { damping: tierUp ? 6 : 8, stiffness: 140, mass: 0.8 }));
    playHapticFeedback(tierUp ? 'success' : 'heavy', false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only pop + haptic
  }, []);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const crestStyle = useAnimatedStyle(() => ({ transform: [{ scale: crest.value }] }));
  const next = upcomingTitle(after.level);
  // Always-dark screen → the light stop of the blended rank gradient.
  // Neutral like every level surface; the crest alone carries the metal.
  const color = accent;

  if (rankUp) {
    return (
      <Animated.View entering={FadeIn.duration(400)} style={[styles.levelUp, { borderColor: color, backgroundColor: tint(color) }, popStyle]}>
        <Text variant="meta" weight="bold" style={[styles.levelUpKicker, { color }]}>
          {tierUp ? 'RANK UP' : 'PROMOTED'}
        </Text>
        <Animated.View style={crestStyle}>
          <RankEmblem level={after.level} progress={after.progress} size={tierUp ? 112 : 80} showPips pipTrackColor="rgba(255,255,255,0.15)" />
        </Animated.View>
        <Text variant={tierUp ? 'heading' : 'title'} weight="bold" style={[styles.levelUpNumber, styles.levelUpCenter]}>
          {rankUpLine(rankForLevel(after.level))}
        </Text>
        <Text variant="body" weight="semiBold" style={{ color }}>
          LEVEL {after.level}
        </Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(400)} style={[styles.levelUp, { borderColor: accent, backgroundColor: tint(accent) }, popStyle]}>
      <Text variant="meta" weight="bold" style={[styles.levelUpKicker, { color: accent }]}>
        LEVEL UP
      </Text>
      <View style={styles.levelUpRow}>
        <RankEmblem level={after.level} progress={after.progress} size={56} showPips pipTrackColor="rgba(255,255,255,0.15)" />
        <View style={styles.levelUpText}>
          <Text variant="header" weight="bold" style={[styles.levelUpNumber, { color: accent }]}>
            LEVEL {after.level}
          </Text>
          <Text variant="body" weight="semiBold" style={styles.levelUpTitle}>
            {after.title}
          </Text>
        </View>
      </View>
      {next && (
        <Text variant="meta" style={styles.progressValue}>
          {nextRankLine(next)}
        </Text>
      )}
    </Animated.View>
  );
}

// Percentile sweep: before → after with the tier color. RN Animated (not
// reanimated) because `from` is dynamic and the pattern matches WorkoutStatsCard.
function ProgressionBar({ from, to, color }: { from: number; to: number; color: string }) {
  const fill = useRef(new RNAnimated.Value(Math.max(2, Math.min(100, from)))).current;
  useEffect(() => {
    RNAnimated.timing(fill, {
      toValue: Math.max(2, Math.min(100, to)),
      duration: 1100,
      delay: 500,
      useNativeDriver: false,
    }).start();
  }, [to, fill]);
  const width = fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'], extrapolate: 'clamp' });
  return (
    <View style={styles.progressTrack}>
      <RNAnimated.View style={[styles.progressFill, { width, backgroundColor: color }]} />
    </View>
  );
}

// Circular icon action with a caption — the bottom bar's share-destination unit.
function MiniAction({
  icon,
  label,
  onPress,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  accent?: boolean;
}) {
  const { currentTheme } = useTheme();
  return (
    <TouchableOpacity
      style={styles.miniAction}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <RNView
        style={[
          styles.miniCircle,
          accent && {
            backgroundColor: currentTheme.colors.primary,
            borderColor: currentTheme.colors.primary,
          },
        ]}
      >
        <Ionicons name={icon} size={22} color="#fff" />
      </RNView>
      <Text variant="meta" style={styles.miniLabel}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// The percentile progression this session earned — the Career hero's language.
function ProgressionSection({ move }: { move: PercentileMove }) {
  // A 0 "before" means this is the first percentile ever computed — a delta
  // against nothing reads as noise, so only show earned movement.
  const delta = move.before > 0 ? move.after - move.before : 0;
  const tier = getStrengthTier(move.after);
  const color = getTierColor(tier);
  const band = getTierBandProgress(move.after);

  return (
    <Animated.View entering={FadeIn.delay(400)} style={styles.progressSection}>
      <View style={styles.progressHead}>
        <Text variant="meta" weight="bold" style={styles.progressLabel}>
          OVERALL STRENGTH
        </Text>
        <View style={styles.progressValueRow}>
          {delta > 0 && (
            <Text variant="meta" weight="bold" style={{ color: trend.up }}>
              +{delta}
            </Text>
          )}
          <AnimatedCounter value={move.after} delay={500} duration={1100} style={styles.progressNum} />
          <Text variant="meta" style={styles.progressValue}>
            percentile
          </Text>
        </View>
      </View>
      <ProgressionBar from={move.before} to={move.after} color={color} />
      <Text variant="meta" style={styles.progressCaption}>
        {band.nextTier ? (
          <>
            <Text variant="meta" weight="semiBold" style={styles.progressCaptionStrong}>
              {band.toNext}
            </Text>
            {' to '}
            <Text variant="meta" weight="semiBold" style={{ color: getTierColor(band.nextTier) }}>
              {band.nextTier}
            </Text>
          </>
        ) : (
          'Max tier reached'
        )}
      </Text>
    </Animated.View>
  );
}

export default function WorkoutCompleteScreen({
  stats,
  exercises,
  userLifts,
  userProfile,
  weightUnit,
  onDone,
  isSmallScreen = false,
  rewards,
  title,
  percentileMove,
  wins,
  bonus,
  nextGoal,
}: WorkoutCompleteScreenProps) {
  const { currentTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [showAllAchievements, setShowAllAchievements] = useState(false);
  // card = framed poster on the generated backdrop; sticker = transparent
  // stats-only PNG to overlay on your own photo (IG-story style).
  const [shareMode, setShareMode] = useState<'card' | 'sticker'>('card');
  // Which card layout is showing — tap the card to flip to the next one.
  const [cardIndex, setCardIndex] = useState(0);
  const cardRotY = useSharedValue(0);
  const shareRef = useRef<ViewShot>(null);

  // Rising embers, gold-heavy with a few theme-blue sparks mixed in.
  const embers = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        delay: Math.random() * 900,
        startX: Math.random() * SCREEN_WIDTH,
        size: 16 + Math.random() * 26,
        sprite: i % 3 === 2 ? EMBER_BLUE : EMBER_GOLD,
      })),
    [],
  );

  const prs = useMemo((): PRInfo[] => {
    // The history diff is the source of truth for PRs — it covers every
    // featured lift, including secondary lifts the badge scan below misses
    // (which the app already pushes to friends). The badge scan is only the
    // fallback while rewards are still computing (or failed best-effort).
    if (rewards) {
      return rewards.newPRs.map(({ lift, previous }) => ({
        exerciseName: lift.name,
        exerciseId: lift.exerciseId,
        newPR: Math.round(lift.estimatedOneRM),
        previousPR: Math.round(previous ?? 0),
        improvement: previous !== null ? Math.round(lift.estimatedOneRM - previous) : 0,
        percentile: userLifts.find(l => l.workoutId === lift.exerciseId)?.percentileRanking,
      }));
    }

    const detectedPRs: PRInfo[] = [];
    const bodyWeightLbs = userProfile ? convertWeightToLbs(userProfile.weight.value, userProfile.weight.unit) : undefined;

    for (const exercise of exercises) {
      if (!exercise.matchedExerciseId || exercise.isCustom) continue;

      const sets = exercise.sets || [];
      if (sets.length === 0) continue;

      const badgeInfo = getExerciseBadgeInfo(
        exercise.matchedExerciseId,
        exercise.isCustom,
        sets,
        userLifts,
        bodyWeightLbs,
        userProfile?.gender,
        userProfile?.age
      );

      if (badgeInfo?.type === 'tier' && badgeInfo.isPR) {
        const exerciseInfo = getCatalogExercise(exercise.matchedExerciseId);
        const userLift = userLifts.find(l => l.workoutId === exercise.matchedExerciseId);

        const best1RM = Math.max(
          ...sets.map(set => {
            if (set.reps === 0) return 0;
            return e1rmLbs(set.weight, set.reps, set.unit);
          }),
          0
        );

        const previousPR = userLift?.personalRecord || 0;
        const improvement = previousPR > 0 ? best1RM - previousPR : 0;

        detectedPRs.push({
          exerciseName: exerciseInfo?.name || exercise.name,
          exerciseId: exercise.matchedExerciseId,
          newPR: Math.round(best1RM),
          previousPR: Math.round(previousPR),
          improvement: Math.round(improvement),
          percentile: badgeInfo.percentile,
        });
      }
    }

    return detectedPRs;
  }, [rewards, exercises, userLifts, userProfile]);

  // The single-lift brag: the highest-percentile featured lift trained this
  // session ("stronger than 85% of Bench Press lifters") — the share moment.
  const liftSpotlight = useMemo(() => {
    let best: {
      name: string;
      percentile: number;
      e1rm: number;
      weight: number;
      reps: number;
    } | null = null;
    for (const exercise of exercises) {
      if (!exercise.matchedExerciseId) continue;
      const lift = userLifts.find((l) => l.workoutId === exercise.matchedExerciseId);
      if (!lift || lift.percentileRanking <= 0) continue;
      let top: { e1rm: number; weight: number; reps: number } | null = null;
      for (const set of exercise.sets || []) {
        if ((set.weight || 0) <= 0 || (set.reps || 0) <= 0) continue;
        const e1rm = e1rmLbs(set.weight, set.reps, set.unit);
        const weightPref = set.unit === weightUnit ? set.weight : convertWeight(set.weight, set.unit, weightUnit);
        if (!top || e1rm > top.e1rm) top = { e1rm, weight: weightPref, reps: set.reps };
      }
      if (!top) continue;
      if (!best || lift.percentileRanking > best.percentile) {
        const info = getCatalogExercise(exercise.matchedExerciseId);
        best = {
          name: shortName(info?.name || exercise.name),
          percentile: lift.percentileRanking,
          e1rm: Math.round(weightUnit === 'kg' ? convertWeight(top.e1rm, 'lbs', 'kg') : top.e1rm),
          weight: Math.round(top.weight),
          reps: top.reps,
        };
      }
    }
    return best;
  }, [exercises, userLifts, weightUnit]);

  useEffect(() => {
    playHapticFeedback(prs.length > 0 ? 'success' : 'medium', false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only haptic
  }, []);

  // Celebrate diff-only PRs that land after mount too.
  const prCelebrated = useRef(false);
  useEffect(() => {
    if (prs.length === 0 || prCelebrated.current) return;
    prCelebrated.current = true;
    playHapticFeedback('success', false);
  }, [prs]);

  // "2 PRs · 1 achievement unlocked" — the session's wins, or nothing at all.
  const winsLine = useMemo(() => {
    const parts: string[] = [];
    if (prs.length > 0) parts.push(`${prs.length} ${prs.length === 1 ? 'PR' : 'PRs'}`);
    const achCount = rewards?.newAchievements.length ?? 0;
    if (achCount > 0) parts.push(`${achCount} ${achCount === 1 ? 'achievement' : 'achievements'}`);
    return parts.length > 0 ? `${parts.join(' · ')} unlocked` : null;
  }, [prs, rewards]);

  const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const volumeDisplay =
    stats.volume && stats.volume > 0
      ? `${formatCompact(Math.round(convertWeightForPreference(stats.volume, 'lbs', weightUnit)))} ${weightUnit}`
      : null;
  const overallAfter = percentileMove?.after ?? 0;

  // ---- Tailored shares: each platform gets the format it's actually used with ----
  const [copied, setCopied] = useState(false);

  // Switch the capture format first (sticker for IG overlays, card for feeds),
  // let it paint, then hand off.
  const captureAs = (mode: 'card' | 'sticker', then: () => void) => {
    playHapticFeedback('light', false);
    setShareMode(mode);
    setTimeout(then, 150);
  };

  // Instagram lives on story overlays → transparent sticker into the sheet.
  const handleInstagram = () =>
    captureAs('sticker', () => captureAndShare(shareRef as React.RefObject<ViewShot>));

  // X is text-first → a pre-written brag, no image required.
  const handlePost = () => {
    playHapticFeedback('light', false);
    const text = liftSpotlight
      ? `${liftSpotlight.name} ${liftSpotlight.e1rm} ${weightUnit} 1RM today — stronger than ${liftSpotlight.percentile}% of lifters. Tracked with morf.`
      : overallTier
        ? `Stronger than ${overallAfter}% of lifters. Tracked with morf.`
        : `${volumeDisplay ?? 'A lot'} lifted today. Tracked with morf.`;
    Linking.openURL(`https://x.com/intent/post?text=${encodeURIComponent(text)}`).catch(() => {});
  };

  // Copy puts the current card on the clipboard for anywhere else (Discord, group chats).
  const handleCopy = async () => {
    playHapticFeedback('light', false);
    try {
      const base64 = await captureRef(shareRef, { format: 'png', quality: 1, result: 'base64' });
      await Clipboard.setImageAsync(base64);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy card failed:', err);
    }
  };

  // Save drops the framed card straight into the photo library — ready for
  // lifting profiles, grid posts, or anywhere the share sheet doesn't reach.
  const [saved, setSaved] = useState(false);
  const handleSave = () =>
    captureAs('card', async () => {
      try {
        const uri = await captureRef(shareRef, { format: 'png', quality: 1 });
        const { granted } = await MediaLibrary.requestPermissionsAsync(true);
        if (!granted) return;
        await MediaLibrary.saveToLibraryAsync(uri);
        playHapticFeedback('success', false);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      } catch (err) {
        console.error('Save card failed:', err);
      }
    });

  const overallTier = overallAfter > 0 ? getStrengthTier(overallAfter) : null;

  // The rarest achievement earned this session fronts the achievement card.
  const spotlightAchievement = useMemo(() => {
    const list = rewards?.newAchievements ?? [];
    if (list.length === 0) return null;
    return [...list].sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))[0];
  }, [rewards]);

  // Card layouts on offer — tap the card to flip through them:
  // identity, lift brag, PR haul, achievement unlock, and the session's workload.
  const cardVariants = useMemo(() => {
    const v: ('overall' | 'lift' | 'prs' | 'achievement' | 'volume')[] = ['overall'];
    if (liftSpotlight) v.push('lift');
    if (prs.length > 0) v.push('prs');
    if (spotlightAchievement) v.push('achievement');
    if (volumeDisplay) v.push('volume');
    return v;
  }, [liftSpotlight, prs, spotlightAchievement, volumeDisplay]);
  const activeVariant = cardVariants[Math.min(cardIndex, cardVariants.length - 1)];

  const flipCard = () => {
    if (cardVariants.length < 2) return;
    playHapticFeedback('light', false);
    const next = (cardIndex + 1) % cardVariants.length;
    cardRotY.value = withTiming(
      90,
      { duration: 150, easing: Easing.in(Easing.quad) },
      (finished) => {
        'worklet';
        if (finished) {
          runOnJS(setCardIndex)(next);
          cardRotY.value = -90;
          cardRotY.value = withTiming(0, { duration: 150, easing: Easing.out(Easing.quad) });
        }
      },
    );
  };
  const flipStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${cardRotY.value}deg` }],
  }));

  // Middle of the card, by layout. One message per card — a single dominant
  // number the eye lands on first, one support line, and nothing that repeats.
  // (Shareable-card psychology: the hero stat carries the post; extra rows
  // read as UI, not a flex.)
  const cardBody =
    activeVariant === 'lift' && liftSpotlight ? (
      <View style={styles.cardHero}>
        <Text variant="meta" weight="bold" style={styles.cardLabel}>
          {liftSpotlight.name.toUpperCase()}
        </Text>
        <Text
          style={[
            styles.cardHeroTier,
            { color: getTierColor(getStrengthTier(liftSpotlight.percentile)) },
          ]}
        >
          {liftSpotlight.percentile}
          {getPercentileSuffix(liftSpotlight.percentile)}
        </Text>
        <Text variant="body" weight="semiBold" style={styles.cardHeroLine}>
          Stronger than {liftSpotlight.percentile}% of {liftSpotlight.name} lifters
        </Text>
        <Text variant="meta" style={styles.cardHeroMeta}>
          {liftSpotlight.e1rm} {weightUnit} 1RM
        </Text>
      </View>
    ) : activeVariant === 'volume' ? (
      <View style={styles.cardHero}>
        <Text variant="meta" weight="bold" style={styles.cardLabel}>
          WORK DONE
        </Text>
        <Text style={styles.cardHeroVolume}>{volumeDisplay}</Text>
        <Text variant="body" weight="semiBold" style={styles.cardHeroLine}>
          moved in {stats.durationStr}
        </Text>
        <Text variant="meta" style={styles.cardHeroMeta} numberOfLines={1}>
          {stats.sets} {stats.sets === 1 ? 'set' : 'sets'} · {stats.exercises}{' '}
          {stats.exercises === 1 ? 'exercise' : 'exercises'}
        </Text>
      </View>
    ) : activeVariant === 'achievement' && spotlightAchievement ? (
      <View style={styles.cardHero}>
        <AchievementBadge
          icon={spotlightAchievement.icon}
          emblem={ACHIEVEMENT_EMBLEMS[spotlightAchievement.id]}
          rarity={spotlightAchievement.rarity}
          size={84}
        />
        <Text
          variant="meta"
          weight="bold"
          style={[
            styles.cardLabel,
            styles.cardAchLabel,
            { color: RARITY_META[spotlightAchievement.rarity].accent },
          ]}
        >
          {RARITY_META[spotlightAchievement.rarity].label.toUpperCase()} · UNLOCKED
        </Text>
        <Text style={styles.cardAchTitle} numberOfLines={1}>
          {spotlightAchievement.title}
        </Text>
        <Text variant="meta" style={styles.cardAchDesc} numberOfLines={2}>
          {spotlightAchievement.description}
        </Text>
      </View>
    ) : activeVariant === 'prs' ? (
      <>
        <View style={styles.cardHero}>
          <Text style={[styles.cardHeroTier, styles.cardHeroGold]}>
            {prs.length} {prs.length === 1 ? 'PR' : 'PRs'}
          </Text>
          <Text variant="body" weight="semiBold" style={styles.cardHeroLine}>
            New personal {prs.length === 1 ? 'record' : 'records'} today
          </Text>
        </View>
        <View style={[styles.cardSection, { borderTopColor: CARD_HAIRLINE }]}>
          {prs.map((pr, index) => (
            <View key={pr.exerciseId || index} style={styles.cardRow}>
              <Text variant="body" weight="semiBold" style={styles.cardRowName} numberOfLines={1}>
                {shortName(pr.exerciseName)}
              </Text>
              <View style={styles.prValueCluster}>
                <AnimatedCounter
                  value={pr.newPR}
                  delay={600 + index * 100}
                  duration={1000}
                  style={styles.prValue}
                />
                <Text variant="meta" style={styles.prUnit}>
                  {weightUnit}
                </Text>
                {pr.improvement > 0 && (
                  <Text variant="meta" weight="bold" style={styles.improvementText}>
                    ↑{pr.improvement}
                  </Text>
                )}
                {pr.percentile != null && <TierBadge percentile={pr.percentile} size="small" />}
              </View>
            </View>
          ))}
        </View>
      </>
    ) : (
      <View style={styles.cardHero}>
        {overallTier ? (
          <>
            <Text style={[styles.cardHeroTier, { color: getTierColor(overallTier) }]}>
              {overallTier}
            </Text>
            <Text variant="body" weight="semiBold" style={styles.cardHeroLine}>
              Stronger than {overallAfter}% of lifters
            </Text>
          </>
        ) : (
          volumeDisplay && (
            <>
              <Text style={styles.cardHeroVolume}>{volumeDisplay}</Text>
              <Text variant="body" weight="semiBold" style={styles.cardHeroLine}>
                lifted today
              </Text>
            </>
          )
        )}
        <Text variant="meta" style={styles.cardHeroMeta} numberOfLines={1}>
          {cardTitleFor(title)} · {stats.durationStr}
        </Text>
      </View>
    );

  const cardContent = (
    <View style={styles.cardInner}>
      <View style={styles.cardBrandRow}>
        <Image
          source={require('@/assets/images/icon-original.png')}
          style={styles.cardLogo}
          resizeMode="contain"
        />
        <Text variant="meta" weight="semiBold" style={styles.cardBrand}>
          morf
        </Text>
        <View style={styles.flex} />
        <Text variant="meta" style={styles.cardDate}>
          {dateStr}
        </Text>
      </View>

      <View style={styles.cardBodyWrap}>{cardBody}</View>

      <View style={[styles.cardTagline, { borderTopColor: CARD_HAIRLINE }]}>
        <Text variant="meta" style={styles.cardTaglineText}>
          morf · AI strength training
        </Text>
      </View>
    </View>
  );

  return (
    <Animated.View entering={FadeIn} style={styles.container}>
      <BurstGlow />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + space.md }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, isSmallScreen && styles.contentSmall]}>
          <Animated.Text
            entering={FadeIn.delay(150)}
            style={[styles.title, !winsLine && styles.titleSolo]}
          >
            Workout Complete
          </Animated.Text>
          {winsLine && (
            <Animated.Text
              entering={FadeIn.delay(250)}
              style={[styles.subtitle, prs.length > 0 && styles.subtitleWin]}
            >
              {winsLine}
            </Animated.Text>
          )}

          {/* ---- Reward sequence: ranked wins as SYSTEM notices, bonus, next quest ---- */}
          {wins && wins.length > 0 && <SystemSequence wins={wins} bonus={bonus} nextGoal={nextGoal} />}

          {/* ---- Level: the banner only on a level-up, then the XP this session earned ---- */}
          {rewards?.leveledUp && <LevelUpBanner before={rewards.levelBefore} after={rewards.levelAfter} accent={xpAccent} />}
          {rewards && rewards.xpGained > 0 && <XpGainCard rewards={rewards} accent={xpAccent} />}

          {/* ---- The session's PRs lead: one large gold number per lift ---- */}
          {prs.length > 0 && (
            <Animated.View entering={FadeIn.delay(300)} style={styles.prHaul}>
              {prs.map((pr, index) => (
                <View
                  key={pr.exerciseId || index}
                  style={[styles.prHaulRow, index > 0 && styles.prHaulRowRule]}
                >
                  <View style={styles.flex}>
                    <Text variant="meta" weight="bold" style={styles.cardLabel} numberOfLines={1}>
                      {shortName(pr.exerciseName).toUpperCase()}
                    </Text>
                    <View style={styles.progressValueRow}>
                      <AnimatedCounter
                        value={pr.newPR}
                        delay={400 + index * 150}
                        duration={1000}
                        style={styles.prHaulValue}
                      />
                      <Text variant="body" style={styles.prUnit}>
                        {weightUnit} 1RM
                      </Text>
                    </View>
                  </View>
                  <View style={styles.prValueCluster}>
                    <Text variant="emphasis" weight="bold" style={pr.improvement > 0 ? styles.improvementText : styles.cardHeroGold}>
                      {pr.improvement > 0 ? `+${pr.improvement}` : 'First PR'}
                    </Text>
                    {pr.percentile != null && <TierBadge percentile={pr.percentile} size="small" showTooltip={false} />}
                  </View>
                </View>
              ))}
            </Animated.View>
          )}

          {/* ---- Body graph: regions that ranked up this session ---- */}
          {!!rewards?.regionTierUps.length && <MuscleTierUpRow tierUps={rewards.regionTierUps} />}

          {/* ---- Shareable recap card ---- */}
          <Animated.View entering={FadeIn.delay(350)} style={styles.cardWrap}>
            <TouchableOpacity activeOpacity={0.92} onPress={flipCard} disabled={cardVariants.length < 2}>
              <Animated.View style={flipStyle}>
                <ViewShot ref={shareRef} options={{ format: 'png', quality: 1 }}>
                  {/* One stable wrapper — swapping wrapper types would remount the
                      content and restart the PR counters on every mode toggle. */}
                  <RNView style={[styles.card, shareMode === 'sticker' && styles.cardSticker]}>
                    {shareMode === 'card' && (
                      <Image source={CARD_BACKDROP} style={styles.cardBgAbs} resizeMode="cover" />
                    )}
                    {cardContent}
                  </RNView>
                </ViewShot>
              </Animated.View>
            </TouchableOpacity>

            {cardVariants.length > 1 && (
              <RNView style={styles.dotsRow}>
                {cardVariants.map((v, i) => (
                  <RNView
                    key={v}
                    style={[
                      styles.dot,
                      i === Math.min(cardIndex, cardVariants.length - 1) && styles.dotActive,
                    ]}
                  />
                ))}
                <Text variant="meta" style={styles.dotsHint}>
                  tap card for more layouts
                </Text>
              </RNView>
            )}
          </Animated.View>

          {/* Card = the framed poster; Sticker = transparent stats to overlay on
              your own gym photo in an IG story (the Hevy-style share). */}
          <Animated.View entering={FadeIn.delay(450)} style={styles.modeRow}>
            {(['card', 'sticker'] as const).map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => {
                  playHapticFeedback('selection', false);
                  setShareMode(m);
                }}
                style={[styles.modeChip, shareMode === m && styles.modeChipActive]}
              >
                <Text
                  variant="meta"
                  weight="semiBold"
                  style={{ color: shareMode === m ? '#fff' : 'rgba(255,255,255,0.45)' }}
                >
                  {m === 'card' ? 'Card' : 'Sticker'}
                </Text>
              </TouchableOpacity>
            ))}
          </Animated.View>

          {percentileMove && percentileMove.after > 0 && <ProgressionSection move={percentileMove} />}

          {rewards?.hasRewards && <RewardsSection rewards={rewards} />}

          <Animated.View entering={FadeIn.delay(550)} style={styles.viewAllWrap}>
            <TouchableOpacity
              style={[styles.viewAllButton, { borderColor: 'rgba(255,255,255,0.18)' }]}
              onPress={() => {
                playHapticFeedback('light', false);
                setShowAllAchievements(true);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="trophy-outline" size={16} color="#fff" />
              <Text variant="meta" weight="semiBold" style={styles.viewAllText}>
                View all achievements
              </Text>
              <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.5)" />
            </TouchableOpacity>
          </Animated.View>
        </View>
      </ScrollView>

      {/* Above the content so the rise is visible; pointerEvents none in style
          keeps them from swallowing taps while they float. */}
      {embers.map((e) => (
        <Ember key={e.id} delay={e.delay} startX={e.startX} size={e.size} sprite={e.sprite} />
      ))}

      <Animated.View
        entering={FadeIn.delay(700)}
        style={[styles.buttonContainer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}
      >
        {/* Share destinations lead; Done sits on the right — the terminal
            action lives where thumbs expect to end the flow. */}
        <MiniAction icon="logo-instagram" label="Story" onPress={handleInstagram} />
        <MiniAction icon="logo-twitter" label="Post" onPress={handlePost} />
        <MiniAction
          icon={copied ? 'checkmark' : 'copy-outline'}
          label={copied ? 'Copied' : 'Copy'}
          onPress={handleCopy}
        />
        <MiniAction
          icon={saved ? 'checkmark' : 'download-outline'}
          label={saved ? 'Saved' : 'Save'}
          onPress={handleSave}
          accent
        />
        <RNView style={styles.actionSpacer} />
        <MiniAction icon="chevron-down" label="Done" onPress={onDone} />
      </Animated.View>

      <CareerModal visible={showAllAchievements} onClose={() => setShowAllAchievements(false)} />
    </Animated.View>
  );
}

// White-alpha palette is a named exception (screen is always dark); 28/32/36 rhythm is structural.
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: { flex: 1 },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  content: {
    paddingHorizontal: space.section,
    paddingBottom: 40,
  },
  contentSmall: {
    paddingHorizontal: space.lg,
  },
  title: {
    fontSize: type.statHero,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    marginBottom: space.sm,
  },
  titleSolo: {
    marginBottom: space.section,
  },
  subtitle: {
    fontSize: type.body,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    marginBottom: space.section,
  },

  subtitleWin: {
    color: '#FFD700',
    fontWeight: '600',
  },
  prHaul: {
    width: '100%',
    marginBottom: space.section,
  },
  prHaulRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  prHaulRowRule: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CARD_HAIRLINE,
  },
  prHaulValue: {
    fontSize: type.header,
    fontWeight: '800',
    color: '#FFD700',
    letterSpacing: track.display,
    fontVariant: ['tabular-nums'],
  },

  cardWrap: {
    width: '100%',
    marginBottom: space.md,
  },
  card: {
    backgroundColor: CARD_BG,
    borderColor: CARD_BORDER,
    borderWidth: 1,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  cardBgAbs: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },
  cardSticker: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  // Poster proportions: ~4:5 at full-width, so it drops into feeds cleanly.
  cardInner: {
    padding: space.xl,
    minHeight: 440,
  },
  cardBodyWrap: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  cardHero: {
    alignItems: 'center',
    paddingVertical: space.lg,
  },
  // The tier letter is the app's display glyph (Career hero uses 72) — sized
  // for the card, same named type-scale exception.
  cardHeroTier: {
    fontSize: 56,
    fontWeight: '800',
    lineHeight: 62,
  },
  cardHeroVolume: {
    fontSize: type.header,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: track.display,
  },
  cardHeroLine: {
    color: '#fff',
    marginTop: space.xs,
  },
  cardHeroMeta: {
    color: 'rgba(255,255,255,0.55)',
    marginTop: space.sm,
  },
  cardTagline: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.md,
    alignItems: 'center',
  },
  cardTaglineText: {
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: track.caps,
  },
  modeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.sm,
    marginBottom: 28,
  },
  modeChip: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  modeChipActive: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.4)',
  },
  cardBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginBottom: space.lg,
  },
  cardLogo: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  cardBrand: {
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: track.caps,
  },
  cardDate: {
    color: 'rgba(255,255,255,0.4)',
  },
  cardSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.md,
    marginBottom: space.md,
  },
  cardLabel: {
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: track.caps,
    marginBottom: space.sm,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.xs,
  },
  cardRowName: {
    color: '#fff',
    flexShrink: 1,
  },
  cardRowValue: {
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },
  prValueCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  prValue: {
    fontSize: type.emphasis,
    fontWeight: '700',
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },
  prUnit: {
    color: 'rgba(255,255,255,0.5)',
  },
  improvementText: {
    color: trend.up,
  },
  progressSection: {
    width: '100%',
    marginBottom: 28,
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm,
  },
  progressLabel: {
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: track.caps,
  },
  progressValue: {
    color: 'rgba(255,255,255,0.55)',
  },
  progressValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.xs,
  },
  progressNum: {
    fontSize: type.emphasis,
    fontWeight: '700',
    color: '#fff',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  progressCaption: {
    color: 'rgba(255,255,255,0.45)',
    marginTop: space.sm,
    textAlign: 'right',
  },
  progressCaptionStrong: {
    color: 'rgba(255,255,255,0.75)',
  },

  rewardsSection: {
    width: '100%',
    marginBottom: 28,
  },

  // XP / level (lime accent from lib/ui/tokens)
  xpCard: {
    width: '100%',
    marginBottom: space.section,
  },
  xpGain: {
    fontSize: type.statHero,
    fontWeight: '800',
    color: xpAccent,
    letterSpacing: track.display,
    fontVariant: ['tabular-nums'],
  },
  xpTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: xpAccent,
  },
  xpCaptionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space.md,
    marginTop: space.sm,
  },
  xpBreakdown: {
    flex: 1,
    color: 'rgba(255,255,255,0.6)',
  },
  levelUp: {
    width: '100%',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.lg,
    paddingHorizontal: space.lg,
    marginBottom: space.section,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: xpAccent,
    backgroundColor: tint(xpAccent),
  },
  levelUpKicker: {
    color: xpAccent,
    letterSpacing: track.caps,
  },
  levelUpNumber: {
    color: '#fff',
    letterSpacing: track.display,
  },
  levelUpTitle: {
    color: xpAccent,
  },
  levelUpCenter: {
    textAlign: 'center',
  },
  levelUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  levelUpText: {
    alignItems: 'flex-start',
  },
  achList: {
    width: '100%',
    gap: space.md,
  },
  achRowWrap: {
    width: '100%',
  },
  achRowFace: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  achRowBack: {
    paddingVertical: space.md,
  },
  achTextWrap: {
    flex: 1,
  },
  achTitle: {
    color: '#fff',
  },
  achSub: {
    marginTop: 1,
  },
  achBackDesc: {
    color: '#fff',
    marginTop: 2,
    lineHeight: lineHeightFor(type.meta),
  },
  achMore: {
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
  },
  viewAllWrap: {
    width: '100%',
  },
  // White-alpha border is the dark-screen palette exception.
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  viewAllText: {
    color: '#fff',
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.lg,
    paddingHorizontal: space.section,
    paddingTop: space.lg,
  },
  actionSpacer: {
    flex: 1,
  },
  miniAction: {
    alignItems: 'center',
    gap: space.xs,
  },
  // Rounded squares (radius.card), matching the app's tile shape language.
  miniCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.card,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  miniLabel: {
    color: 'rgba(255,255,255,0.5)',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.md,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  dotActive: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  dotsHint: {
    color: 'rgba(255,255,255,0.35)',
    marginLeft: space.xs,
  },
  cardHeroGold: {
    color: '#FFD700',
  },
  cardAchLabel: {
    marginTop: space.lg,
    marginBottom: 0,
  },
  cardAchTitle: {
    fontSize: type.header,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: track.display,
    marginTop: space.sm,
    textAlign: 'center',
  },
  cardAchDesc: {
    color: 'rgba(255,255,255,0.55)',
    marginTop: space.sm,
    textAlign: 'center',
    lineHeight: lineHeightFor(type.meta),
  },
  ember: {
    position: 'absolute',
    top: 0,
    left: 0,
    pointerEvents: 'none',
  },
  // Soft bloom behind the header; sized off the screen so it reads as light, not a sprite.
  burst: {
    position: 'absolute',
    top: -SCREEN_WIDTH * 0.35,
    alignSelf: 'center',
    width: SCREEN_WIDTH * 1.3,
    height: SCREEN_WIDTH * 1.3,
    pointerEvents: 'none',
  },
});
