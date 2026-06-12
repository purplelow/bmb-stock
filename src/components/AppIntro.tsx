/**
 * 앱 구동 인트로/로딩 오버레이.
 * 네이티브 스플래시(정적 S 마크, 배경 #120B22)에서 끊김 없이 이어지도록
 * 같은 배경 위에서 S 마크가 부드럽게 떠오르고 워드마크가 나타난다.
 * 부팅(폰트+스토어 하이드레이션)이 끝나면(ready) 최소 표시시간을 보장한 뒤
 * 전체를 페이드아웃하며 onFinish를 호출해 앱으로 진입한다.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { Colors, Fonts, Type } from '@/constants/theme';

const S_PATH =
  'M656 396 C656 332 588 312 512 312 C436 312 368 344 368 416 ' +
  'C368 480 436 500 512 512 C588 524 656 544 656 608 ' +
  'C656 680 588 712 512 712 C436 712 368 692 368 628';

/** 부팅이 아무리 빨라도 브랜드 모먼트를 위해 최소 이 시간은 노출한다. */
const MIN_DISPLAY_MS = 1700;

interface AppIntroProps {
  /** 폰트 + 스토어 하이드레이션 완료 여부 */
  ready: boolean;
  /** 페이드아웃 완료 후 호출 — 부모가 오버레이를 언마운트 */
  onFinish: () => void;
}

export function AppIntro({ ready, onFinish }: AppIntroProps) {
  // 마운트 시각 — render 중 Date.now() 호출을 피하려고 effect에서 1회 기록.
  const mountedAt = useRef(0);

  // Animated.Value는 useState 지연 초기화로 1회만 생성(refs-during-render 회피).
  const [markOpacity] = useState(() => new Animated.Value(0));
  const [markScale] = useState(() => new Animated.Value(0.86));
  const [wordOpacity] = useState(() => new Animated.Value(0));
  const [wordY] = useState(() => new Animated.Value(16));
  const [overlayOpacity] = useState(() => new Animated.Value(1));

  const [dot0] = useState(() => new Animated.Value(0.3));
  const [dot1] = useState(() => new Animated.Value(0.3));
  const [dot2] = useState(() => new Animated.Value(0.3));

  // 진입 애니메이션 + 로딩 점 펄스
  useEffect(() => {
    Animated.parallel([
      Animated.timing(markOpacity, {
        toValue: 1,
        duration: 520,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(markScale, {
        toValue: 1,
        duration: 760,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(wordOpacity, {
        toValue: 1,
        delay: 420,
        duration: 560,
        useNativeDriver: true,
      }),
      Animated.timing(wordY, {
        toValue: 0,
        delay: 420,
        duration: 560,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const pulse = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: 480, delay, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.3, duration: 480, useNativeDriver: true }),
        ]),
      );
    const loop = Animated.parallel([pulse(dot0, 0), pulse(dot1, 160), pulse(dot2, 320)]);
    loop.start();
    return () => loop.stop();
  }, [markOpacity, markScale, wordOpacity, wordY, dot0, dot1, dot2]);

  // 마운트 시각 기록(render 밖에서).
  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  // 부팅 완료 시: 최소 표시시간 보장 후 페이드아웃 → onFinish
  useEffect(() => {
    if (!ready) return;
    const elapsed = mountedAt.current > 0 ? Date.now() - mountedAt.current : 0;
    const wait = Math.max(600, MIN_DISPLAY_MS - elapsed);
    const id = setTimeout(() => {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 460,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onFinish();
      });
    }, wait);
    return () => clearTimeout(id);
  }, [ready, overlayOpacity, onFinish]);

  return (
    <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
      <Animated.View
        style={{ opacity: markOpacity, transform: [{ scale: markScale }] }}
      >
        <Svg width={128} height={128} viewBox="0 0 1024 1024">
          <Defs>
            <LinearGradient id="introS" x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor="#7C3AED" />
              <Stop offset="1" stopColor="#A78BFA" />
            </LinearGradient>
          </Defs>
          <Path
            d={S_PATH}
            fill="none"
            stroke="url(#introS)"
            strokeWidth={78}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx={656} cy={396} r={40} fill="#A78BFA" />
        </Svg>
      </Animated.View>

      <Animated.View
        style={[styles.wordWrap, { opacity: wordOpacity, transform: [{ translateY: wordY }] }]}
      >
        <Text style={styles.word}>Setario</Text>
        <Text style={styles.tagline}>전략을 세팅하면, 시장이 답한다</Text>
      </Animated.View>

      <View style={styles.dots}>
        <Animated.View style={[styles.dot, { opacity: dot0 }]} />
        <Animated.View style={[styles.dot, { opacity: dot1 }]} />
        <Animated.View style={[styles.dot, { opacity: dot2 }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.bg.navy,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  wordWrap: {
    alignItems: 'center',
    marginTop: 24,
  },
  word: {
    fontFamily: Fonts.bold,
    fontSize: 30,
    lineHeight: 38,
    color: Colors.text.white,
    letterSpacing: 0.5,
  },
  tagline: {
    ...Type.label1,
    color: '#A78BFA',
    marginTop: 8,
  },
  dots: {
    position: 'absolute',
    bottom: 72,
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#7C3AED',
  },
});
