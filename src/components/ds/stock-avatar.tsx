/**
 * 종목 원형 아바타 — 이름 앞 2글자(공백 제거) + code 해시 기반 파스텔 배경.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Type } from '@/constants/theme';

export interface StockAvatarProps {
  name: string;
  code: string;
  size?: number;
}

const PASTEL_COLORS = ['#F3EEFD', '#EDE4FD', '#E4D9FB', '#F5F0FF', '#EFE8FC'];

function hashCode(code: string): number {
  let hash = 0;
  for (let i = 0; i < code.length; i++) {
    hash = (hash << 5) - hash + code.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function StockAvatar({ name, code, size = 40 }: StockAvatarProps) {
  const initials = name.replace(/\s+/g, '').slice(0, 2);
  const bg = PASTEL_COLORS[hashCode(code) % PASTEL_COLORS.length];

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.36 }]} numberOfLines={1}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...Type.label1,
    color: Colors.brand.dark,
    fontFamily: Type.h2.fontFamily,
  },
});
