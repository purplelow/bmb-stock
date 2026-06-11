import React from 'react';
import { Text, TextStyle } from 'react-native';
import { Colors, Type } from '@/constants/theme';
import { formatKRW, formatSignedKRW, formatPct } from '@/core/utils/format';

export type AmountFormat = 'krw' | 'pct' | 'signedKrw';
export type AmountSize = 'xl' | 'lg' | 'md' | 'sm';

export interface AmountTextProps {
  value: number;
  format?: AmountFormat;
  size?: AmountSize;
  /** 양수=빨강, 음수=파랑, 0=기본색으로 자동 착색 */
  colorBySign?: boolean;
  style?: TextStyle;
}

const SIZE_TYPE_MAP: Record<AmountSize, TextStyle> = {
  xl: Type.numXl,
  lg: Type.numLg,
  md: Type.body1,
  sm: Type.label1,
};

function getSignColor(value: number): string {
  if (value > 0) return Colors.trade.buy;   // 상승: 빨강
  if (value < 0) return Colors.trade.sell;  // 하락: 파랑
  return Colors.text.primary;
}

function formatValue(value: number, format: AmountFormat): string {
  switch (format) {
    case 'krw':
      return formatKRW(value);
    case 'signedKrw':
      return formatSignedKRW(value);
    case 'pct':
      return formatPct(value);
  }
}

export function AmountText({
  value,
  format = 'krw',
  size = 'md',
  colorBySign = false,
  style,
}: AmountTextProps) {
  const textStyle: TextStyle = {
    ...SIZE_TYPE_MAP[size],
    color: colorBySign ? getSignColor(value) : Colors.text.primary,
  };

  return <Text style={[textStyle, style]}>{formatValue(value, format)}</Text>;
}
