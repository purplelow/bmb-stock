import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Colors, Type, Radius, Spacing } from '@/constants/theme';

export interface SegmentedOption {
  label: string;
  value: string;
}

export interface SegmentedProps {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
}

export function Segmented({ options, value, onChange }: SegmentedProps) {
  return (
    <View style={styles.track}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.segment, active && styles.activeSegment]}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: Colors.brand.tint,
    borderRadius: Radius.md,
    padding: 3,
    gap: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
    borderRadius: Radius.sm,
  },
  activeSegment: {
    backgroundColor: Colors.bg.base,
  },
  label: {
    ...Type.label1,
    color: Colors.brand.primary,
  },
  activeLabel: {
    color: Colors.text.primary,
  },
});
