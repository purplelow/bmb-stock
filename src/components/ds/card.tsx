import React from 'react';
import { Pressable, View, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import {
  Colors,
  Glass,
  GlowShadow,
  HairlineBorder,
  Radius,
  Shadow,
  SoftGlow,
  Spacing,
} from '@/constants/theme';

export interface CardProps {
  children: React.ReactNode;
  /** 내부 패딩 (기본: Spacing.lg = 16) */
  padding?: number;
  /** 터치 핸들러가 있으면 Pressable로 렌더링 */
  onPress?: () => void;
  /** true면 은은한 브랜드색 글로우 그림자(GlowShadow) 적용 */
  glow?: boolean;
  /** 'glass'면 반투명 블러 유리 카드(히어로·강조용). 기본 'solid'. */
  variant?: 'solid' | 'glass';
  style?: ViewStyle;
}

export function Card({
  children,
  padding = Spacing.lg,
  onPress,
  glow = false,
  variant = 'solid',
  style,
}: CardProps) {
  // ── 글래스: 그림자(외곽) + 블러/헤어라인(클립) + 반투명 콘텐츠(내부) ──
  // caller style은 외곽(마진 등)에 적용. gap 등 자식 레이아웃에 의존하는 카드에는 쓰지 말 것.
  if (variant === 'glass') {
    const inner = (
      <View style={styles.glassClip}>
        <BlurView intensity={22} tint="light" style={StyleSheet.absoluteFill} />
        <View style={{ padding, backgroundColor: Glass.fill }}>{children}</View>
      </View>
    );
    const outerStyle: ViewStyle = { borderRadius: Radius.xl, ...(glow ? SoftGlow : Shadow) };
    if (onPress) {
      return (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [style, outerStyle, pressed && styles.pressed]}
        >
          {inner}
        </Pressable>
      );
    }
    return <View style={[style, outerStyle]}>{inner}</View>;
  }

  // ── 기본(solid): 흰 배경 + 브랜드 헤어라인(라이트 글래스 느낌) + 그림자 ──
  const cardStyle: ViewStyle = {
    backgroundColor: Colors.bg.base,
    borderRadius: Radius.lg,
    padding,
    ...HairlineBorder,
    ...(glow ? GlowShadow : Shadow),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [cardStyle, pressed && styles.pressed, style]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={[cardStyle, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.9,
  },
  glassClip: {
    borderRadius: Radius.xl,
    overflow: 'hidden',
    ...HairlineBorder,
  },
});
