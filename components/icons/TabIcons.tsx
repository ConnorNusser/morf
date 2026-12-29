// Tab-bar icons: Apple's SF Symbols, outlined when idle and solid when selected.
// Android, and iOS 15 where some symbols don't exist, get the matching Ionicons.
import { Ionicons } from '@expo/vector-icons';
import { SFSymbol, SymbolView } from 'expo-symbols';
import React, { ComponentProps } from 'react';
import { Platform } from 'react-native';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface Symbol {
  idle: SFSymbol;
  selected: SFSymbol;
  fallbackIdle: IoniconName;
  fallbackSelected: IoniconName;
}

const SYMBOLS = {
  home: { idle: 'house', selected: 'house.fill', fallbackIdle: 'home-outline', fallbackSelected: 'home' },
  history: { idle: 'chart.bar', selected: 'chart.bar.fill', fallbackIdle: 'bar-chart-outline', fallbackSelected: 'bar-chart' },
  workout: { idle: 'dumbbell', selected: 'dumbbell.fill', fallbackIdle: 'barbell-outline', fallbackSelected: 'barbell' },
  routines: { idle: 'list.bullet.clipboard', selected: 'list.bullet.clipboard.fill', fallbackIdle: 'clipboard-outline', fallbackSelected: 'clipboard' },
  profile: { idle: 'person', selected: 'person.fill', fallbackIdle: 'person-outline', fallbackSelected: 'person' },
} as const satisfies Record<string, Symbol>;

export type TabIconName = keyof typeof SYMBOLS;

const SIZE = 28;
const HAS_SYMBOLS = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 16;

export default function TabIcon({ name, focused, color }: { name: TabIconName; focused: boolean; color: string }) {
  const symbol = SYMBOLS[name];
  if (!HAS_SYMBOLS) {
    return <Ionicons name={focused ? symbol.fallbackSelected : symbol.fallbackIdle} size={SIZE - 2} color={color} />;
  }
  return (
    <SymbolView
      name={focused ? symbol.selected : symbol.idle}
      size={SIZE}
      weight="medium"
      tintColor={color}
      resizeMode="scaleAspectFit"
    />
  );
}
