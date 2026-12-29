// Tab-bar icons, one monoline family: 24 grid, stroke 2, round caps. Selection
// is shown by color alone. The workout tab carries the app's hex mark.
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

interface IconProps {
  size: number;
  color: string;
}

function Glyph({ size, color, d, children }: IconProps & { d: string; children?: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
      {children}
    </Svg>
  );
}

export const HomeIcon = (p: IconProps) => <Glyph {...p} d="M3 10.5L12 3L21 10.5V21H15V15H9V21H3Z" />;

/** Rising bars: this tab is strength, totals and trends. */
export const HistoryIcon = (p: IconProps) => <Glyph {...p} d="M5 20V14M12 20V9M19 20V4" />;

export const WorkoutIcon = (p: IconProps) => <Glyph {...p} d="M12 2L21 7V17L12 22L3 17V7ZM12 8V16M8 12H16" />;

/** A plain list. */
export const RoutinesIcon = (p: IconProps) => <Glyph {...p} d="M9 6H20M9 12H20M9 18H20M4 6H4.01M4 12H4.01M4 18H4.01" />;

export const ProfileIcon = (p: IconProps) => (
  <Glyph {...p} d="M5 21V20A5 5 0 0 1 10 15H14A5 5 0 0 1 19 20V21">
    <Circle cx={12} cy={7.5} r={4} />
  </Glyph>
);
