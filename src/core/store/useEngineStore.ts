/**
 * 자동매매 엔진 스토어 — AutoTrader 싱글턴의 상태를 zustand로 노출.
 * start()는 알림 권한을 요청(실패 무시)한 뒤 safety.tickIntervalSec로 엔진을 시작한다.
 */
import { create } from 'zustand';

import { EngineStoreState } from '@/core/types';
import { autoTrader } from '@/core/engine/autoTrader';
import { useSettingsStore } from '@/core/store/useSettingsStore';

import * as Notifications from 'expo-notifications';

async function requestNotificationPermission(): Promise<void> {
  try {
    const settings = await Notifications.getPermissionsAsync();
    if (!settings.granted) {
      await Notifications.requestPermissionsAsync();
    }
  } catch {
    // 권한 요청 실패는 무시(웹/시뮬레이터 등).
  }
}

export const useEngineStore = create<EngineStoreState>((set) => {
  // AutoTrader 상태 변화를 스토어에 반영.
  autoTrader.subscribe((status) => {
    set({ status });
  });

  return {
    status: autoTrader.getStatus(),

    async start() {
      await requestNotificationPermission();
      const { safety } = useSettingsStore.getState();
      autoTrader.start(safety.tickIntervalSec);
      set({ status: autoTrader.getStatus() });
    },

    stop() {
      autoTrader.stop();
      set({ status: autoTrader.getStatus() });
    },

    async tickNow() {
      await autoTrader.tick();
      set({ status: autoTrader.getStatus() });
    },
  };
});
