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
import { AuroraBg } from './aurora-bg';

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
  /** 오로라 그라데이션 배경 — 필요한 화면에서만 명시적으로 켠다(기본 꺼짐). */
  aurora?: boolean;
  style?: ViewStyle;
}

export function Screen({
  children,
  scroll = false,
  refreshing = false,
  onRefresh,
  padded = true,
  bg = Colors.bg.base,
  aurora = false,
  style,
}: ScreenProps) {
  // 오로라는 명시적으로 켠 화면(홈 등 카드 중심)에서만. 리스트 화면은 깨끗한 흰 배경 유지.
  const showAurora = aurora;
  // 오로라가 보이려면 콘텐츠 배경을 투명하게 둔다.
  const contentBg = showAurora ? 'transparent' : bg;

  if (scroll) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
        {showAurora ? <AuroraBg /> : null}
        <ScrollView
          style={{ flex: 1, backgroundColor: contentBg }}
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
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
      {showAurora ? <AuroraBg /> : null}
      <View
        style={[
          {
            flex: 1,
            backgroundColor: contentBg,
            paddingHorizontal: padded ? Spacing.page : 0,
          },
          style,
        ]}
      >
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
});
