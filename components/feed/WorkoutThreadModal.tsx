// A posted workout in full: every exercise and set, then the comments.
import { Text, useInk } from '@/components/Themed';
import TierBadge from '@/components/TierBadge';
import Badge from '@/components/ui/Badge';
import Divider from '@/components/ui/Divider';
import ScreenModal from '@/components/ui/ScreenModal';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusLikeButton from '@/components/ui/StatusLikeButton';
import { usePauseVideosWhileOpen } from '@/contexts/VideoPlayerContext';
import { getStrengthTier } from '@/lib/data/strengthStandards';
import { feedService, FeedWorkout, toggleLikeFor, WorkoutExerciseSummary } from '@/lib/services/feedService';
import { screenGutter, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { formatSet } from '@/lib/utils/utils';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import CommentInput from './CommentInput';
import CommentItem from './CommentItem';
import PostHeader from './PostHeader';
import PRBadge from './PRBadge';
import WorkoutPostStats from './WorkoutPostStats';

interface WorkoutThreadModalProps {
  visible: boolean;
  onClose: () => void;
  workout: FeedWorkout | null;
  currentUserId: string | null;
  onLike?: () => void;
  onWorkoutUpdated?: (workout: FeedWorkout) => void;
  onUserPress?: (userId: string, username: string, profilePictureUrl?: string) => void;
  weightUnit?: WeightUnit;
}

/** One exercise; tap to see every set when the post carries them. */
function ExerciseRow({ exercise }: { exercise: WorkoutExerciseSummary }) {
  const ink = useInk();
  const [expanded, setExpanded] = useState(false);
  const sets = exercise.allSets ?? [];

  return (
    <View>
      <TouchableOpacity
        style={styles.exerciseRow}
        activeOpacity={0.7}
        disabled={sets.length === 0}
        onPress={() => {
          playHapticFeedback('light', false);
          setExpanded(open => !open);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.flex}>
          <Text variant="body" weight="medium" tone="primary">
            {exercise.name}
          </Text>
          <Text variant="meta" tone="muted">
            {sets.length > 0 ? `${exercise.sets} ${exercise.sets === 1 ? 'set' : 'sets'} · ` : ''}
            {exercise.bestSet}
          </Text>
        </View>
        {exercise.percentile ? (
          <TierBadge tier={getStrengthTier(exercise.percentile)} size="medium" variant="text" showTooltip={false} />
        ) : null}
        {sets.length > 0 && <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={ink.muted} />}
      </TouchableOpacity>

      {expanded &&
        sets.map((set, i) => (
          <View key={i} style={styles.setRow}>
            <Text variant="meta" tone="muted" style={styles.setNumber}>
              Set {set.setNumber}
            </Text>
            <Text variant="meta" tone="primary" style={styles.setValue}>
              {formatSet(set, { trackingType: exercise.trackingType, showUnit: true })}
            </Text>
            {set.isPersonalRecord && <Badge label="Best" />}
          </View>
        ))}
    </View>
  );
}

export default function WorkoutThreadModal({
  visible,
  onClose,
  workout,
  currentUserId,
  onLike,
  onWorkoutUpdated,
  onUserPress,
  weightUnit = 'lbs',
}: WorkoutThreadModalProps) {
  usePauseVideosWhileOpen(visible);
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  if (!workout) return null;

  const feedData = workout.feed_data;
  const likes = feedData?.likes ?? [];
  const comments = feedData?.comments ?? [];

  const handleUserTap = (userId: string, username: string, profilePictureUrl?: string) => {
    onClose();
    onUserPress?.(userId, username, profilePictureUrl);
  };

  const publishComments = (next: typeof comments) =>
    onWorkoutUpdated?.({ ...workout, feed_data: { ...feedData, comments: next } });

  const handleSubmitComment = async () => {
    const text = commentText.trim();
    if (!text || isSubmitting) return;

    Keyboard.dismiss();
    setIsSubmitting(true);
    const newComment = await feedService.addComment(workout.id, text);
    setIsSubmitting(false);
    if (!newComment) return;

    setCommentText('');
    publishComments([...comments, newComment]);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const handleDeleteComment = async (commentId: string) => {
    if (await feedService.deleteComment(workout.id, commentId)) {
      publishComments(comments.filter(c => c.id !== commentId));
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (await feedService.toggleWorkoutCommentLike(workout.id, commentId)) {
      publishComments(comments.map(c => (c.id === commentId ? { ...c, likes: toggleLikeFor(c.likes, currentUserId) } : c)));
    }
  };

  return (
    <ScreenModal visible={visible} onClose={onClose} title={workout.title}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <PostHeader
            post={workout}
            onPress={() => handleUserTap(workout.user_id, workout.username, workout.profile_picture_url)}
          />
          <PRBadge count={feedData?.pr_count} />
          <WorkoutPostStats workout={workout} weightUnit={weightUnit} />

          <View>
            {workout.exercises.map((ex, i) => (
              <React.Fragment key={`${workout.id}-${i}`}>
                {i > 0 && <Divider />}
                <ExerciseRow exercise={ex} />
              </React.Fragment>
            ))}
          </View>

          <StatusLikeButton
            liked={!!currentUserId && likes.some(l => l.user_id === currentUserId)}
            count={likes.length}
            onToggle={() => onLike?.()}
            style={styles.like}
          />

          <View>
            <SectionLabel>Comments</SectionLabel>
            {comments.length === 0 ? (
              <Text variant="meta" tone="muted">
                No comments yet
              </Text>
            ) : (
              comments.map(comment => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  currentUserId={currentUserId}
                  onDelete={handleDeleteComment}
                  onLike={handleLikeComment}
                  onUserPress={handleUserTap}
                />
              ))
            )}
          </View>
        </ScrollView>

        <View style={styles.inputBar}>
          <CommentInput
            value={commentText}
            onChangeText={setCommentText}
            onSubmit={handleSubmitComment}
            submitting={isSubmitting}
          />
        </View>
      </KeyboardAvoidingView>
    </ScreenModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: screenGutter, gap: space.xl },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
  setNumber: { width: 52 },
  setValue: { flex: 1, fontVariant: ['tabular-nums'] },
  like: { alignSelf: 'flex-start' },
  inputBar: { paddingHorizontal: screenGutter, paddingVertical: space.sm },
});
