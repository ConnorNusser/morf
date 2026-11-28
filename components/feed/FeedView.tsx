import SkeletonCard from '@/components/SkeletonCard';
import { Text, View } from '@/components/Themed';
import { useTabBar } from '@/contexts/TabBarContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useVideoControl } from '@/contexts/VideoPlayerContext';
import playHapticFeedback from '@/lib/utils/haptic';
import { feedService, FeedPost, toggleLikeFor } from '@/lib/services/feedService';
import { notificationService } from '@/lib/services/notificationService';
import { userService } from '@/lib/services/userService';
import { userSyncService, UserStrengthSummary } from '@/lib/services/userSyncService';
import { SyncedLevel } from '@/lib/gamification/levelSocial';
import { loadLocalLevel } from '@/lib/gamification/localLevel';
import { RemoteUser, WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import StatusTag from '@/components/ui/StatusTag';
import { readableInkOn } from '@/lib/ui/contrast';
import { statusAccent } from '@/lib/ui/status';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, TouchableOpacity, ViewToken } from 'react-native';
import CreatePostModal from './CreatePostModal';
import FeedCard, { FeedWorkout } from './FeedCard';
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
  const [tierByUser, setTierByUser] = useState<Record<string, UserStrengthSummary>>({});
  const [levelByUser, setLevelByUser] = useState<Record<string, SyncedLevel>>({});
  // Your own posts use the local level (fresher than the last sync).
  const [ownLevel, setOwnLevel] = useState<number | null>(null);
  // Rows with any pixel on screen: only these animate their rank avatar ring
  // (rendered-but-offscreen rows in the FlatList window hold a static ring).
  const [onScreenItems, setOnScreenItems] = useState<Set<string>>(new Set());
  const isFocused = useIsFocused();

  // Overall tiers live in Supabase (user_percentiles), not the feed payload —
  // batch-fetch them per author BEFORE the cards render (awaited inside
  // loadFeed/loadMore, behind the skeleton), so usernames appear already
  // tier-colored instead of flashing the plain text color first.
  const fetchTiersFor = useCallback(async (items: FeedItem[]) => {
    const ids = Array.from(new Set(items.map(item => item.data.user_id).filter(Boolean)));
    if (ids.length === 0) return;
    // Levels ride the same batch (users.user_data, same session cache shape).
    const [tiers, levels] = await Promise.all([
      userSyncService.getUserStrengthLevels(ids),
      userSyncService.getUserLevels(ids),
    ]);
    if (Object.keys(tiers).length > 0) {
      setTierByUser(prev => ({ ...prev, ...tiers }));
    }
    if (Object.keys(levels).length > 0) {
      setLevelByUser(prev => ({ ...prev, ...levels }));
    }
  }, []);

  // Two viewability passes: 80% visible drives video autoplay; any pixel
  // visible drives avatar-ring animation. Must be referentially stable.
  const viewabilityConfigCallbackPairs = useRef([
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 80 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        setVisibleItems(new Set(viewableItems.map(item => `${item.item.type}-${item.item.data.id}`)));
      },
    },
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 0 },
      onViewableItemsChanged: ({ viewableItems }: { viewableItems: ViewToken[] }) => {
        setOnScreenItems(new Set(viewableItems.map(item => `${item.item.type}-${item.item.data.id}`)));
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
      const [workouts, posts, user, profile, local] = await Promise.all([
        feedService.getGlobalWorkoutFeed(PAGE_SIZE, 0),
        feedService.getPosts(PAGE_SIZE, 0),
        userSyncService.getCurrentUser(),
        userService.getUserProfileOrDefault(),
        loadLocalLevel().catch(() => null),
      ]);

      const combined: FeedItem[] = [
        ...workouts.map(w => ({ type: 'workout' as const, data: w })),
        ...posts.map(p => ({ type: 'post' as const, data: p })),
      ].sort(byNewest);

      // Resolve tier colors while the skeleton is still up (cached per session,
      // so refreshes only hit the network for unseen authors).
      await fetchTiersFor(combined);

      setFeedItems(combined);
      setCurrentUserId(user?.id || null);
      setOwnLevel(local?.level ?? null);
      setCurrentUsername(user?.username || '');
      setWeightUnit(profile.weightUnitPreference || 'lbs');
      setHasMore(workouts.length >= PAGE_SIZE || posts.length >= PAGE_SIZE);
    } catch (error) {
      console.error('Error loading feed:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [fetchTiersFor]);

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

        // Same as loadFeed: tiers first (behind the footer spinner) so newly
        // appended cards don't flicker into their colors.
        await fetchTiersFor(newItems);

        setFeedItems(prev => [...prev, ...newItems]);
      }
    } catch (error) {
      console.error('Error loading more feed:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [feedItems, hasMore, isLoadingMore, fetchTiersFor]);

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

  const levelFor = useCallback(
    (userId: string) => (userId === currentUserId && ownLevel != null ? ownLevel : levelByUser[userId]?.level),
    [currentUserId, ownLevel, levelByUser],
  );

  const renderItem = useCallback(({ item }: { item: FeedItem }) => {
    const itemKey = `${item.type}-${item.data.id}`;
    const isVisible = visibleItems.has(itemKey);
    const avatarAnimated = isFocused && onScreenItems.has(itemKey);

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
          overallStrength={tierByUser[workout.user_id]}
          authorLevel={levelFor(workout.user_id)}
          avatarAnimated={avatarAnimated}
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
          overallStrength={tierByUser[post.user_id]}
          authorLevel={levelFor(post.user_id)}
          avatarAnimated={avatarAnimated}
        />
      );
    }
  }, [visibleItems, onScreenItems, isFocused, currentUserId, weightUnit, tierByUser, levelFor, onWorkoutPress, onWorkoutUserPress, onWorkoutLike, onPostUserPress, onPostLikePress, onPostComment]);

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color={currentTheme.colors.primary} />
      </View>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyFeed}>
      <Ionicons name="barbell-outline" size={48} color={statusAccent(currentTheme)} />
      <Text variant="title" weight="bold" tone="primary" style={styles.emptyFeedTitle}>
        No posts yet
      </Text>
      <StatusTag tag="Quest">Be the first to share something.</StatusTag>
    </View>
  );

  if (isLoading) {
    return (
      <View style={{ paddingHorizontal: 20 }}>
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
        ListEmptyComponent={renderEmpty}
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

      <View style={styles.fabContainer}>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: statusAccent(currentTheme), shadowColor: statusAccent(currentTheme) }]}
          onPress={handleCreatePost}
          activeOpacity={0.8}
          accessibilityLabel="Create post"
        >
          <Ionicons name="add" size={28} color={readableInkOn(statusAccent(currentTheme))} />
        </TouchableOpacity>
      </View>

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
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  emptyFeed: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyFeedTitle: {
    marginTop: 8,
  },
  emptyFeedText: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  loadingMore: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  fabContainer: {
    position: 'absolute',
    right: 20,
    bottom: 100,
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
    elevation: 8,
  },
});
