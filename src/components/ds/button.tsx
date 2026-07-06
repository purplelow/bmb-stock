import React from 'react';
import {
  Pressable,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors, Type, Radius } from '@/constants/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'lg' | 'md' | 'sm';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  /** true면 완전 라운드(pill) 형태로 렌더링 */
  pill?: boolean;
  style?: ViewStyle;
}

const HEIGHT: Record<ButtonSize, number> = {
  lg: 56,
  md: 48,
  sm: 36,
};

const PADDING_H: Record<ButtonSize, number> = {
  lg: 24,
  md: 20,
  sm: 16,
};

const TEXT_STYLE: Record<ButtonSize, TextStyle> = {
  lg: Type.body1,
  md: Type.body2,
  sm: Type.label1,
};

function getVariantStyles(variant: ButtonVariant, pressed: boolean): {
  container: ViewStyle;
  text: TextStyle;
} {
  const opacity = pressed ? 0.85 : 1;

  switch (variant) {
    case 'primary':
      return {
        container: {
          backgroundColor: Colors.brand.primary,
          opacity,
        },
        text: { color: Colors.text.white },
      };
    case 'secondary':
      return {
        container: {
          backgroundColor: Colors.brand.tint,
          opacity,
        },
        text: { color: Colors.brand.primary },
      };
    case 'danger':
      return {
        container: {
          backgroundColor: Colors.status.danger,
          opacity,
        },
        text: { color: Colors.text.white },
      };
    case 'ghost':
      return {
        container: {
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: Colors.border.base,
          opacity,
        },
        text: { color: Colors.text.primary },
      };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  fullWidth = false,
  pill = false,
  style,
}: ButtonProps) {
  const handlePress = async () => {
    if (disabled || loading) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress?.();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => {
        const variantStyles = getVariantStyles(variant, pressed);
        return [
          styles.base,
          {
            height: HEIGHT[size],
            paddingHorizontal: pill ? PADDING_H[size] + 8 : PADDING_H[size],
            borderRadius: pill ? Radius.full : Radius.md,
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
          },
          variantStyles.container,
          disabled && styles.disabled,
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const variantStyles = getVariantStyles(variant, pressed);
        return loading ? (
          <ActivityIndicator
            color={variant === 'primary' || variant === 'danger' ? Colors.text.white : Colors.brand.primary}
          />
        ) : (
          <Text style={[TEXT_STYLE[size], variantStyles.text, disabled && styles.disabledText]}>
            {label}
          </Text>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    backgroundColor: Colors.brand.disabled,
    borderWidth: 0,
  },
  disabledText: {
    color: Colors.text.white,
  },
});
