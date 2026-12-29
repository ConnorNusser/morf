// The week's top three on a podium: faces, points and open spots to take.
import { Text, useInk } from '@/components/Themed';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/contexts/ThemeContext';
import { LeagueStanding } from '@/lib/leagues/types';
import { readableInkOn } from '@/lib/ui/contrast';
import { statusAccent, surface } from '@/lib/ui/status';
import { radius, space } from '@/lib/ui/tokens';
import { formatCompact } from '@/lib/utils/utils';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const CROWN = require('@/assets/achievements/crown.png');
const AVATAR = 48;
// Left to right: second, first, third.
const STEPS = [
  { place: 2, height: 52 },
  { place: 1, height: 76 },
  { place: 3, height: 36 },
];

interface Props {
  /** Ranked, best first. */
  standings: LeagueStanding[];
  myUserId: string | null;
}

export default function Podium({ standings, myUserId }: Props) {
  const ink = useInk();
  const { currentTheme } = useTheme();
  const accent = statusAccent(currentTheme);
  return (
    <View style={styles.row}>
      {STEPS.map(({ place, height }) => {
        const entry = standings[place - 1];
        const isYou = !!entry && entry.userId === myUserId;
        const first = place === 1;
        const fill = first ? accent : surface.raised;
        return (
          <View key={place} style={styles.column}>
            {first && entry ? <Image source={CROWN} style={styles.crown} /> : null}
            {entry ? (
              <View style={[styles.face, { borderColor: isYou ? ink.primary : 'transparent' }]}>
                <UserAvatar uri={entry.profilePictureUrl} username={entry.username} size={AVATAR} />
              </View>
            ) : (
              <View style={[styles.face, styles.open, { borderColor: ink.faint }]} />
            )}
            <Text variant="meta" weight={isYou ? 'bold' : 'medium'} tone={entry ? 'primary' : 'muted'} numberOfLines={1}>
              {isYou ? 'You' : (entry?.username ?? 'Open')}
            </Text>
            <Text variant="meta" tone="secondary" style={styles.tabular}>{entry ? formatCompact(entry.points) : ' '}</Text>
            <View style={[styles.step, { height, backgroundColor: fill }]}>
              <Text variant="title" weight="bold" style={{ color: first ? readableInkOn(accent) : ink.primary }}>
                {entry?.rank ?? place}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  column: { flex: 1, alignItems: 'center' },
  crown: { width: 26, height: 26, marginBottom: -space.xs, zIndex: 1 },
  face: { borderWidth: 2, borderRadius: radius.pill, padding: 2, marginBottom: space.xs },
  open: { width: AVATAR + 8, height: AVATAR + 8, borderStyle: 'dashed' },
  step: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.sm,
    borderTopLeftRadius: radius.control,
    borderTopRightRadius: radius.control,
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
