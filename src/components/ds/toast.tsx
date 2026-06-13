/**
 * 공통 토스트 — 브랜드 컬러 + 블러(글래스) 스타일.
 * 화면 어디서든 toast.show()로 호출(이벤트 에미터). ToastHost는 루트에 1개 마운트.
 * 정보성 알림(showAlert)을 대체. 확인/취소가 필요한 경우는 Alert(showConfirm) 유지.
 */
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Fonts, Radius, Shadow, Spacing, Type } from '@/constants/theme';

// 웹(react-native-web)은 useNativeDriver를 지원하지 않아 값이 초기값에 멈춘다.
// → 웹은 JS 드라이버(false), 네이티브는 네이티브 드라이버(true).
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export type ToastType = 'success' | 'error' | 'info';

interface ToastPayload {
  id: number;
  message: string;
  type: ToastType;
  duration: number;
}

// ───────────────────────── 이벤트 에미터 ─────────────────────────

type Listener = (t: ToastPayload) => void;
const listeners = new Set<Listener>();
let seq = 0;

export const toast = {
  show(message: string, type: ToastType = 'success', duration = 2600) {
    seq += 1;
    const payload: ToastPayload = { id: seq, message, type, duration };
    listeners.forEach((l) => l(payload));
  },
  success(message: string, duration?: number) {
    this.show(message, 'success', duration);
  },
  error(message: string, duration?: number) {
    this.show(message, 'error', duration);
  },
  info(message: string, duration?: number) {
    this.show(message, 'info', duration);
  },
};

// ───────────────────────── 타입별 스타일 ─────────────────────────

const TONE: Record<
  ToastType,
  { icon: keyof typeof Ionicons.glyphMap; accent: string; tint: 'light' | 'dark' }
> = {
  // 완료/안내는 브랜드 퍼플, 진짜 오류만 빨강.
  success: { icon: 'checkmark-circle', accent: Colors.brand.primary, tint: 'light' },
  info: { icon: 'information-circle', accent: Colors.brand.primary, tint: 'light' },
  error: { icon: 'alert-circle', accent: Colors.trade.buy, tint: 'light' },
};

// ───────────────────────── 단일 토스트 뷰 ─────────────────────────

function ToastItem({ data, onDone }: { data: ToastPayload; onDone: (id: number) => void }) {
  const insets = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(0)); // 0 숨김 → 1 표시

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();

    const t = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(({ finished }) => {
        if (finished) onDone(data.id);
      });
    }, data.duration);

    return () => clearTimeout(t);
  }, [data.id, data.duration, progress, onDone]);

  const tone = TONE[data.type];
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });

  return (
    <Animated.View
      style={[
        styles.item,
        { marginTop: insets.top + Spacing.sm, opacity: progress, transform: [{ translateY }] },
      ]}
      accessibilityRole="alert"
    >
      <BlurView intensity={40} tint={tone.tint} style={styles.blur}>
        <View style={styles.inner}>
          <View style={[styles.accentBar, { backgroundColor: tone.accent }]} />
          <Ionicons name={tone.icon} size={20} color={tone.accent} style={styles.icon} />
          <Text style={styles.message} numberOfLines={3}>
            {data.message}
          </Text>
        </View>
      </BlurView>
    </Animated.View>
  );
}

// ───────────────────────── 호스트(루트 마운트) ─────────────────────────

export function ToastHost() {
  const [items, setItems] = useState<ToastPayload[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    const listener: Listener = (t) => {
      setItems((prev) => [...prev, t].slice(-3)); // 최대 3개 동시 표시
      if (Platform.OS !== 'web') {
        AccessibilityInfo.announceForAccessibility?.(t.message);
      }
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const handleDone = (id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  };

  if (items.length === 0) return null;

  return (
    <View pointerEvents="none" style={styles.host}>
      {items.map((t) => (
        <ToastItem key={t.id} data={t} onDone={handleDone} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 1000,
  },
  item: {
    width: '100%',
    maxWidth: 480,
    paddingHorizontal: Spacing.lg,
  },
  blur: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border.base,
    ...(Shadow as object),
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    // 반투명 흰 배경을 블러 위에 얹어 글래스 느낌 + 가독성 확보.
    backgroundColor: 'rgba(255,255,255,0.72)',
    paddingVertical: Spacing.md,
    paddingRight: Spacing.lg,
    paddingLeft: Spacing.lg,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: Radius.lg,
    borderBottomLeftRadius: Radius.lg,
  },
  icon: {
    marginRight: Spacing.sm,
  },
  message: {
    ...Type.body3,
    color: Colors.text.title,
    fontFamily: Fonts.medium,
    flex: 1,
  },
});
