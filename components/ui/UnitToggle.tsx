import StatusSegmented from '@/components/ui/StatusSegmented';
import React from 'react';

interface UnitToggleProps<T extends string> {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}

/** Unit picker for form fields (lbs/kg, ft·in/cm). */
export default function UnitToggle<T extends string>({ options, value, onChange }: UnitToggleProps<T>) {
  return <StatusSegmented tabs={options.map(o => ({ key: o.value, label: o.label }))} active={value} onChange={onChange} />;
}
