/**
 * 종목 아바타 — 실제 종목 로고(원형) + 로딩/실패 시 퍼플 이니셜 폴백.
 *
 * 로고 출처: 토스증권 공개 CDN(종목코드 기반). 공식 API가 아니라 편의상 사용하므로,
 * 정식 서비스 출시 시에는 로고 라이선스 확보/자체 호스팅으로 교체해야 한다.
 */
import React, { useState } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Colors, Type } from '@/constants/theme';

export interface StockAvatarProps {
  name: string;
  code: string;
  size?: number;
}

/** 종목코드 → 로고 이미지 URL (토스증권 CDN). */
function logoUrl(code: string): string {
  return `https://static.toss.im/png-icons/securities/icn-sec-fill-${code}.png`;
}

export function StockAvatar({ name, code, size = 40 }: StockAvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name.replace(/\s+/g, '').slice(0, 2);

  // 로고가 있으면 원형으로 표시.
  if (!failed) {
    return (
      <View style={[styles.wrap, { width: size, height: size, borderRadius: size / 2 }]}>
        <Image
          source={{ uri: logoUrl(code) }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  // 폴백: 브랜드 퍼플 단색 은은한 유리 원 + 이니셜.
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
      <Text style={[styles.text, { fontSize: size * 0.34 }]} numberOfLines={1}>
        {initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // 로고 배경이 흰색인 종목도 있어 은은한 테두리로 원형을 또렷하게.
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border.base,
  },
  text: {
    ...Type.label1,
    color: Colors.brand.dark,
    fontFamily: Type.h2.fontFamily,
  },
});
