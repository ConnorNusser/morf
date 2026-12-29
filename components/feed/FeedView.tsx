import SkeletonCard from '@/components/SkeletonCard';
import EmptyState from '@/components/ui/EmptyState';
import { useTabBar } from '@/contexts/TabBarContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useVideoControl } from '@/contexts/VideoPlayerContext';
import playHapticFeedback from '@/lib/utils/haptic';
import { feedService, FeedPost, FeedWorkout, toggleLikeFor } from '@/lib/services/feedService';
import { notificationService } from '@/lib/services/notificationService';
import { userService } from '@/lib/services/userService';
import { userSyncService } from '@/lib/services/userSyncService';
import { RemoteUser, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { readableInkOn } from '@/lib/ui/contrast';
import { statusAccent } from '@/lib/ui/status';
import { radius, screenGutter, scrollBottom, space } from '@/lib/ui/tokens';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, TouchableOpacity, View, ViewToken } from 'react-native';
import CreatePostModal from './CreatePostModal';
import FeedCard from './FeedCard';
import FeedPostCard from './FeedPostCard';
import CommentsModal from './CommentsModal';
import WorkoutThreadModal from './WorkoutThreadModal';

const PAGE_SIZE = 15;

type FeedItem =
  | { type: 'workout'; data: FeedWorkout }
  | { type: 'post'; data: FeedPost };

// Newest-first by created_at (handles Date or ISO-string values).
const byNewest = (a: FeedItem, b: FeedItem): number =>
  new Date(b.data.created_at).getTime() - new Date(a.data.created_at).getTime();

interface FeedViewProps {
  onUserPress: (user: RemoteUser) => void;
  refreshTrigger?: number;
}

export default function FeedView({ onUserPress, refreshTrigger }: FeedViewProps) {
  const { currentTheme } = useTheme();
  const { setTabBarBackgroundVisible } = useTabBar();
  const { pauseAll: pauseVideos } = useVideoControl();
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedWorkout, setSelectedWorkout] = useState<FeedWorkout | null>(null);
  const [selectedPost, setSelectedPost] = useState<FeedPost | null>(null);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [visibleItems, setVisibleItems] = useState<Set<string>>(new Set());
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('lbs');
  const [currentUsername, setCurrentUsername] = useState<string>('');

  // 80% visible drives video autoplay. Must be referentially stable.
  const viewabilityConfigCallbackPairs = useRef([
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 80 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        setVisibleItems(new Set(viewableItems.map(item => `${item.item.type}-${item.item.data.id}`)));
      },
    },
  ]).current;

  useFocusEffect(
    useCallback(() => {
      setTabBarBackgroundVisible(false);
      return () => {
        setTabBarBackgroundVisible(true);
        pauseVideos();
        setVisibleItems(new Set()); // Clear so videos don't auto-play on return
      };
    }, [setTabBarBackgroundVisible, pauseVideos])
  );

  const loadFeed = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const [workouts, posts, user, profile] = await Promise.all([
        feedService.getGlobalWorkoutFeed(PAGE_SIZE, 0),
        feedService.getPosts(PAGE_SIZE, 0),
        userSyncService.getCurrentUser(),
        userService.getUserProfileOrDefault(),
      ]);

      const combined: FeedItem[] = [
        ...workouts.map(w => ({ type: 'workout' as const, data: w })),
        ...posts.map(p => ({ type: 'post' as const, data: p })),
      ].sort(byNewest);

      setFeedItems(combined);
      setCurrentUserId(user?.id || null);
      setCurrentUsername(user?.username || '');
      setWeightUnit(profile.weightUnitPreference || 'lbs');
      setHasMore(workouts.length >= PAGE_SIZE || posts.length >= PAGE_SIZE);
    } catch (error) {
      console.error('Error loading feed:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);
    try {
      const workoutCount = feedItems.filter(i => i.type === 'workout').length;
      const postCount = feedItems.filter(i => i.type === 'post').length;

      const [moreWorkouts, morePosts] = await Promise.all([
        feedService.getGlobalWorkoutFeed(PAGE_SIZE, workoutCount),
        feedService.getPosts(PAGE_SIZE, postCount),
      ]);

      if (moreWorkouts.length < PAGE_SIZE && morePosts.length < PAGE_SIZE) {
        setHasMore(false);
      }

      if (moreWorkouts.length > 0 || morePosts.length > 0) {
        const newItems: FeedItem[] = [
          ...moreWorkouts.map(w => ({ type: 'workout' as const, data: w })),
          ...morePosts.map(p => ({ type: 'post' as const, data: p })),
        ].sort(byNewest);

        setFeedItems(prev => [...prev, ...newItems]);
      }
    } catch (error) {
      console.error('Error loading more feed:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [feedItems, hasMore, isLoadingMore]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed, refreshTrigger]);

  const handleUserPress = (userId: string, username: string, profilePictureUrl?: string) => {
    onUserPress({
      id: userId,
      device_id: '',
      username,
      profile_picture_url: profilePictureUrl,
    });
  };

  const handleWorkoutPress = (workout: FeedWorkout) => {
    setSelectedWorkout(workout);
  };

  const handlePostPress = (post: FeedPost) => {
    setSelectedPost(post);
  };

  const updatePostInFeed = (updatedPost: FeedPost) => {
    setFeedItems(prev => prev.map(item => {
      if (item.type === 'post' && item.data.id === updatedPost.id) {
        return { ...item, data: updatedPost };
      }
      return item;
    }));
    setSelectedPost(updatedPost);
  };

  const updateWorkoutInFeed = (updatedWorkout: FeedWorkout) => {
    setFeedItems(prev => prev.map(item => {
      if (item.type === 'workout' && item.data.id === updatedWorkout.id) {
        return { ...item, data: updatedWorkout };
      }
      return item;
    }));
    setSelectedWorkout(updatedWorkout);
  };

  const handleWorkoutLike = async (workoutId: string) => {
    const success = await feedService.toggleLike(workoutId);
    if (success) {
      setFeedItems(prev => prev.map(item => {
        if (item.type !== 'workout' || item.data.id !== workoutId) return item;

        const workout = item.data;
        const feedData = workout.feed_data || {};
        const likes = toggleLikeFor(feedData.likes, currentUserId);

        const updated = {
          ...workout,
          feed_data: { ...feedData, likes },
        };

        if (selectedWorkout?.id === workoutId) {
          setSelectedWorkout(updated);
        }

        return { ...item, data: updated };
      }));
    }
  };

  const handlePostLike = async (postId: string, post: FeedPost) => {
    const result = await feedService.togglePostLike(postId);
    if (result.success) {
      if (result.liked && post.user_id !== currentUserId && currentUserId && currentUsername) {
        notificationService.notifyPostLike(
          post.user_id,
          currentUserId,
          currentUsername,
          post.text
        ).catch(err => console.error('Error sending like notification:', err));
      }

      setFeedItems(prev => prev.map(item => {
        if (item.type !== 'post' || item.data.id !== postId) return item;

        const postData = item.data;
        const feedData = postData.feed_data || {};
        const likes = toggleLikeFor(feedData.likes, currentUserId);

        return {
          ...item,
          data: { ...postData, feed_data: { ...feedData, likes } },
        };
      }));
    }
  };

  const handleCreatePost = () => {
    playHapticFeedback('light', false);
    setShowCreatePost(true);
  };

  const handlePostCreated = () => {
    loadFeed(true);
  };

  // Ref keeps per-row callbacks referentially stable (so memoized rows can
  // bail out of re-renders) while still invoking the freshest handler.
  const handlersRef = useRef({
    handleWorkoutPress,
    handleUserPress,
    handleWorkoutLike,
    handlePostPress,
    handlePostLike,
  });
  handlersRef.current = {
    handleWorkoutPress,
    handleUserPress,
    handleWorkoutLike,
    handlePostPress,
    handlePostLike,
  };

  const onWorkoutPress = useCallback((workout: FeedWorkout) => {
    handlersRef.current.handleWorkoutPress(workout);
  }, []);
  const onWorkoutUserPress = useCallback((workout: FeedWorkout) => {
    handlersRef.current.handleUserPress(workout.user_id, workout.username, workout.profile_picture_url);
  }, []);
  const onWorkoutLike = useCallback((workoutId: string) => {
    handlersRef.current.handleWorkoutLike(workoutId);
  }, []);
  const onPostUserPress = useCallback((post: FeedPost) => {
    handlersRef.current.handleUserPress(post.user_id, post.username, post.profile_picture_url);
  }, []);
  const onPostLikePress = useCallback((post: FeedPost) => {
    handlersRef.current.handlePostLike(post.id, post);
  }, []);
  const onPostComment = useCallback((post: FeedPost) => {
    handlersRef.current.handlePostPress(post);
  }, []);

  const keyExtractor = useCallback((item: FeedItem) => `${item.type}-${item.data.id}`, []);

  const renderItem = useCallback(({ item }: { item: FeedItem }) => {
    const itemKey = `${item.type}-${item.data.id}`;
    const isVisible = visibleItems.has(itemKey);

    if (item.type === 'workout') {
      const workout = item.data;
      return (
        <FeedCard
          workout={workout}
          onPress={onWorkoutPress}
          onUserPress={onWorkoutUserPress}
          onLike={onWorkoutLike}
          onComment={onWorkoutPress}
          currentUserId={currentUserId}
          weightUnit={weightUnit}
        />
      );
    } else {
      const post = item.data;
      return (
        <FeedPostCard
          post={post}
          onUserPress={onPostUserPress}
          onLike={onPostLikePress}
          onComment={onPostComment}
          currentUserId={currentUserId}
          isVisible={isVisible}
        />
      );
    }
  }, [visibleItems, currentUserId, weightUnit, onWorkoutPress, onWorkoutUserPress, onWorkoutLike, onPostUserPress, onPostLikePress, onPostComment]);

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color={currentTheme.colors.primary} />
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.skeletons}>
        <SkeletonCard variant="feed" />
        <SkeletonCard variant="feed" />
        <SkeletonCard variant="feed" />
      </View>
    );
  }

  return (
    <>
      <FlatList
        data={feedItems}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={visibleItems}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<EmptyState icon="barbell-outline" title="No posts yet" />}
        ListFooterComponent={renderFooter}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        viewabilityConfigCallbackPairs={viewabilityConfigCallbackPairs}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => loadFeed(true)}
            tintColor={currentTheme.colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      />

      <TouchableOpacity
        style={[styles.fab, { backgroundColor: statusAccent(currentTheme) }]}
        onPress={handleCreatePost}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Create post"
      >
        <Ionicons name="add" size={28} color={readableInkOn(statusAccent(currentTheme))} />
      </TouchableOpacity>

      <WorkoutThreadModal
        visible={selectedWorkout !== null}
        onClose={() => setSelectedWorkout(null)}
        workout={selectedWorkout}
        currentUserId={currentUserId}
        onLike={() => selectedWorkout && handleWorkoutLike(selectedWorkout.id)}
        onWorkoutUpdated={updateWorkoutInFeed}
        onUserPress={handleUserPress}
        weightUnit={weightUnit}
      />

      <CreatePostModal
        visible={showCreatePost}
        onClose={() => setShowCreatePost(false)}
        onPostCreated={handlePostCreated}
      />

      <CommentsModal
        visible={selectedPost !== null}
        onClose={() => setSelectedPost(null)}
        post={selectedPost}
        currentUserId={currentUserId}
        currentUsername={currentUsername}
        onPostUpdated={updatePostInFeed}
        onUserPress={handleUserPress}
      />
    </>
  );
}

const styles = StyleSheet.create({
  skeletons: { paddingHorizontal: screenGutter },
  listContent: { flexGrow: 1, paddingHorizontal: screenGutter, paddingBottom: scrollBottom },
  loadingMore: { paddingVertical: space.xl, alignItems: 'center' },
  fab: {
    position: 'absolute',
    right: screenGutter,
    bottom: 100,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
