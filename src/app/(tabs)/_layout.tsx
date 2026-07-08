import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { ColorValue, Platform, View, StyleSheet } from 'react-native';

import { Colors, Fonts, Radius } from '@/constants/theme';

/**
 * 활성 탭 아이콘 뒤 글래스 필(pill) 렌더러.
 * focused일 때만 아이콘 뒤에 은은한 퍼플 프로스티드 타일(헤어라인 + 소프트 글로우)을 깐다.
 * 탭바 높이/라벨 스타일은 건드리지 않는다(라벨 잘림 재발 금지).
 */
function makeTabIcon(iconName: React.ComponentProps<typeof Ionicons>['name']) {
  return function TabIcon({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) {
    return (
      <View style={styles.iconWrap}>
        {focused && <View style={styles.glassPill} />}
        <Ionicons name={iconName} color={color as string} size={size} />
      </View>
    );
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.brand.primary,
        tabBarInactiveTintColor: Colors.text.assistive,
        // 웹/안드로이드 기본 탭바(49px)는 라벨 칸이 0으로 붕괴해 글자가 안 보인다.
        // 바 높이를 84로 키워 아이콘+라벨 공간을 확보(iOS는 safe-area 인셋 자동 처리).
        tabBarStyle: {
          backgroundColor: Colors.bg.base,
          borderTopColor: Colors.border.light,
          ...(Platform.OS !== 'ios' && { height: 84, paddingTop: 10, paddingBottom: 14 }),
        },
        tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: 11, lineHeight: 16 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '홈',
          tabBarIcon: makeTabIcon('home'),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: '종목',
          tabBarIcon: makeTabIcon('stats-chart'),
        }}
      />
      <Tabs.Screen
        name="strategy"
        options={{
          title: '전략',
          tabBarIcon: makeTabIcon('flash'),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: '기록',
          tabBarIcon: makeTabIcon('receipt'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '설정',
          tabBarIcon: makeTabIcon('settings'),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    // 아이콘 주변에 글래스 필이 감쌀 여백. 탭바 높이/패딩은 건드리지 않는다.
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  // 활성 탭 뒤 은은한 퍼플 글래스 타일
  glassPill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radius.lg,
    backgroundColor: Colors.brand.tint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.brand.primary + '40', // 25% 브랜드 테두리
    ...Platform.select({
      ios: {
        shadowColor: Colors.brand.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.22,
        shadowRadius: 6,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
});
