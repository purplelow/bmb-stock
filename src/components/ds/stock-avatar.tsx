/**
 * 종목 글래스 아바타 — 레퍼런스 "Glass Icon Set" 기법 재현.
 * 뒤에 선명한 색 원 + 앞에 반투명 프로스티드 유리 원(빛 테두리·그라데이션) + 소프트 그림자.
 * 종목코드 해시로 색 계열을 배정해 종목 구분이 되게 한다.
 */
import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Type } from '@/constants/theme';

export interface StockAvatarProps {
  name: string;
  code: string;
  size?: number;
}

/** 색 계열: base=뒤 선명 도형, dark=이니셜 텍스트 */
const HUES = [
  { base: '#7C3AED', dark: '#5B21B6' }, // 퍼플(브랜드)
  { base: '#3B82F6', dark: '#1D4ED8' }, // 블루
  { base: '#14B8A6', dark: '#0F766E' }, // 틸
  { base: '#F43F5E', dark: '#BE123C' }, // 로즈
  { base: '#F59E0B', dark: '#B45309' }, // 앰버
  { base: '#6366F1', dark: '#4338CA' }, // 인디고
];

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
  const hueIndex = hashCode(code) % HUES.length;
  const hue = HUES[hueIndex];
  // 그라데이션 id는 색 계열별로만 두어(동일 계열끼리 동일) 웹 DOM id 충돌을 피한다.
  const gid = `glassAvatar${hueIndex}`;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={gid} cx="36%" cy="30%" r="80%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
            <Stop offset="0.45" stopColor={hue.base} stopOpacity={0.32} />
            <Stop offset="1" stopColor={hue.base} stopOpacity={0.5} />
          </RadialGradient>
        </Defs>
        {/* 뒤 선명한 도형 — 우상단에 살짝 비쳐 나옴 */}
        <Circle cx={64} cy={38} r={26} fill={hue.base} opacity={0.9} />
        {/* 앞 프로스티드 유리 도형 + 빛 테두리 */}
        <Circle
          cx={48}
          cy={54}
          r={34}
          fill={`url(#${gid})`}
          stroke="#FFFFFF"
          strokeOpacity={0.7}
          strokeWidth={2}
        />
      </Svg>
      <Text
        style={[
          styles.text,
          {
            fontSize: size * 0.34,
            color: hue.dark,
            // 텍스트를 앞 유리 원 중심(48,54)에 맞춰 미세 정렬
            transform: [{ translateX: -size * 0.02 }, { translateY: size * 0.04 }],
          },
        ]}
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
    // 소프트 그림자로 유리가 살짝 떠 보이게
    ...Platform.select({
      ios: {
        shadowColor: '#1E293B',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.16,
        shadowRadius: 5,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  text: {
    ...Type.label1,
    fontFamily: Type.h2.fontFamily,
  },
});
