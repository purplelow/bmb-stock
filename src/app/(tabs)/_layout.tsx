import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.brand.primary,
        tabBarInactiveTintColor: Colors.text.assistive,
        tabBarStyle: {
          backgroundColor: Colors.bg.base,
          borderTopColor: Colors.border.light,
          paddingTop: 6,
          // iOS는 홈 인디케이터 safe-area 인셋이 자동 반영되므로 높이를 고정하지 않는다.
          // 웹/안드로이드는 인셋이 없어 49px 기본 바가 바닥에 붙어 보임 → 높이·하단 여백 보강.
          ...(Platform.OS !== 'ios' && { height: 64, paddingBottom: 10 }),
        },
        tabBarLabelStyle: { fontFamily: Fonts.medium, fontSize: 11, marginTop: 2 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '홈',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: '종목',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="stats-chart" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="strategy"
        options={{
          // '자동매매'(4글자)는 5탭 폭에서 잘려서 '전략'으로 단축(화면 헤더는 '자동매매' 유지).
          title: '전략',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flash" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: '기록',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '설정',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
