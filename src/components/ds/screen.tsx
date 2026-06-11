import React from 'react';
import {
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native';
import { Colors, Spacing } from '@/constants/theme';

export interface ScreenProps {
  children: React.ReactNode;
  /** 스크롤 가능 여부 (기본: false) */
  scroll?: boolean;
  /** 새로고침 중 여부 */
  refreshing?: boolean;
  /** 당겨서 새로고침 콜백 */
  onRefresh?: () => void;
  /** 좌우 페이지 패딩 적용 여부 (기본: true) */
  padded?: boolean;
  /** 배경색 (기본: Colors.bg.base) */
  bg?: string;
  style?: ViewStyle;
}

export function Screen({
  children,
  scroll = false,
  refreshing = false,
  onRefresh,
  padded = true,
  bg = Colors.bg.base,
  style,
}: ScreenProps) {
  const containerStyle: ViewStyle = {
    flex: 1,
    backgroundColor: bg,
  };

  const contentStyle: ViewStyle = {
    flex: scroll ? undefined : 1,
    paddingHorizontal: padded ? Spacing.page : 0,
  };

  if (scroll) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
        <ScrollView
          style={{ flex: 1, backgroundColor: bg }}
          contentContainerStyle={[{ paddingHorizontal: padded ? Spacing.page : 0 }, style]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={Colors.brand.primary}
              />
            ) : undefined
          }
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, containerStyle]}>
      <View style={[contentStyle, style]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
});
