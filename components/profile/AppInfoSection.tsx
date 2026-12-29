import { useAlert } from '@/components/CustomAlert';
import { SettingsGroup, SettingsRow } from '@/components/profile/SettingsList';
import { Text } from '@/components/Themed';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as StoreReview from 'expo-store-review';
import React from 'react';
import { Platform } from 'react-native';

const STORE_URL = Platform.select({
  ios: 'https://apps.apple.com/us/app/morf-your-ai-workout-tracker/id6747366819?platform=iphone',
  android: 'https://play.google.com/store/apps/details?id=com.vanquil.morfai',
});
const SUPPORT_EMAIL = 'connornusser@gmail.com';

export default function AppInfoSection() {
  const { showAlert } = useAlert();
  const version = Constants.expoConfig?.version;

  const rateApp = async () => {
    try {
      if (await StoreReview.isAvailableAsync()) {
        await StoreReview.requestReview();
      } else if (STORE_URL) {
        await Linking.openURL(STORE_URL);
      }
    } catch (error) {
      console.error('Error opening app store:', error);
      showAlert({
        title: 'Could not open the store',
        message: 'Please visit the App Store or Google Play to rate our app.',
        type: 'info',
      });
    }
  };

  const contactSupport = async () => {
    const showFallback = () => showAlert({
      title: 'Contact support',
      message: `Email us at ${SUPPORT_EMAIL}`,
      type: 'info',
      copyableText: SUPPORT_EMAIL,
    });

    try {
      const subject = encodeURIComponent('Morf App Support Request');
      const body = encodeURIComponent(
        `Hi Morf Support Team,\n\n` +
        `I need help with:\n\n` +
        `Device: ${Platform.OS === 'ios' ? 'iOS' : 'Android'}\n` +
        `App Version: ${version}\n\n` +
        `Please describe your issue below:\n\n`
      );
      const url = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
      } else {
        showFallback();
      }
    } catch (error) {
      console.error('Error opening email:', error);
      showFallback();
    }
  };

  return (
    <SettingsGroup title="About">
      <SettingsRow label="Rate Morf" onPress={rateApp} />
      <SettingsRow label="Contact support" onPress={contactSupport} />
      {version ? <SettingsRow label="Version" right={<Text variant="body" tone="muted">{version}</Text>} /> : null}
    </SettingsGroup>
  );
}
