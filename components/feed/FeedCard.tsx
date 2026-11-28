import AchievementBadge from '@/components/gamification/AchievementBadge';
import AchievementModal, { AchievementModalItem } from '@/components/gamification/AchievementModal';
import { Text, View } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import Badge from '@/components/ui/Badge';
import RankAvatar from '@/components/ui/RankAvatar';
import StatusActionChip from '@/components/ui/StatusActionChip';
import StatusLikeButton from '@/components/ui/StatusLikeButton';
import StatusPanel, { StatusFontContext } from '@/components/ui/StatusPanel';
import StatusTag from '@/components/ui/StatusTag';
import { statusAccent } from '@/lib/ui/status';
import { useTheme } from '@/contexts/ThemeContext';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { achievementMeta } from '@/lib/gamification/achievementMeta';
import { formatDurationWords, formatRelativeTime } from '@/lib/ui/formatters';
import { calculatePPLBreakdown, PPL_COLORS, PPL_LABELS } from '@/lib/data/pplCategories';
import { getStrengthTier, getTierColor, StrengthTier } from '@/lib/data/strengthStandards';
import { WorkoutSummary } from '@/lib/services/feedService';
import { UserStrengthSummary } from '@/lib/services/userSyncService';
import { space } from '@/lib/ui/tokens';
import { formatDistance, formatDuration as formatCardioDuration, formatVolume } from '@/lib/utils/utils';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View as RNView } from 'react-native';
import LevelChip from './LevelChip';

export type FeedWorkout = WorkoutSummary & {
  username: string;
  profile_picture_url?: string;
  user_id: string;
};

interface FeedCardProps {
  workout: FeedWorkout;
  onPress: (workout: FeedWorkout) => void;
  onUserPress?: (workout: FeedWorkout) => void;
  onLike?: (workoutId: string) => void;
  onComment?: (workout: FeedWorkout) => void;
  currentUserId?: string | null;
  weightUnit?: WeightUnit;
  /** Author's overall strength — colors the username and shows their percentile. */
  overallStrength?: UserStrengthSummary;
  /** Author's synced level — a quiet "Lv N" chip after the percentile; omitted when unknown. */
  authorLevel?: number;
  /** Animate the avatar's rank ring (the feed turns this off for offscreen rows). */
  avatarAnimated?: boolean;
}


function FeedCard({ workout, onPress, onUserPress, onLike, onComment, currentUserId, weightUnit = 'lbs', overallStrength, authorLevel, avatarAnimated }: FeedCardProps) {
  const { currentTheme } = useTheme();
  const feedData = workout.feed_data;
  const hasPRs = (feedData?.pr_count ?? 0) > 0;
  // Unknown ids (older app versions) resolve to null and drop out silently.
  const earned = useMemo(
    () => (feedData?.achievement_ids ?? []).map(achievementMeta).filter(m => m != null),
    [feedData?.achievement_ids],
  );
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);

  const handleLike = () => onLike?.(workout.id);

  // Only show tier for workouts with tracked lifts (pr_count > 0).
  const strengthLevel = hasPRs ? (feedData?.strength_level as StrengthTier | undefined) : undefined;

  const likes = feedData?.likes || [];
  const likeCount = likes.length;
  const userHasLiked = currentUserId ? likes.some(l => l.user_id === currentUserId) : false;

  const comments = feedData?.comments || [];
  const commentCount = comments.length;

  const accent = statusAccent(currentTheme);
  const stats = useMemo(() => {
    const out: { label: string; value: string }[] = [
      { label: 'Exercises', value: String(workout.exercise_count) },
      { label: 'Time', value: formatDurationWords(workout.duration_seconds) },
    ];
    if (workout.total_volume > 0) out.push({ label: 'Volume', value: formatVolume(workout.total_volume, weightUnit) });
    else if ((workout.total_distance_meters ?? 0) > 0) out.push({ label: 'Distance', value: formatDistance(workout.total_distance_meters ?? 0) });
    else if ((workout.total_cardio_seconds ?? 0) > 0) out.push({ label: 'Cardio', value: formatCardioDuration(workout.total_cardio_seconds ?? 0) });
    return out;
  }, [workout, weightUnit]);

  const pplBreakdown = useMemo(() =>
    calculatePPLBreakdown(workout.exercises),
    [workout.exercises]
  );

  return (
    <TouchableOpacity onPress={() => onPress(workout)} activeOpacity={0.9}>
    <StatusPanel title="Session log" strength="soft" style={styles.container}>
    {/* Body copy in the system face; Orbitron only for numbers (opted in below). */}
    <StatusFontContext.Provider value={false}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.userInfo} onPress={() => onUserPress?.(workout)} activeOpacity={0.7}>
          <RankAvatar uri={workout.profile_picture_url} username={workout.username} size={36} level={authorLevel} animated={avatarAnimated} />
          <View style={styles.who}>
            <RNView style={styles.nameRow}>
              <Text variant="body" weight="semiBold" tone="primary" numberOfLines={1} style={styles.name}>
                @{workout.username}
              </Text>
              <LevelChip level={authorLevel} />
            </RNView>
            <Text variant="meta" tone="muted" numberOfLines={1}>
              {formatRelativeTime(workout.created_at)}
              {overallStrength ? (
                <>
                  {' · '}
                  <Text variant="meta" weight="semiBold" style={{ color: getTierColor(overallStrength.tier) }}>
                    {overallStrength.percentile}th pct
                  </Text>
                </>
              ) : null}
            </Text>
          </View>
        </TouchableOpacity>
        {strengthLevel ? (
          <StatusFontContext.Provider value={true}>
            <Text variant="title" weight="bold" style={{ color: getTierColor(strengthLevel) }}>
              {strengthLevel.replace('-', '−')}
            </Text>
          </StatusFontContext.Provider>
        ) : null}
      </View>

      <View style={styles.titleBlock}>
        <Text variant="emphasis" weight="bold" tone="primary" numberOfLines={2}>
          {workout.title}
        </Text>
        {hasPRs && feedData ? (
          <StatusTag tag={feedData.pr_count === 1 ? 'New record' : `${feedData.pr_count} new records`} />
        ) : null}
      </View>

      {/* Tap a badge for the full-screen spotlight. */}
      {earned.length > 0 && (
        <View style={styles.achRow}>
          {earned.slice(0, 3).map(m => (
            <TouchableOpacity
              key={m.id}
              style={styles.achItem}
              activeOpacity={0.7}
              hitSlop={6}
              onPress={() => setSpotlight({ ...m, earnedLabel: `@${workout.username}` })}
              accessibilityRole="button"
              accessibilityLabel={m.title}
            >
              <AchievementBadge icon={m.icon} emblem={emblemFor(m.id)} rarity={m.rarity} size={22} />
              <Text variant="meta" tone="secondary" numberOfLines={1}>
                {m.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Stat strip: three readouts, Orbitron numbers over muted labels. */}
      <View style={[styles.strip, { borderColor: accent + '33' }]}>
        {stats.map((st, i) => (
          <View key={st.label} style={[styles.stripCell, i > 0 && { borderLeftColor: accent + '26', borderLeftWidth: StyleSheet.hairlineWidth }]}>
            <StatusFontContext.Provider value={true}>
              <Text variant="body" weight="bold" tone="primary" numberOfLines={1} adjustsFontSizeToFit>
                {st.value}
              </Text>
            </StatusFontContext.Provider>
            <Text variant="meta" tone="muted" numberOfLines={1}>
              {st.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Push / pull / legs as one thin proportion bar with a quiet legend. */}
      {pplBreakdown.total > 0 && (
        <View style={styles.split}>
          <View style={styles.splitBar}>
            {(['push', 'pull', 'legs'] as const)
              .filter(c => pplBreakdown.counts[c] > 0)
              .map(c => (
                <View key={c} style={{ flex: pplBreakdown.counts[c], backgroundColor: PPL_COLORS[c] }} />
              ))}
          </View>
          <View style={styles.splitLegend}>
            {(['push', 'pull', 'legs'] as const)
              .filter(c => pplBreakdown.counts[c] > 0)
              .map(c => (
                <RNView key={c} style={styles.legendItem}>
                  <View style={[styles.pplDot, { backgroundColor: PPL_COLORS[c] }]} />
                  <Text variant="meta" tone="muted">
                    {PPL_LABELS[c]} {pplBreakdown.counts[c]}
                  </Text>
                </RNView>
              ))}
          </View>
        </View>
      )}

      {workout.exercises.length > 0 && (
        <View style={styles.exercises}>
          {workout.exercises.slice(0, 3).map((ex, i) => {
            const t = ex.percentile && ex.percentile > 0 ? getStrengthTier(ex.percentile) : null;
            return (
              <View key={i} style={[styles.exerciseRow, i > 0 && { borderTopColor: accent + '1F', borderTopWidth: StyleSheet.hairlineWidth }]}>
                <Text variant="body" tone="primary" numberOfLines={1} style={styles.exerciseName}>
                  {ex.name}
                </Text>
                <StatusFontContext.Provider value={true}>
                  <Text variant="meta" tone="secondary" style={styles.bestSet}>
                    {ex.bestSet}
                  </Text>
                  <Text variant="meta" weight="bold" style={[styles.exTier, { color: t ? getTierColor(t) : 'transparent' }]}>
                    {t ? t.replace('-', '−') : '·'}
                  </Text>
                </StatusFontContext.Provider>
              </View>
            );
          })}
          {workout.exercises.length > 3 && (
            <Text variant="meta" tone="muted" style={styles.moreExercises}>
              +{workout.exercises.length - 3} more
            </Text>
          )}
        </View>
      )}
    </StatusFontContext.Provider>

      <View style={styles.actionBar}>
        <View style={styles.actionLeft}>
          <StatusLikeButton liked={userHasLiked} count={likeCount} onToggle={handleLike} />
          <StatusActionChip
            icon="chatbubble-outline"
            count={commentCount}
            onPress={() => onComment?.(workout)}
            accessibilityLabel="Comments"
          />
        </View>
      </View>

      <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} />
    </StatusPanel>
    </TouchableOpacity>
  );
}

export default React.memo(FeedCard);

const styles = StyleSheet.create({
  container: { gap: space.md, marginTop: space.xl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md },
  userInfo: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, flex: 1 },
  who: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1 },
  titleBlock: { gap: space.xs },
  achRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  achItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: 160 },
  strip: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: space.sm },
  stripCell: { flex: 1, paddingHorizontal: space.sm, gap: 2 },
  split: { gap: space.xs },
  splitBar: { flexDirection: 'row', height: 3, borderRadius: 1, overflow: 'hidden', gap: 2 },
  splitLegend: { flexDirection: 'row', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pplDot: { width: 6, height: 6, borderRadius: 3 },
  exercises: {},
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  exerciseName: { flex: 1 },
  bestSet: { fontVariant: ['tabular-nums'] },
  exTier: { minWidth: 28, textAlign: 'right' },
  moreExercises: { paddingTop: space.xs },
  actionBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xs },
  actionLeft: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
