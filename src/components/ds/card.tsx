import React from 'react';
import { Pressable, View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, GlowShadow, Radius, Shadow, Spacing } from '@/constants/theme';

export interface CardProps {
  children: React.ReactNode;
  /** 내부 패딩 (기본: Spacing.lg = 16) */
  padding?: number;
  /** 터치 핸들러가 있으면 Pressable로 렌더링 */
  onPress?: () => void;
  /** true면 은은한 브랜드색 글로우 그림자(GlowShadow) 적용 */
  glow?: boolean;
  style?: ViewStyle;
}

export function Card({ children, padding = Spacing.lg, onPress, glow = false, style }: CardProps) {
  const cardStyle: ViewStyle = {
    backgroundColor: Colors.bg.base,
    borderRadius: Radius.lg,
    padding,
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
});
