import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Colors, Type, Radius, Spacing } from '@/constants/theme';

export interface StepperProps {
  value: number;
  onValueChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

export function Stepper({ value, onValueChange, min = 1, max, step = 1 }: StepperProps) {
  const canDecrement = value - step >= min;
  const canIncrement = max === undefined || value + step <= max;

  const decrement = () => {
    if (canDecrement) onValueChange(value - step);
  };

  const increment = () => {
    if (canIncrement) onValueChange(value + step);
  };

  return (
    <View style={styles.row}>
      <Pressable
        onPress={decrement}
        disabled={!canDecrement}
        style={[styles.btn, !canDecrement && styles.btnDisabled]}
      >
        <Text style={[styles.btnText, !canDecrement && styles.btnTextDisabled]}>-</Text>
      </Pressable>

      <View style={styles.valueWrap}>
        <Text style={styles.value}>{value.toLocaleString('ko-KR')}</Text>
      </View>

      <Pressable
        onPress={increment}
        disabled={!canIncrement}
        style={[styles.btn, !canIncrement && styles.btnDisabled]}
      >
        <Text style={[styles.btnText, !canIncrement && styles.btnTextDisabled]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  btn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    borderColor: Colors.border.strong,
  },
  btnText: {
    ...Type.body1,
    color: Colors.brand.primary,
    lineHeight: 22,
  },
  btnTextDisabled: {
    color: Colors.text.disabled,
  },
  valueWrap: {
    minWidth: 60,
    alignItems: 'center',
  },
  value: {
    ...Type.body1,
    color: Colors.text.primary,
  },
});
