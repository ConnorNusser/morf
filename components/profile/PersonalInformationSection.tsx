import Button from '@/components/Button';
import { useAlert } from '@/components/CustomAlert';
import GenderInput from '@/components/inputs/GenderInput';
import HeightInput from '@/components/inputs/HeightInput';
import WeightInput from '@/components/inputs/WeightInput';
import { SettingsRow } from '@/components/profile/SettingsList';
import { useUser } from '@/contexts/UserContext';
import { formatHeight, UserProfile } from '@/types';
import React, { useEffect, useState } from 'react';

const summaryOf = (profile: UserProfile): string =>
  [
    profile.gender ? profile.gender.charAt(0).toUpperCase() + profile.gender.slice(1) : null,
    profile.height ? formatHeight(profile.height) : null,
    profile.weight ? `${profile.weight.value} ${profile.weight.unit}` : null,
  ].filter(Boolean).join(' · ') || 'Not set';

export default function PersonalInformationSection({ userProfile }: { userProfile: UserProfile | null }) {
  const { showAlert } = useAlert();
  const { updateProfile } = useUser();
  const [draft, setDraft] = useState(userProfile);

  useEffect(() => setDraft(userProfile), [userProfile]);

  const update = (patch: Partial<UserProfile>) => setDraft(prev => (prev ? { ...prev, ...patch } : prev));

  const save = async () => {
    if (!draft) return;
    await updateProfile({ ...draft, age: draft.age || 28 });
    showAlert({ title: 'Changes saved', message: 'Your profile is up to date.', type: 'success' });
  };

  return (
    <SettingsRow label="Body details" value={userProfile ? summaryOf(userProfile) : 'Not set'}>
      <HeightInput value={draft?.height ?? { value: 5.9, unit: 'feet' }} onChange={height => update({ height })} />
      <WeightInput value={draft?.weight ?? { value: 185, unit: 'lbs' }} onChange={weight => update({ weight })} />
      <GenderInput value={draft?.gender ?? 'male'} onChange={gender => update({ gender })} />
      <Button title="Save changes" onPress={save} hapticType="heavy" soundName="notification" />
    </SettingsRow>
  );
}
