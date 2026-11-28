import StatusPanel from '@/components/ui/StatusPanel';
import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Optional notched title. */
  title?: string;
  padding?: number;
}

// Status-window card: a soft glowing frame (components/ui/StatusPanel).
function Card({ children, style, title }: CardProps) {
  return (
    <StatusPanel title={title} strength="soft" style={style}>
      {children}
    </StatusPanel>
  );
}

export default Card;
