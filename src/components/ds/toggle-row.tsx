import React from 'react';
import { View, Text, Switch, StyleSheet } from 'react-native';
import { Colors, Type, Spacing } from '@/constants/theme';

export interface ToggleRowProps {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}

export function ToggleRow({ title, description, value, onValueChange, disabled = false }: ToggleRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={[styles.title, disabled && styles.disabledText]}>{title}</Text>
        {description ? (
          <Text style={[styles.desc, disabled && styles.disabledText]}>{description}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: Colors.border.strong, true: Colors.brand.primary }}
        thumbColor={Colors.text.white}
        ios_backgroundColor={Colors.border.strong}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: 2,
    marginRight: Spacing.md,
  },
  title: {
    ...Type.body3,
    color: Colors.text.primary,
  },
  desc: {
    ...Type.caption1,
    color: Colors.text.alternative,
  },
  disabledText: {
    color: Colors.text.disabled,
  },
});
