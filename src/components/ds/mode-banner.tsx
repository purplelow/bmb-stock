/**
 * 최상단 풀폭 모드 배너 — 현재 거래 모드를 항상 인지할 수 있게 고지.
 * sim / vts / real 모드별 배경·텍스트 색상이 다르다.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Type } from '@/constants/theme';
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { MarketMode } from '@/core/types';

interface ModeBannerContent {
  label: string;
  bg: string;
  color: string;
}

const MODE_CONTENT: Record<MarketMode, ModeBannerContent> = {
  sim: {
    label: '시뮬레이션 모드 · 가상 자금으로 동작 중',
    bg: Colors.brand.tint,
    color: Colors.brand.dark,
  },
  vts: {
    label: 'KIS 모의투자 모드 · 실제 주문 아님',
    bg: Colors.bg.navySoft,
    color: Colors.text.white,
  },
  real: {
    label: '실전투자 모드 · 실제 주문이 발생합니다',
    bg: Colors.trade.buyTint,
    color: Colors.trade.buy,
  },
};

export function ModeBanner() {
  const mode = useSettingsStore((s) => s.mode);
  const content = MODE_CONTENT[mode];

  return (
    <View style={[styles.banner, { backgroundColor: content.bg }]}>
      <Text style={[styles.text, { color: content.color }]} numberOfLines={1}>
        {content.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    ...Type.caption1,
    fontFamily: Type.h2.fontFamily,
  },
});
