import { Text } from '@/components/Themed';
import { useImageCarousel } from '@/hooks/useImageCarousel';
import { useMute } from '@/hooks/useMute';
import { useVideoPlayerContext } from '@/contexts/VideoPlayerContext';
import playHapticFeedback from '@/lib/utils/haptic';
import StatusActionChip from '@/components/ui/StatusActionChip';
import StatusLikeButton from '@/components/ui/StatusLikeButton';
import StatusPanel from '@/components/ui/StatusPanel';
import { FeedPost } from '@/lib/services/feedService';
import { cardPad } from '@/lib/ui/status';
import { radius, screenGutter, space } from '@/lib/ui/tokens';
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useState, useEffect } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  View,
} from 'react-native';
import FullScreenImageViewer from './FullScreenImageViewer';
import FullScreenVideoViewer from './FullScreenVideoViewer';
import PostHeader from './PostHeader';

// Media runs edge to edge inside the card.
const MEDIA_WIDTH = Dimensions.get('window').width - screenGutter * 2;

interface FeedPostCardProps {
  post: FeedPost;
  onUserPress?: (post: FeedPost) => void;
  onLike?: (post: FeedPost) => void;
  onComment?: (post: FeedPost) => void;
  currentUserId?: string | null;
  isVisible?: boolean;
}

function FeedPostCard({
  post,
  onUserPress,
  onLike,
  onComment,
  currentUserId,
  isVisible = false,
}: FeedPostCardProps) {
  const { registerPlayer, unregisterPlayer, setActiveVideo, clearActiveIfMatches } = useVideoPlayerContext();
  const [showFullScreenVideo, setShowFullScreenVideo] = useState(false);
  const [isHoldingVideo, setIsHoldingVideo] = useState(false);
  const [failedMedia, setFailedMedia] = useState<Set<string>>(new Set());
  const [videoFailed, setVideoFailed] = useState(false);

  const videoId = `post-${post.id}`;
  const mediaItems = post.media || [];
  const firstVideo = mediaItems.find(m => m.type === 'video');
  const imageUrls = mediaItems
    .filter(m => m.type === 'image')
    .map(m => m.url)
    .filter(url => !failedMedia.has(url));

  const { currentImageIndex, showFullScreen, fullScreenInitialIndex, setShowFullScreen, handleImagePress, handleImageScroll } = useImageCarousel(imageUrls, MEDIA_WIDTH);
  const hasVideo = firstVideo && !videoFailed;
  const hasMedia = (imageUrls.length > 0 || hasVideo);

  const player = useVideoPlayer(hasVideo && firstVideo?.url ? firstVideo.url : null, player => {
    player.loop = true;
    player.muted = false;
  });

  const { isMuted, toggleMute } = useMute(player);

  useEffect(() => {
    if (player && hasVideo) {
      registerPlayer(videoId, player);
      return () => unregisterPlayer(videoId);
    }
  }, [player, hasVideo, videoId, registerPlayer, unregisterPlayer]);

  // Hide the video if it fails to load.
  useEffect(() => {
    if (!player) return;

    const subscription = player.addListener('statusChange', (status) => {
      if (status.error) {
        console.warn('Video failed to load:', firstVideo?.url);
        setVideoFailed(true);
      }
    });

    return () => subscription.remove();
  }, [player, firstVideo?.url]);

  const handleVideoLongPress = () => {
    if (!player) return;
    setIsHoldingVideo(true);
    playHapticFeedback('light', false);
    try {
      player.pause();
    } catch {
      // Player may not be ready
    }
  };

  const handleVideoPressOut = () => {
    if (!player || !isHoldingVideo) return;
    setIsHoldingVideo(false);
    try {
      player.play();
    } catch {
      // Player may not be ready
    }
  };

  useEffect(() => {
    if (!player || !hasVideo) return;

    if (isVisible && !showFullScreenVideo) {
      setActiveVideo(videoId);
    } else {
      // Clear only if this video was active (prevents race conditions).
      clearActiveIfMatches(videoId);
    }
  }, [isVisible, showFullScreenVideo, player, hasVideo, videoId, setActiveVideo, clearActiveIfMatches]);

  const handleLike = () => onLike?.(post);

  const likes = post.feed_data?.likes ?? [];
  const userHasLiked = !!currentUserId && likes.some(l => l.user_id === currentUserId);

  return (
    <>
      <StatusPanel style={styles.card}>
        <PostHeader post={post} onPress={() => onUserPress?.(post)} />

        {post.text ? (
          <Text variant="body" tone="primary">
            {post.text}
          </Text>
        ) : null}

        {hasMedia && (
          <View style={styles.media}>
            {hasVideo ? (
              <View>
                <Pressable
                  onPress={() => setShowFullScreenVideo(true)}
                  onLongPress={handleVideoLongPress}
                  onPressOut={handleVideoPressOut}
                  delayLongPress={200}
                >
                  <VideoView
                    player={player}
                    style={styles.mediaItem}
                    contentFit="cover"
                    nativeControls={false}
                  />
                </Pressable>

                <TouchableOpacity
                  style={styles.muteButton}
                  onPress={toggleMute}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={isMuted ? 'volume-mute' : 'volume-high'}
                    size={18}
                    color="#fff"
                  />
                </TouchableOpacity>
              </View>
            ) : imageUrls.length === 1 ? (
              <View>
                <TouchableOpacity onPress={() => handleImagePress(0)} activeOpacity={0.9}>
                  <Image
                    source={{ uri: imageUrls[0] }}
                    style={styles.mediaItem}
                    resizeMode="cover"
                    onError={() => setFailedMedia(prev => new Set(prev).add(imageUrls[0]))}
                  />
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onScroll={handleImageScroll}
                  scrollEventThrottle={16}
                  decelerationRate="fast"
                  snapToInterval={MEDIA_WIDTH}
                >
                  {imageUrls.map((url, index) => (
                    <TouchableOpacity
                      key={url}
                      onPress={() => handleImagePress(index)}
                      activeOpacity={0.9}
                    >
                      <Image
                        source={{ uri: url }}
                        style={styles.mediaItem}
                        resizeMode="cover"
                        onError={() => setFailedMedia(prev => new Set(prev).add(url))}
                      />
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View style={styles.paginationOverlay}>
                  {imageUrls.map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.dot,
                        {
                          backgroundColor: index === currentImageIndex
                            ? '#fff'
                            : 'rgba(255,255,255,0.5)',
                          width: index === currentImageIndex ? 8 : 6,
                          height: index === currentImageIndex ? 8 : 6,
                        },
                      ]}
                    />
                  ))}
                </View>

                <View style={styles.counterBadge}>
                  <Text variant="meta" style={styles.counterText}>
                    {currentImageIndex + 1}/{imageUrls.length}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        <View style={styles.actions}>
          <StatusLikeButton liked={userHasLiked} count={likes.length} onToggle={handleLike} />
          <StatusActionChip
            icon="chatbubble-outline"
            count={post.feed_data?.comments?.length}
            onPress={() => onComment?.(post)}
            accessibilityLabel="Comments"
          />
        </View>
      </StatusPanel>

      <FullScreenImageViewer
        visible={showFullScreen}
        images={imageUrls}
        initialIndex={fullScreenInitialIndex}
        onClose={() => setShowFullScreen(false)}
        likes={likes}
        currentUserId={currentUserId}
        onLike={handleLike}
      />

      <FullScreenVideoViewer
        visible={showFullScreenVideo}
        videoUrl={firstVideo?.url || null}
        onClose={() => setShowFullScreenVideo(false)}
        likes={likes}
        currentUserId={currentUserId}
        onLike={handleLike}
      />
    </>
  );
}

export default React.memo(FeedPostCard);

// Black/white here sits on top of photos and video, so it ignores the theme.
const styles = StyleSheet.create({
  card: { gap: space.lg, marginTop: space.md },
  media: { marginHorizontal: -cardPad },
  mediaItem: { width: MEDIA_WIDTH, height: MEDIA_WIDTH * 1.1 },
  muteButton: {
    position: 'absolute',
    bottom: space.lg,
    right: space.lg,
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  paginationOverlay: {
    position: 'absolute',
    bottom: space.lg,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: space.sm,
  },
  dot: { borderRadius: radius.pill },
  counterBadge: {
    position: 'absolute',
    top: space.md,
    right: space.md,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    borderRadius: radius.control,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  counterText: { color: '#fff' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
});
