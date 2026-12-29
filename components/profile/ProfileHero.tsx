// Top of Profile: who you are, then your strength and level. Each of these
// appears once on the screen. Data comes from the screen (CareerSection's load,
// the synced user row).
import StatusLevelPanel from '@/components/gamification/StatusLevelPanel';
import { Text, useInk } from '@/components/Themed';
import StrengthHeadline from '@/components/ui/StrengthHeadline';
import UserAvatar from '@/components/ui/UserAvatar';
import { CareerData } from '@/lib/gamification/careerData';
import { space } from '@/lib/ui/tokens';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

interface ProfileHeroProps {
  uri: string | null;
  username: string;
  friendCount: number;
  career: CareerData | null;
  /** Opens the profile and friends editor. */
  onIdentityPress: () => void;
}

export default function ProfileHero({ uri, username, friendCount, career, onIdentityPress }: ProfileHeroProps) {
  const ink = useInk();
  const friends = friendCount === 0 ? 'Add friends' : friendCount === 1 ? '1 friend' : `${friendCount} friends`;

  return (
    <View style={styles.wrap}>
      <TouchableOpacity
        onPress={onIdentityPress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Edit profile and friends"
        style={styles.identity}
      >
        <UserAvatar uri={uri} username={username} size={56} />
        <View style={styles.name}>
          <Text variant="title" weight="semiBold" tone="primary" numberOfLines={1}>
            {username ? `@${username}` : 'Set a username'}
          </Text>
          <Text variant="meta" tone="muted">{friends}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={ink.muted} />
      </TouchableOpacity>
      {career ? (
        <View>
          <StrengthHeadline percentile={career.overall} />
          <StatusLevelPanel level={career.level} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1, gap: space.xs / 2 },
});
