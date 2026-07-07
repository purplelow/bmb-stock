/**
 * 포트폴리오 스토어 — 잔고 + 시세 캐시 + 중앙 시세 폴링 스케줄러.
 *
 * 실서비스 방식:
 * - 시세는 화면마다 제각각 호출하지 않고, 한 곳(스케줄러)에서만 폴링한다.
 * - 폴링 대상은 "화면에 보이는 종목"(setWatched)뿐. 화면을 벗어나면 멈춘다(startPolling 해제).
 * - 종목을 순차 조회하며(클라이언트 쓰로틀 준수) 실패는 스킵한다.
 * - 연속 실패가 누적되면 자동 정지 + 백오프 — 어떤 이유든 호출 폭주를 원천 차단.
 * - 잔고는 진입/수동 시 1회만(refresh), 최소 간격 가드.
 */
import { create } from "zustand";

import { PortfolioState, Quote } from "@/core/types";
import { getBroker } from "@/core/broker";

/** 폴링 기본 주기(ms) */
const POLL_BASE_MS = 10000;
/** 연속 실패 시 백오프 상한(ms) */
const POLL_MAX_MS = 30_000;
/** 이 횟수 이상 연속 실패하면 폴링을 멈춘다(폭주 방지). */
const MAX_CONSEC_FAILURES = 3;
/** 시세 신선도(ms) — 이 시간 내 값은 재요청하지 않음. */
const QUOTE_FRESH_MS = 3000;
/** 잔고 재조회 최소 간격(ms) */
const BALANCE_MIN_MS = 8000;

export const usePortfolioStore = create<PortfolioState>((set, get) => {
  // ── 스케줄러 상태(싱글턴 스토어이므로 사실상 모듈 스코프) ──
  let watched: string[] = [];
  let running = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inflight = false;
  let refCount = 0;
  let consecFail = 0;
  let backoffMs = POLL_BASE_MS;
  let lastBalanceAt = 0;

  /** 보이는 종목을 순차 조회. 하나라도 실패하면 조기 탈출(대개 토큰/연결 문제). */
  async function pollOnce(): Promise<void> {
    if (inflight || watched.length === 0) return;
    inflight = true;
    const broker = getBroker();
    let anyFail = false;
    try {
      for (const code of watched) {
        if (!running) break;
        const cached = get().quotes[code];
        if (cached && Date.now() - cached.updatedAt < QUOTE_FRESH_MS) continue;
        try {
          const q = await broker.getQuote(code);
          set((s) => ({ quotes: { ...s.quotes, [code]: q } }));
        } catch {
          anyFail = true;
          break; // 이후 종목도 같은 이유로 실패할 것 → 폭주 방지 위해 즉시 중단
        }
      }
    } finally {
      inflight = false;
    }

    if (anyFail) {
      consecFail += 1;
      backoffMs = Math.min(POLL_MAX_MS, backoffMs * 2);
      if (consecFail >= MAX_CONSEC_FAILURES) {
        stopLoop();
        set({ lastError: "시세 갱신을 잠시 멈췄어요. 당겨서 새로고침하면 다시 시도합니다." });
      }
    } else {
      consecFail = 0;
      backoffMs = POLL_BASE_MS;
      if (get().lastError) set({ lastError: undefined });
    }
  }

  function tick(): void {
    if (!running) return;
    void pollOnce().finally(() => {
      if (running) timer = setTimeout(tick, backoffMs);
    });
  }

  function startLoop(): void {
    if (running) return;
    running = true;
    consecFail = 0;
    backoffMs = POLL_BASE_MS;
    tick();
  }

  function stopLoop(): void {
    running = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  return {
    balance: null,
    quotes: {},
    loading: false,
    lastError: undefined,

    async refresh() {
      const now = Date.now();
      // 최근에 갱신했으면 스킵(화면 재진입 연타·중복 호출 보호).
      if (get().balance !== null && now - lastBalanceAt < BALANCE_MIN_MS) return;
      lastBalanceAt = now;
      set({ loading: true });
      try {
        const balance = await getBroker().getBalance();
        set({ balance, loading: false, lastError: undefined });
      } catch (err) {
        // 실패해도 lastBalanceAt은 유지 — 즉시 재시도로 인한 폭주 방지.
        set({ loading: false, lastError: errMsg(err) });
      }
    },

    async refreshQuotes(codes) {
      const existing = get().quotes;
      const stale = codes.filter((c) => {
        const q = existing[c];
        return !q || Date.now() - q.updatedAt > QUOTE_FRESH_MS;
      });
      if (stale.length === 0) return;
      const broker = getBroker();
      const next = { ...existing };
      for (const code of stale) {
        try {
          next[code] = await broker.getQuote(code);
        } catch {
          break; // 실패 시 나머지 스킵(폭주 방지)
        }
      }
      set({ quotes: next });
    },

    setWatched(codes) {
      watched = codes;
    },

    startPolling() {
      refCount += 1;
      startLoop();
      return () => {
        refCount = Math.max(0, refCount - 1);
        if (refCount === 0) stopLoop();
      };
    },
  };
});

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : "알 수 없는 오류가 발생했습니다.";
}
