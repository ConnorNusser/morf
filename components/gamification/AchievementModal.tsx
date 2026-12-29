// Full-screen spotlight for one achievement; tap anywhere to dismiss.
import AchievementBadge from '@/components/gamification/AchievementBadge';
import IconButton from '@/components/IconButton';
import { Text } from '@/components/Themed';
import StatusButton from '@/components/ui/StatusButton';
import { useTheme } from '@/contexts/ThemeContext';
import { emblemFor } from '@/lib/gamification/achievementEmblems';
import { Rarity, RARITY_META } from '@/lib/gamification/rarity';
import { userSyncService } from '@/lib/services/userSyncService';
import { storageService } from '@/lib/storage/storage';
import { screenGutter, space } from '@/lib/ui/tokens';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface AchievementModalItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: Rarity;
  /** Where/when it was earned, already formatted (e.g. "Pull Day · Jun 24"). */
  earnedLabel?: string;
  /** Locked achievements render muted, with progress instead of an earned line. */
  unlocked?: boolean;
  /** Secret achievement — rarity reads Secret. */
  masked?: boolean;
  /** Standing toward the target, already formatted (e.g. "12.4k / 100k · 12%"). */
  progressLabel?: string;
}

interface Props {
  item: AchievementModalItem | null;
  onClose: () => void;
  /** Own, earned achievements can be featured on the public profile. */
  featurable?: boolean;
}

export default function AchievementModal({ item, onClose, featurable }: Props) {
  const { currentTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const [featuredId, setFeaturedId] = useState<string | null>(null);
  const canFeature = !!featurable && (item?.unlocked ?? true);

  useEffect(() => {
    if (item && canFeature) storageService.getFeaturedAchievementId().then(setFeaturedId);
  }, [item, canFeature]);

  if (!item) return null;
  const isFeatured = featuredId === item.id;

  const toggleFeature = () => {
    const next = isFeatured ? null : item.id;
    setFeaturedId(next);
    storageService.setFeaturedAchievementId(next);
    // Fire-and-forget: the badge shows on the public profile via user_data.
    userSyncService.syncFeaturedAchievement(next).catch(() => {});
  };

  const rarity = item.masked ? 'Secret' : RARITY_META[item.rarity].label;
  const footnote = item.progressLabel ?? (item.earnedLabel ? `Earned · ${item.earnedLabel}` : null);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.fill, { backgroundColor: currentTheme.colors.background }]} onPress={onClose}>
        <View style={[styles.close, { top: insets.top + space.md }]}>
          <IconButton icon="close" onPress={onClose} />
        </View>
        <View style={styles.center}>
          <AchievementBadge
            icon={item.icon}
            emblem={emblemFor(item.id)}
            rarity={item.rarity}
            unlocked={item.unlocked ?? true}
            size={132}
          />
          <Text variant="screenTitle" weight="bold" tone="primary" style={styles.title}>{item.title}</Text>
          <Text variant="body" tone="secondary" style={styles.text}>{item.description}</Text>
          <Text variant="meta" tone="muted" style={styles.text}>
            {rarity}
            {footnote ? ` · ${footnote}` : ''}
          </Text>
          {canFeature ? (
            <StatusButton
              title={isFeatured ? 'Featured on profile' : 'Feature on profile'}
              icon={isFeatured ? 'star' : 'star-outline'}
              variant="secondary"
              onPress={toggleFeature}
              style={styles.feature}
            />
          ) : null}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  close: { position: 'absolute', right: screenGutter, zIndex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.section },
  title: { marginTop: space.section, textAlign: 'center' },
  text: { textAlign: 'center' },
  feature: { marginTop: space.section },
});
