import AchievementModal, { AchievementModalItem } from '@/components/gamification/AchievementModal';
import { Text, useInk } from '@/components/Themed';
import StatusActionChip from '@/components/ui/StatusActionChip';
import StatusLikeButton from '@/components/ui/StatusLikeButton';
import StatusPanel from '@/components/ui/StatusPanel';
import { achievementMeta } from '@/lib/gamification/achievementMeta';
import { FeedWorkout } from '@/lib/services/feedService';
import { space } from '@/lib/ui/tokens';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import PostHeader from './PostHeader';
import PRBadge from './PRBadge';
import WorkoutPostStats from './WorkoutPostStats';

const MAX_EXERCISES = 3;

interface FeedCardProps {
  workout: FeedWorkout;
  onPress: (workout: FeedWorkout) => void;
  onUserPress?: (workout: FeedWorkout) => void;
  onLike?: (workoutId: string) => void;
  onComment?: (workout: FeedWorkout) => void;
  currentUserId?: string | null;
  weightUnit?: WeightUnit;
}

function FeedCard({ workout, onPress, onUserPress, onLike, onComment, currentUserId, weightUnit = 'lbs' }: FeedCardProps) {
  const ink = useInk();
  const feedData = workout.feed_data;
  const [spotlight, setSpotlight] = useState<AchievementModalItem | null>(null);
  // Unknown ids (older app versions) resolve to null and drop out silently.
  const earned = useMemo(
    () => (feedData?.achievement_ids ?? []).map(achievementMeta).filter(m => m != null).slice(0, 3),
    [feedData?.achievement_ids],
  );

  const likes = feedData?.likes ?? [];
  const liked = !!currentUserId && likes.some(l => l.user_id === currentUserId);
  const hidden = workout.exercises.length - MAX_EXERCISES;

  return (
    <TouchableOpacity onPress={() => onPress(workout)} activeOpacity={0.9}>
      <StatusPanel style={styles.card}>
        <PostHeader post={workout} onPress={() => onUserPress?.(workout)} />

        <View style={styles.title}>
          <Text variant="title" weight="semiBold" tone="primary" numberOfLines={2}>
            {workout.title}
          </Text>
          <PRBadge count={feedData?.pr_count} />
        </View>

        <WorkoutPostStats workout={workout} weightUnit={weightUnit} />

        {workout.exercises.length > 0 && (
          <View style={styles.exercises}>
            {workout.exercises.slice(0, MAX_EXERCISES).map((ex, i) => (
              <View key={i} style={styles.exerciseRow}>
                <Text variant="body" tone="primary" numberOfLines={1} style={styles.exerciseName}>
                  {ex.name}
                </Text>
                <Text variant="meta" tone="secondary" style={styles.bestSet}>
                  {ex.bestSet}
                </Text>
              </View>
            ))}
            {hidden > 0 && (
              <Text variant="meta" tone="muted">
                {hidden} more
              </Text>
            )}
          </View>
        )}

        {earned.map(m => (
          <TouchableOpacity
            key={m.id}
            style={styles.achievement}
            activeOpacity={0.7}
            hitSlop={6}
            onPress={() => setSpotlight({ ...m, earnedLabel: `@${workout.username}` })}
            accessibilityRole="button"
          >
            <Ionicons name="ribbon-outline" size={16} color={ink.muted} />
            <Text variant="meta" tone="secondary" numberOfLines={1}>
              Unlocked {m.title}
            </Text>
          </TouchableOpacity>
        ))}

        <View style={styles.actions}>
          <StatusLikeButton liked={liked} count={likes.length} onToggle={() => onLike?.(workout.id)} />
          <StatusActionChip
            icon="chatbubble-outline"
            count={feedData?.comments?.length}
            onPress={() => onComment?.(workout)}
            accessibilityLabel="Comments"
          />
        </View>

        <AchievementModal item={spotlight} onClose={() => setSpotlight(null)} />
      </StatusPanel>
    </TouchableOpacity>
  );
}

export default React.memo(FeedCard);

const styles = StyleSheet.create({
  card: { gap: space.lg, marginTop: space.md },
  title: { gap: space.sm },
  exercises: { gap: space.sm },
  exerciseRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  exerciseName: { flex: 1 },
  bestSet: { fontVariant: ['tabular-nums'] },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
});
