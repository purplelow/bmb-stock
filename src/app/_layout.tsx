import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

import { AppIntro } from '@/components/AppIntro';
import { ToastHost } from '@/components/ds';
import { Colors } from '@/constants/theme';
import { hydrateAll, useEngineStore, useSettingsStore } from '@/core/store';
import { autoTrader } from '@/core/engine/autoTrader';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    'Pretendard-Regular': require('@/assets/fonts/Pretendard-Regular.otf'),
    'Pretendard-Medium': require('@/assets/fonts/Pretendard-Medium.otf'),
    'Pretendard-SemiBold': require('@/assets/fonts/Pretendard-SemiBold.otf'),
    'Pretendard-Bold': require('@/assets/fonts/Pretendard-Bold.otf'),
  });

  // 모든 영속 스토어 복원(설정→브로커 구성 포함).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let cancelled = false;
    hydrateAll()
      .catch(() => {
        // hydrate 실패해도 앱은 기본값으로 진입(스토어 내부에서 폴백 처리됨).
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 폰트 + hydrate 완료 시 스플래시 해제.
  const ready = fontsLoaded && hydrated;
  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync();
    }
  }, [ready]);

  // 브랜드 인트로 종료 여부(페이드아웃 완료 후 true).
  const [introDone, setIntroDone] = useState(false);

  // 부팅 게이트 + AppState 복귀 시 엔진 점검.
  useOnboardingGate(ready);
  useEngineRecovery(ready);

  // 부팅 전에는 네이티브 스플래시(정적 S 마크)를 유지한다.
  if (!ready) {
    return null;
  }

  return (
    <>
      <StatusBar style={introDone ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.bg.base },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen
          name="stock/[code]"
          options={{ presentation: 'card', headerShown: false }}
        />
        <Stack.Screen name="strategy/edit" options={{ presentation: 'modal' }} />
      </Stack>
      {/* 공통 토스트 호스트 — 화면 위에 떠서 알림 표시(인트로 아래에 위치). */}
      <ToastHost />
      {/* 네이티브 스플래시에서 이어지는 브랜드 인트로. 페이드아웃 후 언마운트. */}
      {!introDone && <AppIntro ready={ready} onFinish={() => setIntroDone(true)} />}
    </>
  );
}

/**
 * 온보딩 게이트.
 * - hasOnboarded === false 인데 온보딩 화면 밖이면 /onboarding 으로 이동.
 * - hasOnboarded === true 인데 온보딩 화면이면 탭으로 이동.
 * 라우터 마운트 이후(ready)에만 동작하며, 같은 목적지로의 재진입을 막아 루프를 방지한다.
 */
function useOnboardingGate(ready: boolean): void {
  const router = useRouter();
  const segments = useSegments();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const hasOnboarded = useSettingsStore((s) => s.hasOnboarded);

  useEffect(() => {
    if (!ready || !hydrated) return;

    // 최상위 세그먼트로 현재 위치 판별.
    const top = segments[0];
    const inOnboarding = top === 'onboarding';

    if (!hasOnboarded && !inOnboarding) {
      router.replace('/onboarding');
    } else if (hasOnboarded && inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [ready, hydrated, hasOnboarded, segments, router]);
}

/**
 * 포그라운드 복귀 시 엔진 무결성 점검.
 * AutoTrader는 setInterval 기반이라 OS가 백그라운드에서 타이머를 정지/해제할 수 있다.
 * 스토어 상태가 running 인데 실제 인터벌이 죽어 있으면(=마지막 tick이 오래됨) 재시작한다.
 */
function useEngineRecovery(ready: boolean): void {
  const lastActiveTickRef = useRef<number>(0);

  useEffect(() => {
    if (!ready) return;

    const onChange = (next: AppStateStatus) => {
      if (next !== 'active') return;

      const status = useEngineStore.getState().status;
      // 사용자가 자동매매를 켠 상태(running)인데 타이머가 죽었으면 재시작.
      if (!status.running) return;
      if (autoTrader.isAlive()) return;

      // 직전 활성화 직후 중복 재시작 방지(쿨다운).
      const now = Date.now();
      if (now - lastActiveTickRef.current < 1000) return;
      lastActiveTickRef.current = now;

      // start()는 timer가 살아 있으면 no-op이므로 안전하게 재시작 가능.
      void useEngineStore.getState().start();
    };

    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, [ready]);
}
