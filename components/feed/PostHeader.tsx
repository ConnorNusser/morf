// Who posted and when: the top of every feed post and thread.
import { Text } from '@/components/Themed';
import UserAvatar from '@/components/ui/UserAvatar';
import { formatRelativeTime } from '@/lib/ui/formatters';
import { space } from '@/lib/ui/tokens';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface PostHeaderProps {
  post: { username: string; profile_picture_url?: string; created_at: Date };
  onPress?: () => void;
}

export default function PostHeader({ post, onPress }: PostHeaderProps) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <UserAvatar uri={post.profile_picture_url} username={post.username} size={40} />
      <View style={styles.who}>
        <Text variant="body" weight="semiBold" tone="primary" numberOfLines={1}>
          {post.username}
        </Text>
        <Text variant="meta" tone="muted">
          {formatRelativeTime(post.created_at)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  who: { flex: 1 },
});
