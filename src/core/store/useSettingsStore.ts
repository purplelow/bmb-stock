/**
 * 앱 설정 스토어 — 거래 모드, 온보딩, 안전장치, KIS 등록 여부.
 * 영속 키 'settings'(키 원문은 SecureStore에만 저장).
 * setMode/saveKisCredentials는 configureBroker를 재호출해 활성 브로커를 갱신한다.
 */
import { create } from 'zustand';

import { KisCredentials, MarketMode, SafetySettings, SettingsState } from '@/core/types';
import { getJSON, setJSON } from '@/core/storage';
import {
  saveKisCredentials as secureSave,
  loadKisCredentials as secureLoad,
  deleteKisCredentials as secureDelete,
} from '@/core/storage';
import { configureBroker } from '@/core/broker';

const SETTINGS_KEY = 'settings';

const DEFAULT_SAFETY: SafetySettings = {
  killSwitch: false,
  dailyLossLimit: 500_000,
  maxOrderAmount: 1_000_000,
  tickIntervalSec: 60,
};

interface PersistedSettings {
  mode: MarketMode;
  hasOnboarded: boolean;
  safety: SafetySettings;
  kisConfigured: boolean;
}

function persist(state: SettingsState): void {
  const data: PersistedSettings = {
    mode: state.mode,
    hasOnboarded: state.hasOnboarded,
    safety: state.safety,
    kisConfigured: state.kisConfigured,
  };
  void setJSON(SETTINGS_KEY, data);
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  mode: 'sim',
  hasOnboarded: false,
  safety: { ...DEFAULT_SAFETY },
  kisConfigured: false,

  async hydrate() {
    const loaded = await getJSON<PersistedSettings | null>(SETTINGS_KEY, null);
    if (loaded) {
      set({
        mode: loaded.mode ?? 'sim',
        hasOnboarded: loaded.hasOnboarded ?? false,
        safety: { ...DEFAULT_SAFETY, ...loaded.safety },
        kisConfigured: loaded.kisConfigured ?? false,
        hydrated: true,
      });
    } else {
      set({ hydrated: true });
    }
    // 활성 브로커 구성(KIS 모드면 저장된 자격증명 로드).
    const { mode } = get();
    if (mode === 'sim') {
      configureBroker('sim');
    } else {
      const creds = await secureLoad();
      if (creds) {
        configureBroker(mode, creds);
      } else {
        // 자격증명 없으면 시뮬레이션으로 폴백.
        set({ mode: 'sim', kisConfigured: false });
        configureBroker('sim');
        persist(get());
      }
    }
  },

  async setMode(mode: MarketMode) {
    if (mode === 'sim') {
      configureBroker('sim');
      set({ mode });
      persist(get());
      return;
    }
    const creds = await secureLoad();
    if (!creds) {
      throw new Error('KIS 자격증명이 등록되지 않았습니다. 먼저 키를 저장하세요.');
    }
    configureBroker(mode, creds);
    set({ mode });
    persist(get());
  },

  completeOnboarding() {
    set({ hasOnboarded: true });
    persist(get());
  },

  updateSafety(patch: Partial<SafetySettings>) {
    set({ safety: { ...get().safety, ...patch } });
    persist(get());
  },

  async saveKisCredentials(creds: KisCredentials) {
    await secureSave(creds);
    set({ kisConfigured: true });
    // 현재 KIS 모드라면 새 자격증명으로 브로커 재구성.
    const { mode } = get();
    if (mode === 'vts' || mode === 'real') {
      configureBroker(mode, creds);
    }
    persist(get());
  },

  async clearKisCredentials() {
    await secureDelete();
    set({ kisConfigured: false });
    // KIS 모드였다면 시뮬레이션으로 전환.
    if (get().mode !== 'sim') {
      set({ mode: 'sim' });
      configureBroker('sim');
    }
    persist(get());
  },
}));
