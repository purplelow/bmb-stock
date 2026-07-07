/**
 * 스탯 카드 — 3분할 가로 배치용 소형 카드.
 * 위: 회색 라벨 / 아래: 볼드 값 / 선택: 보조 텍스트(tone에 따라 색상).
 */
import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Glass, HairlineBorder, Type, Radius, Shadow, Spacing } from '@/constants/theme';

export type StatCardTone = 'default' | 'brand' | 'buy' | 'sell';

export interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  tone?: StatCardTone;
  style?: ViewStyle;
}

const TONE_COLOR: Record<StatCardTone, string> = {
  default: Colors.text.alternative,
  brand: Colors.brand.primary,
  buy: Colors.trade.buy,
  sell: Colors.trade.sell,
};

export function StatCard({ label, value, sub, tone = 'default', style }: StatCardProps) {
  return (
    <View style={[styles.card, style]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
      {sub ? (
        <Text style={[styles.sub, { color: TONE_COLOR[tone] }]} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    // 반투명 표면 + 헤어라인 — 오로라 배경 위 글래스 느낌
    backgroundColor: Glass.fill,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: 2,
    ...HairlineBorder,
    ...Shadow,
  },
  label: {
    ...Type.caption1,
    color: Colors.text.alternative,
  },
  value: {
    ...Type.body1,
    color: Colors.text.title,
  },
  sub: {
    ...Type.caption1,
  },
});
