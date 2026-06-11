import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Colors } from '@/constants/theme';

export interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  /** 미지정 시 추세 자동 색상 (상승: 빨강 / 하락: 파랑) */
  color?: string;
}

function buildSparkPath(
  data: number[],
  w: number,
  h: number,
  paddingV = 3,
): string {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const drawH = h - paddingV * 2;

  const toX = (i: number) => (i / (data.length - 1)) * w;
  const toY = (v: number) => paddingV + drawH - ((v - min) / range) * drawH;

  let d = `M ${toX(0)} ${toY(data[0])}`;
  for (let i = 1; i < data.length; i++) {
    d += ` L ${toX(i)} ${toY(data[i])}`;
  }
  return d;
}

function buildSparkArea(
  data: number[],
  w: number,
  h: number,
  paddingV = 3,
): string {
  const line = buildSparkPath(data, w, h, paddingV);
  return `${line} L ${w} ${h} L 0 ${h} Z`;
}

export function Sparkline({
  data,
  width: fixedWidth,
  height = 24,
  color,
}: SparklineProps) {
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const w = fixedWidth ?? measuredWidth;

  const autoColor =
    color ??
    (data.length >= 2 && data[data.length - 1] >= data[0]
      ? Colors.trade.buy
      : Colors.trade.sell);

  const gradientId = 'sparkGrad';

  if (data.length < 2) {
    return (
      <View
        style={{ width: fixedWidth ?? 60, height }}
        onLayout={fixedWidth ? undefined : (e) => setMeasuredWidth(e.nativeEvent.layout.width)}
      />
    );
  }

  return (
    <View
      style={{ width: fixedWidth ?? 60, height }}
      onLayout={fixedWidth ? undefined : (e) => setMeasuredWidth(e.nativeEvent.layout.width)}
    >
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={autoColor} stopOpacity={0.15} />
              <Stop offset="1" stopColor={autoColor} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={buildSparkArea(data, w, height)} fill={`url(#${gradientId})`} />
          <Path
            d={buildSparkPath(data, w, height)}
            fill="none"
            stroke={autoColor}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </View>
  );
}
