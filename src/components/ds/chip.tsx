import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Colors, Type, Radius } from '@/constants/theme';

export type ChipTone = 'default' | 'green' | 'red' | 'blue' | 'navy';
export type ChipSize = 'sm' | 'md';

export interface ChipProps {
  label: string;
  tone?: ChipTone;
  size?: ChipSize;
  style?: ViewStyle;
}

interface ToneStyle {
  bg: string;
  text: string;
}

const TONE_MAP: Record<ChipTone, ToneStyle> = {
  default: { bg: Colors.bg.surfaceDeep, text: Colors.text.secondary },
  green: { bg: Colors.brand.tint, text: Colors.brand.primary },
  red: { bg: Colors.trade.buyTint, text: Colors.trade.buy },
  blue: { bg: Colors.trade.sellTint, text: Colors.trade.sell },
  navy: { bg: Colors.bg.navySoft, text: Colors.text.white },
};

export function Chip({ label, tone = 'default', size = 'md', style }: ChipProps) {
  const toneStyle = TONE_MAP[tone];
  const isSm = size === 'sm';

  const containerStyle: ViewStyle = {
    backgroundColor: toneStyle.bg,
    borderRadius: Radius.full,
    paddingHorizontal: isSm ? 8 : 10,
    paddingVertical: isSm ? 2 : 4,
    alignSelf: 'flex-start',
  };

  const textStyle: TextStyle = {
    ...(isSm ? Type.caption1 : Type.label2),
    color: toneStyle.text,
  };

  return (
    <View style={[containerStyle, style]}>
      <Text style={textStyle}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({});
