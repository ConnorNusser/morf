// Feed author level: the status-window level plate (rank tile + "LV N").
import StatusLevelChip from '@/components/ui/StatusLevelChip';
import React from 'react';

function LevelChip({ level }: { level?: number }) {
  return <StatusLevelChip level={level} delay={((level ?? 0) * 397) % 2000} />;
}

export default React.memo(LevelChip);
