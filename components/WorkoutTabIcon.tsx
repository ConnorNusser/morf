// The Workout tab's icon: a dumbbell when idle. While a workout runs it becomes
// a pill in the theme color with the clock, so it is one tap away from any tab.
import TabIcon from '@/components/icons/TabIcons';
import { Text } from '@/components/Themed';
import { useTheme } from '@/contexts/ThemeContext';
import { storageService } from '@/lib/storage/storage';
import { readableInkOn } from '@/lib/ui/contrast';
import { radius, space } from '@/lib/ui/tokens';
import { getActiveSession, publishActiveSession, subscribeActiveSession } from '@/lib/workout/activeSession';
import { sessionElapsedSeconds } from '@/lib/workout/sessionClock';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useReducer, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

const STALE_SECONDS = 10 * 3600;

/** "8:05", then "1:12h". A workout left open for hours reads "Resume". */
function clockLabel(seconds: number): string {
  if (seconds >= STALE_SECONDS) return 'Resume';
  const pad = (n: number) => String(n).padStart(2, '0');
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}:${pad(seconds % 60)}` : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}h`;
}

export default function WorkoutTabIcon({ focused, color }: { focused: boolean; color: string }) {
  const { currentTheme } = useTheme();
  const session = useSyncExternalStore(subscribeActiveSession, getActiveSession);
  const [, tick] = useReducer((n: number) => n + 1, 0);

  // A workout from before the app was closed, until the Workout tab first opens.
  useEffect(() => {
    storageService.getNoteSession().then(saved => {
      if (saved && !getActiveSession()) publishActiveSession(saved);
    });
  }, []);

  const running = session != null && session.pausedAt == null;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [running]);

  if (!session) return <TabIcon name="workout" focused={focused} color={color} />;

  const fill = currentTheme.colors.primary;
  const fg = readableInkOn(fill);
  return (
    <View style={[styles.pill, { backgroundColor: fill }]}>
      {session.pausedAt ? <Ionicons name="pause" size={12} color={fg} /> : null}
      <Text variant="meta" weight="bold" style={[styles.clock, { color: fg }]} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {clockLabel(sessionElapsedSeconds(session.startTime, new Date(), session.pausedAt, session.pausedTotalSeconds))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xs, minWidth: 60, height: 28, paddingHorizontal: space.sm, borderRadius: radius.pill },
  clock: { fontVariant: ['tabular-nums'] },
});
