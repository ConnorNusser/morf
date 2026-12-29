import SectionLabel from '@/components/ui/SectionLabel';
import UnitToggle from '@/components/ui/UnitToggle';
import { useSound } from '@/hooks/useSound';
import playHapticFeedback from '@/lib/utils/haptic';
import { HeightUnit, convertHeight } from '@/lib/storage/userProfile';
import { space } from '@/lib/ui/tokens';
import React, { useState } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import CustomNumberKeyboard from './CustomNumberKeyboard';
import ValueField from './ValueField';

interface HeightInputProps {
  value: {
    value: number;
    unit: HeightUnit;
  };
  onChange: (height: { value: number; unit: HeightUnit }) => void;
  style?: ViewStyle;
}

export default function HeightInput({ value, onChange, style }: HeightInputProps) {
  const [feet, setFeet] = useState(Math.floor(value.value));
  const [inches, setInches] = useState(Math.round((value.value - Math.floor(value.value)) * 12));
  const [cm, setCm] = useState(value.unit === 'cm' ? value.value : convertHeight(value.value, 'feet', 'cm'));

  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [activeInput, setActiveInput] = useState<'feet' | 'inches' | 'cm' | null>(null);
  const [tempValue, setTempValue] = useState('');
  
  const { play: playNotification } = useSound('notification');
  
  const handleUnitChange = (newUnit: HeightUnit) => {
    if (newUnit === value.unit) return;
    
    const convertedValue = convertHeight(value.value, value.unit, newUnit);
    
    if (newUnit === 'feet') {
      const newFeet = Math.floor(convertedValue);
      const newInches = Math.round((convertedValue - newFeet) * 12);
      setFeet(newFeet);
      setInches(newInches);
    } else {
      setCm(convertedValue);
    }
    
    onChange({
      value: convertedValue,
      unit: newUnit,
    });
  };

  const handleInputPress = (inputType: 'feet' | 'inches' | 'cm') => {
    setActiveInput(inputType);
    const currentValue = inputType === 'feet' ? feet.toString() : 
                        inputType === 'inches' ? inches.toString() : 
                        cm.toString();
    setTempValue(currentValue);
    setKeyboardVisible(true);
  };

  const handleKeyboardDone = () => {
    const numValue = parseInt(tempValue) || 0;
    
    if (activeInput === 'feet') {
      setFeet(numValue);
      const totalHeight = numValue + (inches / 12);
      onChange({
        value: totalHeight,
        unit: 'feet',
      });
    } else if (activeInput === 'inches') {
      setInches(numValue);
      const totalHeight = feet + (numValue / 12);
      onChange({
        value: totalHeight,
        unit: 'feet',
      });
    } else if (activeInput === 'cm') {
      setCm(numValue);
      onChange({
        value: numValue,
        unit: 'cm',
      });
    }
    
    setKeyboardVisible(false);
    setActiveInput(null);
    playHapticFeedback('medium', false);
    playNotification();
  };

  const handleKeyboardCancel = () => {
    setKeyboardVisible(false);
    setActiveInput(null);
    setTempValue('');
  };

  const titles = { feet: 'Feet', inches: 'Inches', cm: 'Height in cm' };

  return (
    <>
      <View style={[styles.container, style]}>
        <SectionLabel style={styles.label}>Height</SectionLabel>
        <UnitToggle
          value={value.unit}
          onChange={handleUnitChange}
          options={[
            { label: 'ft/in', value: 'feet' },
            { label: 'cm', value: 'cm' },
          ]}
        />
        <View style={styles.fields}>
          {value.unit === 'feet' ? (
            <>
              <ValueField value={feet.toString()} unit="ft" onPress={() => handleInputPress('feet')} />
              <ValueField value={inches.toString()} unit="in" onPress={() => handleInputPress('inches')} />
            </>
          ) : (
            <ValueField value={cm.toString()} unit="cm" onPress={() => handleInputPress('cm')} />
          )}
        </View>
      </View>

      <CustomNumberKeyboard
        visible={keyboardVisible}
        value={tempValue}
        onValueChange={setTempValue}
        onDone={handleKeyboardDone}
        onCancel={handleKeyboardCancel}
        title={activeInput ? titles[activeInput] : 'Height'}
        allowDecimal={false}
        maxLength={3}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: space.section, gap: space.md },
  label: { marginBottom: 0 },
  fields: { flexDirection: 'row', gap: space.md },
});
