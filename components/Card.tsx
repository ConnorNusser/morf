import StatusPanel from '@/components/ui/StatusPanel';
import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Optional heading. */
  title?: string;
}

// The standard card (components/ui/StatusPanel).
function Card({ children, style, title }: CardProps) {
  return (
    <StatusPanel title={title} style={style}>
      {children}
    </StatusPanel>
  );
}

export default Card;
