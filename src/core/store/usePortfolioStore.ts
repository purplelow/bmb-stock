/**
 * 포트폴리오 스토어 — 잔고/보유종목 + 임의 종목 시세 캐시.
 * 활성 브로커(getBroker)에서 데이터를 가져온다(영속 없음, 휘발).
 */
import { create } from 'zustand';

import { PortfolioState, Quote } from '@/core/types';
import { getBroker } from '@/core/broker';

export const usePortfolioStore = create<PortfolioState>((set, get) => ({
  balance: null,
  quotes: {},
  loading: false,
  lastError: undefined,

  async refresh() {
    set({ loading: true, lastError: undefined });
    try {
      const broker = getBroker();
      const balance = await broker.getBalance();
      // 보유종목 시세 갱신
      const quotes: Record<string, Quote> = { ...get().quotes };
      await Promise.all(
        balance.holdings.map(async (h) => {
          try {
            quotes[h.code] = await broker.getQuote(h.code);
          } catch {
            // 개별 시세 실패는 무시
          }
        }),
      );
      set({ balance, quotes, loading: false });
    } catch (err) {
      set({ loading: false, lastError: errMsg(err) });
    }
  },

  async refreshQuotes(codes: string[]) {
    if (codes.length === 0) return;
    try {
      const broker = getBroker();
      const quotes: Record<string, Quote> = { ...get().quotes };
      await Promise.all(
        codes.map(async (code) => {
          try {
            quotes[code] = await broker.getQuote(code);
          } catch {
            // 개별 실패 무시
          }
        }),
      );
      set({ quotes });
    } catch (err) {
      set({ lastError: errMsg(err) });
    }
  },
}));

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
}
