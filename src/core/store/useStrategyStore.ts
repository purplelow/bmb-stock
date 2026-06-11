/**
 * 자동매매 전략 스토어. 영속 키 'strategies'.
 */
import { create } from 'zustand';

import { StrategyConfig, StrategyState } from '@/core/types';
import { getJSON, setJSON } from '@/core/storage';

const STRATEGIES_KEY = 'strategies';

function genId(): string {
  return `st-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

function persist(strategies: StrategyConfig[]): void {
  void setJSON(STRATEGIES_KEY, strategies);
}

export const useStrategyStore = create<StrategyState>((set, get) => ({
  hydrated: false,
  strategies: [],

  async hydrate() {
    const strategies = await getJSON<StrategyConfig[]>(STRATEGIES_KEY, []);
    set({ strategies, hydrated: true });
  },

  addStrategy(input) {
    const strategy: StrategyConfig = {
      ...input,
      id: genId(),
      createdAt: Date.now(),
      realizedPnl: 0,
    };
    const next = [...get().strategies, strategy];
    set({ strategies: next });
    persist(next);
    return strategy;
  },

  updateStrategy(id, patch) {
    const next = get().strategies.map((s) => (s.id === id ? { ...s, ...patch } : s));
    set({ strategies: next });
    persist(next);
  },

  removeStrategy(id) {
    const next = get().strategies.filter((s) => s.id !== id);
    set({ strategies: next });
    persist(next);
  },

  toggleStrategy(id) {
    const next = get().strategies.map((s) =>
      s.id === id ? { ...s, enabled: !s.enabled } : s,
    );
    set({ strategies: next });
    persist(next);
  },
}));
