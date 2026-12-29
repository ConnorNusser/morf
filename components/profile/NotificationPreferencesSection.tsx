import { SettingsRow, SettingsSwitch } from '@/components/profile/SettingsList';
import { RETENTION_NOTIFICATIONS_ENABLED, retentionNotificationService } from '@/lib/services/retentionNotificationService';
import { NotificationPreferences, storageService } from '@/lib/storage/storage';
import React, { useEffect, useState } from 'react';

type ReminderKey = 'streakReminders' | 'habitReminders' | 'comebackReminders';

const REMINDERS: { key: ReminderKey; label: string; description: string }[] = [
  { key: 'streakReminders', label: 'Streak', description: 'When your streak is about to break' },
  { key: 'habitReminders', label: 'Workout days', description: 'On the days you usually train' },
  { key: 'comebackReminders', label: 'Comeback', description: 'When you have been away for a while' },
];

export default function NotificationPreferencesSection() {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);

  useEffect(() => {
    storageService.getNotificationPreferences().then(setPrefs);
  }, []);

  // Hidden until the feature is turned on.
  if (!RETENTION_NOTIFICATIONS_ENABLED || !prefs) return null;

  const set = async (key: ReminderKey, on: boolean) => {
    const next = { ...prefs, [key]: on };
    setPrefs(next);
    await storageService.saveNotificationPreferences(next);
    await retentionNotificationService.refreshScheduledReminders();
  };

  const onCount = REMINDERS.filter(r => prefs[r.key]).length;
  const summary = onCount === 0 ? 'Off' : onCount === REMINDERS.length ? 'On' : `${onCount} of ${REMINDERS.length} on`;

  return (
    <SettingsRow label="Reminders" value={summary}>
      {REMINDERS.map(r => (
        <SettingsSwitch key={r.key} label={r.label} description={r.description} value={prefs[r.key]} onChange={on => set(r.key, on)} />
      ))}
    </SettingsRow>
  );
}
