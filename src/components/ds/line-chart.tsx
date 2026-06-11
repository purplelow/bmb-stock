import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Colors } from '@/constants/theme';

export interface LineChartProps {
  data: number[];
  height?: number;
  /** 미지정 시 데이터 추세 기반 자동 색상 (상승: 빨강 / 하락: 파랑) */
  color?: string;
}

function buildLinePath(
  data: number[],
  width: number,
  height: number,
  paddingV = 8,
): string {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const drawH = height - paddingV * 2;

  const toX = (i: number) => (i / (data.length - 1)) * width;
  const toY = (v: number) => paddingV + drawH - ((v - min) / range) * drawH;

  let d = `M ${toX(0)} ${toY(data[0])}`;
  for (let i = 1; i < data.length; i++) {
    d += ` L ${toX(i)} ${toY(data[i])}`;
  }
  return d;
}

function buildAreaPath(
  data: number[],
  width: number,
  height: number,
  paddingV = 8,
): string {
  const linePath = buildLinePath(data, width, height, paddingV);
  const lastX = (1) * width;
  return `${linePath} L ${lastX} ${height} L 0 ${height} Z`;
}

export function LineChart({ data, height = 160, color }: LineChartProps) {
  const [width, setWidth] = useState(0);

  const autoColor =
    color ??
    (data.length >= 2 && data[data.length - 1] >= data[0]
      ? Colors.trade.buy
      : Colors.trade.sell);

  const gradientId = 'lineChartGrad';

  if (data.length < 2) {
    return (
      <View
        style={[styles.placeholder, { height }]}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      />
    );
  }

  return (
    <View
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={autoColor} stopOpacity={0.18} />
              <Stop offset="1" stopColor={autoColor} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {/* 그라데이션 영역 */}
          <Path
            d={buildAreaPath(data, width, height)}
            fill={`url(#${gradientId})`}
          />
          {/* 라인 */}
          <Path
            d={buildLinePath(data, width, height)}
            fill="none"
            stroke={autoColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: 'transparent',
  },
});
