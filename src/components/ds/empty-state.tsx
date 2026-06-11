import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Type, Spacing } from '@/constants/theme';
import { Button } from './button';

export interface EmptyStateProps {
  /** Ionicons 아이콘 이름 */
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  description?: string;
  /** 액션 버튼 레이블 */
  actionLabel?: string;
  /** 액션 버튼 콜백 */
  onAction?: () => void;
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Ionicons name={icon} size={40} color={Colors.text.assistive} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.desc}>{description}</Text> : null}
      {actionLabel ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          size="md"
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl * 2,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  iconWrap: {
    marginBottom: Spacing.sm,
  },
  title: {
    ...Type.body2,
    color: Colors.text.alternative,
    textAlign: 'center',
  },
  desc: {
    ...Type.label2,
    color: Colors.text.assistive,
    textAlign: 'center',
  },
  button: {
    marginTop: Spacing.md,
    alignSelf: 'center',
  },
});
