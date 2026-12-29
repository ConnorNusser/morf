// One comment, shared by post comments and workout threads. Your own comments
// swipe left to delete.
import { Text } from '@/components/Themed';
import StatusLikeButton from '@/components/ui/StatusLikeButton';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/contexts/ThemeContext';
import { FeedComment } from '@/lib/services/feedService';
import { readableInkOn } from '@/lib/ui/contrast';
import { formatRelativeTime } from '@/lib/ui/formatters';
import { danger, radius, space } from '@/lib/ui/tokens';
import playHapticFeedback from '@/lib/utils/haptic';
import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

interface CommentItemProps {
  comment: FeedComment;
  currentUserId: string | null;
  onDelete: (commentId: string) => void;
  onLike: (commentId: string) => void;
  onUserPress: (userId: string, username: string, profilePictureUrl?: string) => void;
}

export default function CommentItem({ comment, currentUserId, onDelete, onLike, onUserPress }: CommentItemProps) {
  const { currentTheme } = useTheme();
  const swipeableRef = useRef<Swipeable>(null);
  const likes = comment.likes ?? [];
  const liked = !!currentUserId && likes.some(l => l.user_id === currentUserId);
  const openUser = () => onUserPress(comment.user_id, comment.username, comment.profile_picture_url);

  const handleDelete = () => {
    playHapticFeedback('medium', false);
    swipeableRef.current?.close();
    onDelete(comment.id);
  };

  // Opaque background so the delete action stays hidden until swiped.
  const body = (
    <View style={[styles.row, { backgroundColor: currentTheme.colors.background }]}>
      <TouchableOpacity onPress={openUser} activeOpacity={0.7}>
        <UserAvatar uri={comment.profile_picture_url} username={comment.username} size={36} />
      </TouchableOpacity>
      <View style={styles.content}>
        <TouchableOpacity onPress={openUser} activeOpacity={0.7} style={styles.byline}>
          <Text variant="meta" weight="semiBold" tone="primary" numberOfLines={1} style={styles.name}>
            {comment.username}
          </Text>
          <Text variant="meta" tone="muted">
            {formatRelativeTime(new Date(comment.created_at))}
          </Text>
        </TouchableOpacity>
        <Text variant="body" tone="primary">
          {comment.text}
        </Text>
      </View>
      <StatusLikeButton liked={liked} count={likes.length} onToggle={() => onLike(comment.id)} />
    </View>
  );

  if (comment.user_id !== currentUserId) return body;
  return (
    <Swipeable
      ref={swipeableRef}
      overshootRight={false}
      friction={2}
      renderRightActions={() => (
        <TouchableOpacity style={styles.delete} onPress={handleDelete} accessibilityRole="button" accessibilityLabel="Delete comment">
          <Ionicons name="trash-outline" size={20} color={readableInkOn(danger)} />
        </TouchableOpacity>
      )}
    >
      {body}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingVertical: space.sm },
  content: { flex: 1, gap: space.xs },
  byline: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flexShrink: 1 },
  delete: {
    width: 72,
    marginLeft: space.sm,
    borderRadius: radius.control,
    backgroundColor: danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
