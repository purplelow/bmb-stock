import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { ColorValue, Platform, View, StyleSheet } from 'react-native';

import { Colors, Fonts, Radius } from '@/constants/theme';

/**
 * 활성 탭 아이콘 위 인디케이터 바(4x16, brand.primary) + 아이콘을 감싸는 렌더러.
 * focused일 때만 아이콘 위에 작은 라운드 바를 표시한다.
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
        <View style={[styles.indicator, focused && styles.indicatorActive]} />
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
    // 인디케이터 바(16) + 바-아이콘 간격(4) 만큼 위쪽 공간 확보.
    // 탭바 높이/패딩은 건드리지 않는다(라벨 잘림 재발 금지).
    paddingTop: 6,
  },
  indicator: {
    position: 'absolute',
    top: -6,
    width: 16,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: 'transparent',
  },
  indicatorActive: {
    backgroundColor: Colors.brand.primary,
  },
});
