/**
 * 체결 내역 스토어. 최신순 정렬, 최근 500건만 영속('trades').
 */
import { create } from 'zustand';

import { Trade, TradeState } from '@/core/types';
import { getJSON, setJSON, removeItem } from '@/core/storage';

const TRADES_KEY = 'trades';
const MAX_TRADES = 500;

export const useTradeStore = create<TradeState>((set, get) => ({
  hydrated: false,
  trades: [],

  async hydrate() {
    const trades = await getJSON<Trade[]>(TRADES_KEY, []);
    // 최신순 보장
    trades.sort((a, b) => b.executedAt - a.executedAt);
    set({ trades: trades.slice(0, MAX_TRADES), hydrated: true });
  },

  addTrade(trade: Trade) {
    const next = [trade, ...get().trades].slice(0, MAX_TRADES);
    set({ trades: next });
    void setJSON(TRADES_KEY, next);
  },

  async clearAll() {
    set({ trades: [] });
    await removeItem(TRADES_KEY);
  },
}));
