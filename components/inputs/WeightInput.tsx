import SectionLabel from '@/components/ui/SectionLabel';
import UnitToggle from '@/components/ui/UnitToggle';
import { useSound } from '@/hooks/useSound';
import playHapticFeedback from '@/lib/utils/haptic';
import { WeightUnit, convertWeight } from '@/lib/storage/userProfile';
import { space } from '@/lib/ui/tokens';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import CustomNumberKeyboard from './CustomNumberKeyboard';
import ValueField from './ValueField';

interface WeightInputProps {
  value: {
    value: number;
    unit: WeightUnit;
  };
  onChange: (weight: { value: number; unit: WeightUnit }) => void;
  style?: ViewStyle;
}

export default function WeightInput({ value, onChange, style }: WeightInputProps) {
  const [inputValue, setInputValue] = useState(value.value.toString());

  const { play: playNotification } = useSound('notification');
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [tempValue, setTempValue] = useState('');

  // Sync with external value changes
  useEffect(() => {
    setInputValue(value.value.toString());
  }, [value.value]);

  const handleUnitChange = (newUnit: WeightUnit) => {
    if (newUnit === value.unit) return;
    
    const convertedValue = convertWeight(value.value, value.unit, newUnit);
    setInputValue(convertedValue.toString());
    
    onChange({
      value: convertedValue,
      unit: newUnit,
    });
  };

  const handleInputPress = () => {
    setTempValue(inputValue);
    setKeyboardVisible(true);
  };

  const handleKeyboardDone = () => {
    const numValue = parseFloat(tempValue) || 0;
    setInputValue(tempValue);
    onChange({
      value: numValue,
      unit: value.unit,
    });
    setKeyboardVisible(false);
    playHapticFeedback('medium', false);
    playNotification();
  };

  const handleKeyboardCancel = () => {
    setTempValue(inputValue);
    setKeyboardVisible(false);
  };

  return (
    <>
      <View style={[styles.container, style]}>
        <SectionLabel style={styles.label}>Weight</SectionLabel>
        <UnitToggle
          value={value.unit}
          onChange={handleUnitChange}
          options={[
            { label: 'lbs', value: 'lbs' },
            { label: 'kg', value: 'kg' },
          ]}
        />
        <View style={styles.fields}>
          <ValueField value={inputValue || '0'} unit={value.unit} onPress={handleInputPress} />
        </View>
      </View>

      <CustomNumberKeyboard
        visible={keyboardVisible}
        value={tempValue}
        onValueChange={setTempValue}
        onDone={handleKeyboardDone}
        onCancel={handleKeyboardCancel}
        title="Weight"
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: space.section, gap: space.md },
  label: { marginBottom: 0 },
  fields: { flexDirection: 'row' },
});
