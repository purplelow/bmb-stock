/**
 * 종목 아바타 — 브랜드 퍼플 단색 계열의 은은한 유리 원.
 * 무지개색·강한 2겹 대비를 걷어내고, 좌상단 하이라이트 + 옅은 퍼플 틴트 +
 * 헤어라인 테두리만 남겨 깔끔하게 처리한다.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Colors, Type } from '@/constants/theme';

export interface StockAvatarProps {
  name: string;
  code: string;
  size?: number;
}

export function StockAvatar({ name, code, size = 40 }: StockAvatarProps) {
  const initials = name.replace(/\s+/g, '').slice(0, 2);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="stockGlass" cx="34%" cy="28%" r="85%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.95} />
            <Stop offset="0.55" stopColor="#EDE7FB" stopOpacity={1} />
            <Stop offset="1" stopColor="#DCD2F3" stopOpacity={1} />
          </RadialGradient>
        </Defs>
        <Circle
          cx={50}
          cy={50}
          r={47}
          fill="url(#stockGlass)"
          stroke="#FFFFFF"
          strokeOpacity={0.9}
          strokeWidth={2}
        />
      </Svg>
      <Text
        style={[styles.text, { fontSize: size * 0.34 }]}
        numberOfLines={1}
      >
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...Type.label1,
    color: Colors.brand.dark,
    fontFamily: Type.h2.fontFamily,
  },
});
