import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

// 아이콘을 살짝 줄여(22) 아이콘+라벨 묶음이 바 높이에 꽉 차지 않게 한다.
// 묶음이 꽉 차면 라벨이 바 하단 경계로 밀려 한글 받침이 잘린다.
const ICON_SIZE = 22;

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
          paddingTop: 10,
          // iOS는 홈 인디케이터 safe-area 인셋이 자동 반영되므로 높이를 고정하지 않는다.
          // 웹/안드로이드는 인셋이 없어 기본 바가 낮음 → 높이·하단 여백을 넉넉히 줘
          // 라벨이 바 경계에 닿지 않게 한다(받침 잘림 방지).
          ...(Platform.OS !== 'ios' && { height: 76, paddingBottom: 16 }),
        },
        // 한글 받침까지 들어갈 lineHeight(16) + 하단 패딩으로 descender 여유 확보.
        tabBarLabelStyle: {
          fontFamily: Fonts.medium,
          fontSize: 11,
          lineHeight: 16,
          paddingBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '홈',
          tabBarIcon: ({ color }) => (
            <Ionicons name="home" color={color} size={ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="market"
        options={{
          title: '종목',
          tabBarIcon: ({ color }) => (
            <Ionicons name="stats-chart" color={color} size={ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="strategy"
        options={{
          // '자동매매'(4글자)는 5탭 폭에서 잘려서 '전략'으로 단축(화면 헤더는 '자동매매' 유지).
          title: '전략',
          tabBarIcon: ({ color }) => (
            <Ionicons name="flash" color={color} size={ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: '기록',
          tabBarIcon: ({ color }) => (
            <Ionicons name="receipt" color={color} size={ICON_SIZE} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '설정',
          tabBarIcon: ({ color }) => (
            <Ionicons name="settings" color={color} size={ICON_SIZE} />
          ),
        }}
      />
    </Tabs>
  );
}
