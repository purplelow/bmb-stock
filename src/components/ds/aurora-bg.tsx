/**
 * 오로라 배경 — 라이트 테마 위에 은은한 브랜드 그라데이션 얼룩.
 * 화면 배경에 깔아 글래스 카드가 떠 보이게 하는 '전반적 느낌' 레이어.
 * pointerEvents=none, 매우 낮은 불투명도라 가독성에 영향 없음.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

export function AuroraBg() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          {/* 좌상단 퍼플 글로우 */}
          <RadialGradient id="aurora-a" cx="12%" cy="0%" r="60%">
            <Stop offset="0" stopColor="#8B5CF6" stopOpacity={0.13} />
            <Stop offset="1" stopColor="#8B5CF6" stopOpacity={0} />
          </RadialGradient>
          {/* 우상단 옅은 블루 글로우 */}
          <RadialGradient id="aurora-b" cx="98%" cy="14%" r="55%">
            <Stop offset="0" stopColor="#3282F5" stopOpacity={0.07} />
            <Stop offset="1" stopColor="#3282F5" stopOpacity={0} />
          </RadialGradient>
          {/* 하단 은은한 퍼플 번짐 */}
          <RadialGradient id="aurora-c" cx="50%" cy="100%" r="70%">
            <Stop offset="0" stopColor="#A78BFA" stopOpacity={0.08} />
            <Stop offset="1" stopColor="#A78BFA" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#aurora-a)" />
        <Rect width="100%" height="100%" fill="url(#aurora-b)" />
        <Rect width="100%" height="100%" fill="url(#aurora-c)" />
      </Svg>
    </View>
  );
}
