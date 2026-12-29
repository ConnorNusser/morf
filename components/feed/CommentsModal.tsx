import { Text } from '@/components/Themed';
import EmptyState from '@/components/ui/EmptyState';
import { useTheme } from '@/contexts/ThemeContext';
import { usePauseVideosWhileOpen } from '@/contexts/VideoPlayerContext';
import { feedService, FeedPost, toggleLikeFor } from '@/lib/services/feedService';
import { notificationService } from '@/lib/services/notificationService';
import { surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  InputAccessoryView,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import CommentInput from './CommentInput';
import CommentItem from './CommentItem';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const COMMENTS_INPUT_ACCESSORY_ID = 'commentsInputAccessory';

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
  post: FeedPost | null;
  currentUserId: string | null;
  currentUsername?: string;
  onPostUpdated?: (post: FeedPost) => void;
  onUserPress?: (userId: string, username: string, profilePictureUrl?: string) => void;
}

export default function CommentsModal({
  visible,
  onClose,
  post,
  currentUserId,
  currentUsername,
  onPostUpdated,
  onUserPress,
}: CommentsModalProps) {
  const { currentTheme } = useTheme();
  usePauseVideosWhileOpen(visible);
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardWillShow', () => {
      setIsKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener('keyboardWillHide', () => {
      setIsKeyboardVisible(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) {
      Keyboard.dismiss();
      inputRef.current?.blur();
      setIsKeyboardVisible(false);
    }
  }, [visible]);

  if (!post) return null;

  const feedData = post.feed_data;
  const comments = feedData?.comments || [];

  const publishComments = (next: typeof comments) =>
    onPostUpdated?.({ ...post, feed_data: { ...feedData, comments: next } });

  const handleSubmitComment = async () => {
    const text = commentText.trim();
    if (!text || isSubmitting) return;

    Keyboard.dismiss();
    setIsSubmitting(true);
    const newComment = await feedService.addPostComment(post.id, text);
    setIsSubmitting(false);
    if (!newComment) return;

    if (post.user_id !== currentUserId && currentUserId && currentUsername) {
      notificationService
        .notifyPostComment(post.user_id, currentUserId, currentUsername, text)
        .catch(err => console.error('Error sending comment notification:', err));
    }
    setCommentText('');
    publishComments([...comments, newComment]);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const handleDeleteComment = async (commentId: string) => {
    if (await feedService.deletePostComment(post.id, commentId)) {
      publishComments(comments.filter(c => c.id !== commentId));
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (await feedService.togglePostCommentLike(post.id, commentId)) {
      publishComments(comments.map(c => (c.id === commentId ? { ...c, likes: toggleLikeFor(c.likes, currentUserId) } : c)));
    }
  };

  const handleClose = () => {
    Keyboard.dismiss();
    inputRef.current?.blur();
    onClose();
  };

  const handleUserTap = (userId: string, username: string, profilePictureUrl?: string) => {
    handleClose();
    onUserPress?.(userId, username, profilePictureUrl);
  };

  const { background } = currentTheme.colors;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <View style={styles.modalWrapper}>
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View style={[styles.sheet, { backgroundColor: background }, isKeyboardVisible && styles.sheetExpanded]}>
          <View style={styles.header}>
            <View style={[styles.handle, { backgroundColor: currentTheme.colors.border }]} />
            <Text variant="title" weight="semiBold" tone="primary">
              Comments
            </Text>
          </View>

          <ScrollView
            ref={scrollViewRef}
            style={styles.flex}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {comments.length === 0 ? (
              <EmptyState icon="chatbubble-outline" title="No comments yet" />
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
          </ScrollView>

          {!isKeyboardVisible && (
            <TouchableOpacity
              style={styles.bar}
              onPress={() => inputRef.current?.focus()}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <View style={styles.placeholder}>
                <Text variant="body" tone={commentText ? 'primary' : 'faint'} numberOfLines={1}>
                  {commentText || 'Add a comment'}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Hidden TextInput to trigger keyboard */}
          <TextInput
            ref={inputRef}
            style={styles.hiddenInput}
            value={commentText}
            onChangeText={setCommentText}
            inputAccessoryViewID={COMMENTS_INPUT_ACCESSORY_ID}
          />
        </View>

        <InputAccessoryView nativeID={COMMENTS_INPUT_ACCESSORY_ID}>
          <View style={[styles.bar, { backgroundColor: background }]}>
            <CommentInput
              value={commentText}
              onChangeText={setCommentText}
              onSubmit={handleSubmitComment}
              submitting={isSubmitting}
              autoFocus
            />
          </View>
        </InputAccessoryView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modalWrapper: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { height: SCREEN_HEIGHT * 0.5, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  sheetExpanded: { height: SCREEN_HEIGHT * 0.8 },
  header: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  handle: { width: 36, height: 4, borderRadius: radius.pill },
  list: { flexGrow: 1, paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  bar: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  placeholder: {
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.card,
    backgroundColor: surface.card,
  },
  hiddenInput: { position: 'absolute', opacity: 0, height: 0 },
});
