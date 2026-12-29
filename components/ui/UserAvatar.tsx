// Circular user avatar. Shows the profile picture when one is set; otherwise
// falls back to a neutral lettered circle. The letters are the username's LAST
// two characters: default usernames are `user_<hex>`, so a first initial would
// render every default user as "U".
import { Text } from '@/components/Themed';
import { surface } from '@/lib/ui/status';
import React from 'react';
import { Image, View } from 'react-native';

interface UserAvatarProps {
  uri?: string | null;
  username?: string | null;
  size: number;
}

export default function UserAvatar({ uri, username, size }: UserAvatarProps) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={circle} />;
  return (
    <View style={[circle, { backgroundColor: surface.raised, alignItems: 'center', justifyContent: 'center' }]}>
      <Text variant={size >= 88 ? 'screenTitle' : size >= 56 ? 'title' : 'meta'} weight="semiBold" tone="secondary">
        {username ? username.slice(-2).toUpperCase() : '?'}
      </Text>
    </View>
  );
}
