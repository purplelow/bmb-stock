import React from 'react';
import { View, Text, Pressable, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Type, Spacing } from '@/constants/theme';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** 우측 커스텀 노드 (우선순위 높음) */
  right?: React.ReactNode;
  /** 우측 텍스트 (right 없을 때 표시) */
  rightText?: string;
  /** 우측 텍스트 하단 보조 노드 */
  rightSub?: React.ReactNode;
  /** 좌측 리딩 노드 (아이콘/썸네일 등) */
  leading?: React.ReactNode;
  onPress?: () => void;
  /** 우측 꺽쇠 화살표 표시 (기본: false) */
  chevron?: boolean;
  /** 하단 구분선 표시 (기본: true) */
  divider?: boolean;
  style?: ViewStyle;
}

export function ListRow({
  title,
  subtitle,
  right,
  rightText,
  rightSub,
  leading,
  onPress,
  chevron = false,
  divider = true,
  style,
}: ListRowProps) {
  const content = (
    <View style={[styles.row, divider && styles.divider, style]}>
      {leading && <View style={styles.leading}>{leading}</View>}

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.rightSection}>
        {right ?? (
          rightText ? (
            <View style={styles.rightTextGroup}>
              <Text style={styles.rightText}>{rightText}</Text>
              {rightSub}
            </View>
          ) : null
        )}
        {chevron && (
          <Ionicons name="chevron-forward" size={16} color={Colors.text.assistive} style={styles.chevron} />
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: Colors.bg.base,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
  },
  leading: {
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Type.body3,
    color: Colors.text.primary,
  },
  subtitle: {
    ...Type.caption1,
    color: Colors.text.alternative,
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: Spacing.sm,
  },
  rightTextGroup: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rightText: {
    ...Type.label1,
    color: Colors.text.primary,
  },
  chevron: {
    marginLeft: 4,
  },
  pressed: {
    opacity: 0.7,
  },
});
