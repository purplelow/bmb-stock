import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Colors, Type, Spacing } from '@/constants/theme';

export interface SectionHeaderProps {
  title: string;
  /** 우측 액션 버튼 텍스트 */
  actionLabel?: string;
  /** 우측 액션 버튼 콜백 */
  onAction?: () => void;
}

export function SectionHeader({ title, actionLabel, onAction }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={12}>
          <Text style={styles.action}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  title: {
    ...Type.body1,
    color: Colors.text.title,
  },
  action: {
    ...Type.label1,
    color: Colors.brand.primary,
  },
});
