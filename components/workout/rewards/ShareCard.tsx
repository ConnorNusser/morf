// The shareable recap: a poster you tap to change layout, a sticker version for
// stories, and the places to send it.
import AchievementBadge from '@/components/gamification/AchievementBadge';
import { Text, useInk } from '@/components/Themed';
import SectionLabel from '@/components/ui/SectionLabel';
import StatusSegmented from '@/components/ui/StatusSegmented';
import { useTheme } from '@/contexts/ThemeContext';
import { getStrengthTier, getTierColor } from '@/lib/data/strengthStandards';
import { ACHIEVEMENT_EMBLEMS } from '@/lib/gamification/achievementEmblems';
import { Achievement } from '@/lib/gamification/achievements';
import { rarityRank } from '@/lib/gamification/rarity';
import { captureAndShare } from '@/lib/ui/shareUtils';
import { STATUS_FONT, surface } from '@/lib/ui/status';
import { radius, space, track } from '@/lib/ui/tokens';
import { lineHeightFor, type } from '@/lib/ui/typography';
import playHapticFeedback from '@/lib/utils/haptic';
import { getPercentileSuffix } from '@/lib/utils/utils';
import { WeightUnit } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library';
import React, { useMemo, useRef, useState } from 'react';
import { Image, Linking, StyleSheet, TextStyle, TouchableOpacity, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import ViewShot, { captureRef } from 'react-native-view-shot';
import { shortExerciseName } from './shortExerciseName';

const CARD_BACKDROP = require('@/assets/images/celebration/card-backdrop.jpg');
const LOGO = require('@/assets/images/icon-original.png');
// The poster is an image people post, so its one number is larger than UI type.
const POSTER_SIZE = type.header * 1.5;

export interface LiftSpotlight {
  name: string;
  percentile: number;
  e1rm: number;
}

interface Props {
  title: string;
  stats: { exercises: number; sets: number; durationStr: string };
  /** Already formatted with its unit; null when nothing was lifted. */
  volume: string | null;
  /** Overall strength percentile, 0 = unranked. */
  percentile: number;
  lift: LiftSpotlight | null;
  prs: { exerciseId: string; name: string; value: number; unit: WeightUnit }[];
  achievements: Achievement[];
  weightUnit: WeightUnit;
}

interface Layout {
  key: string;
  label?: string;
  value: string;
  valueStyle?: TextStyle;
  line: string;
  meta?: string;
  badge?: Achievement;
  rows?: { key: string; name: string; value: string }[];
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function ShareAction({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const ink = useInk();
  return (
    <TouchableOpacity style={styles.action} onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={20} color={ink.primary} />
      </View>
      <Text variant="meta" tone="secondary">
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export default function ShareCard({ title, stats, volume, percentile, lift, prs, achievements, weightUnit }: Props) {
  const { currentTheme } = useTheme();
  const ink = useInk();
  const reduced = useReducedMotion();
  const shareRef = useRef<ViewShot>(null);
  // sticker = transparent stats-only PNG to lay over your own photo.
  const [mode, setMode] = useState<'card' | 'sticker'>('card');
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<'copy' | 'save' | null>(null);
  const rotateY = useSharedValue(0);
  const flipStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 1000 }, { rotateY: `${rotateY.value}deg` }],
  }));

  // One message per layout: a single dominant value and one support line.
  const layouts = useMemo<Layout[]>(() => {
    const out: Layout[] = [];
    const session = `${title} · ${stats.durationStr}`;
    if (percentile > 0) {
      const tier = getStrengthTier(percentile);
      out.push({
        key: 'overall',
        value: tier,
        valueStyle: { fontFamily: STATUS_FONT.black, fontWeight: undefined, color: getTierColor(tier) },
        line: `Stronger than ${percentile}% of lifters`,
        meta: session,
      });
    }
    if (lift) {
      out.push({
        key: 'lift',
        label: lift.name,
        value: `${lift.percentile}${getPercentileSuffix(lift.percentile)}`,
        line: `Stronger than ${lift.percentile}% of ${lift.name} lifters`,
        meta: `${lift.e1rm} ${weightUnit} estimated max`,
      });
    }
    if (prs.length > 0) {
      out.push({
        key: 'prs',
        value: plural(prs.length, 'PR'),
        line: prs.length === 1 ? 'New personal record today' : 'New personal records today',
        rows: prs.map(p => ({ key: p.exerciseId, name: shortExerciseName(p.name), value: `${p.value} ${p.unit}` })),
      });
    }
    const rarest = [...achievements].sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity))[0];
    if (rarest) {
      out.push({
        key: 'achievement',
        badge: rarest,
        value: rarest.title,
        valueStyle: { fontSize: type.header, lineHeight: lineHeightFor(type.header) },
        line: rarest.description,
      });
    }
    if (volume) {
      out.push({
        key: 'volume',
        value: volume,
        line: `Lifted in ${stats.durationStr}`,
        meta: `${plural(stats.sets, 'set')} · ${plural(stats.exercises, 'exercise')}`,
      });
    }
    return out.length > 0 ? out : [{ key: 'session', value: stats.durationStr, line: title }];
  }, [title, stats, volume, percentile, lift, prs, achievements, weightUnit]);
  const layout = layouts[Math.min(index, layouts.length - 1)];

  const showNext = () => {
    playHapticFeedback('light', false);
    const next = (layouts.indexOf(layout) + 1) % layouts.length;
    if (reduced) {
      setIndex(next);
      return;
    }
    rotateY.value = withTiming(90, { duration: 150, easing: Easing.in(Easing.quad) }, finished => {
      if (!finished) return;
      runOnJS(setIndex)(next);
      rotateY.value = -90;
      rotateY.value = withTiming(0, { duration: 150, easing: Easing.out(Easing.quad) });
    });
  };

  // Switch format first and let it paint, then capture.
  const captureAs = (next: 'card' | 'sticker', then: () => void) => {
    playHapticFeedback('light', false);
    setMode(next);
    setTimeout(then, 150);
  };

  const confirm = (action: 'copy' | 'save') => {
    setDone(action);
    setTimeout(() => setDone(null), 2000);
  };

  // Stories take a transparent sticker through the share sheet.
  const handleStory = () => captureAs('sticker', () => captureAndShare(shareRef as React.RefObject<ViewShot>));

  // X is text first: a pre-written post, no image.
  const handlePost = () => {
    playHapticFeedback('light', false);
    const text = lift
      ? `${lift.name} ${lift.e1rm} ${weightUnit} 1RM today — stronger than ${lift.percentile}% of lifters. Tracked with morf.`
      : percentile > 0
        ? `Stronger than ${percentile}% of lifters. Tracked with morf.`
        : `${volume ?? 'A lot'} lifted today. Tracked with morf.`;
    Linking.openURL(`https://x.com/intent/post?text=${encodeURIComponent(text)}`).catch(() => {});
  };

  const handleCopy = async () => {
    playHapticFeedback('light', false);
    try {
      const base64 = await captureRef(shareRef, { format: 'png', quality: 1, result: 'base64' });
      await Clipboard.setImageAsync(base64);
      confirm('copy');
    } catch (err) {
      console.error('Copy card failed:', err);
    }
  };

  const handleSave = () =>
    captureAs('card', async () => {
      try {
        const uri = await captureRef(shareRef, { format: 'png', quality: 1 });
        const { granted } = await MediaLibrary.requestPermissionsAsync(true);
        if (!granted) return;
        await MediaLibrary.saveToLibraryAsync(uri);
        playHapticFeedback('success', false);
        confirm('save');
      } catch (err) {
        console.error('Save card failed:', err);
      }
    });

  const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <View style={styles.section}>
      <SectionLabel>Share</SectionLabel>
      <TouchableOpacity activeOpacity={0.92} onPress={showNext} disabled={layouts.length < 2} accessibilityHint="Shows another layout">
        <Animated.View style={flipStyle}>
          <ViewShot ref={shareRef} options={{ format: 'png', quality: 1 }}>
            <View style={[styles.poster, mode === 'card' && { backgroundColor: currentTheme.colors.surface }]}>
              {mode === 'card' && <Image source={CARD_BACKDROP} style={styles.backdrop} resizeMode="cover" />}
              <View style={styles.brand}>
                <Image source={LOGO} style={styles.logo} resizeMode="contain" />
                <Text variant="meta" weight="semiBold" tone="secondary" style={styles.flex}>
                  morf
                </Text>
                <Text variant="meta" tone="secondary">
                  {date}
                </Text>
              </View>

              <View style={styles.body}>
                {layout.badge && (
                  <AchievementBadge
                    icon={layout.badge.icon}
                    emblem={ACHIEVEMENT_EMBLEMS[layout.badge.id]}
                    rarity={layout.badge.rarity}
                    size={84}
                  />
                )}
                {layout.label && (
                  <Text variant="body" weight="semiBold" tone="secondary">
                    {layout.label}
                  </Text>
                )}
                <Text tone="primary" weight="bold" style={[styles.value, layout.valueStyle]} numberOfLines={2} adjustsFontSizeToFit>
                  {layout.value}
                </Text>
                <Text variant="body" weight="semiBold" tone="primary" style={styles.center}>
                  {layout.line}
                </Text>
                {layout.meta && (
                  <Text variant="meta" tone="secondary" style={styles.center}>
                    {layout.meta}
                  </Text>
                )}
                {layout.rows?.map(row => (
                  <View key={row.key} style={styles.row}>
                    <Text variant="body" tone="primary" numberOfLines={1} style={styles.flex}>
                      {row.name}
                    </Text>
                    <Text variant="body" weight="semiBold" tone="primary">
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </ViewShot>
        </Animated.View>
      </TouchableOpacity>

      {layouts.length > 1 && (
        <View style={styles.dots}>
          {layouts.map(l => (
            <View key={l.key} style={[styles.dot, { backgroundColor: l === layout ? ink.primary : ink.ghost }]} />
          ))}
        </View>
      )}

      <StatusSegmented
        tabs={[
          { key: 'card', label: 'Card' },
          { key: 'sticker', label: 'Sticker' },
        ]}
        active={mode}
        onChange={setMode}
      />

      <View style={styles.actions}>
        <ShareAction icon="logo-instagram" label="Story" onPress={handleStory} />
        <ShareAction icon="logo-twitter" label="Post" onPress={handlePost} />
        <ShareAction icon={done === 'copy' ? 'checkmark' : 'copy-outline'} label={done === 'copy' ? 'Copied' : 'Copy'} onPress={handleCopy} />
        <ShareAction icon={done === 'save' ? 'checkmark' : 'download-outline'} label={done === 'save' ? 'Saved' : 'Save'} onPress={handleSave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  section: { gap: space.md },
  // About 4:5 at full width, so it drops into feeds cleanly.
  poster: { minHeight: 420, padding: space.xl, borderRadius: radius.card, overflow: 'hidden' },
  backdrop: { ...StyleSheet.absoluteFillObject, width: undefined, height: undefined },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  logo: { width: 22, height: 22, borderRadius: radius.badge },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  value: { fontSize: POSTER_SIZE, lineHeight: lineHeightFor(POSTER_SIZE), letterSpacing: track.display, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, alignSelf: 'stretch' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: radius.pill },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  action: { flex: 1, alignItems: 'center', gap: space.xs },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: surface.raised,
  },
});
