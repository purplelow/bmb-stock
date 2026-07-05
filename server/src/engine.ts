/**
 * 자동매매 엔진(메인 루프) — 앱 autoTrader의 안전장치/예산 추적 원칙을 서버로 이식.
 *
 * 개장 게이팅: KST 평일 09:00~15:20만 tick. 그 외에는 다음 개장 시각을 계산해
 * 로그 후 대기. holidays.json 휴장일은 스킵.
 *
 * tick 흐름:
 *   1) 킬스위치 파일(data/KILL) 존재 → 전량 스킵 + 1회 알림
 *   2) 일일 손실 한도 초과 → 당일 정지 + 알림
 *   3) 활성 전략 순회(evaluateStrategy 재사용) — 매 전략 사이 안전장치 재검사
 *   4) 안전장치(maxOrderAmount, budget 실투입 추적, 현금/보유수량) 통과 시 주문
 *   5) trades.jsonl 기록 + 알림
 * 자정 롤오버. 에러는 로그+알림 후 루프 유지.
 */
import { existsSync } from 'node:fs';

import type {
  Balance,
  Holding,
  OrderRequest,
  StrategyConfig,
  Trade,
} from '@/core/types';
import { evaluateStrategy, type StrategyContext } from '@/core/engine/strategies';

import type { AppConfig } from './config.js';
import { KisBroker } from './kis.js';
import {
  KILL_PATH,
  loadState,
  saveState,
  appendTrade,
  type PersistedState,
} from './store.js';
import { notify, log } from './notify.js';

const CANDLE_COUNT = 120; // 지표 계산용 일봉 수

// KST 개장 시각(분 단위). 09:00 ~ 15:20.
const MARKET_OPEN_MIN = 9 * 60; // 540
const MARKET_CLOSE_MIN = 15 * 60 + 20; // 920

function fmtWon(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
}

/** 현재 시각을 KST 벽시계 컴포넌트로 분해. */
function kstNow(at: number = Date.now()): {
  day: string; // YYYY-MM-DD
  minutes: number; // 자정 이후 분
  dow: number; // 0=일 ... 6=토
} {
  const kst = new Date(at + 9 * 60 * 60 * 1000);
  const day = kst.toISOString().slice(0, 10);
  const minutes = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const dow = kst.getUTCDay();
  return { day, minutes, dow };
}

export class Engine {
  private readonly cfg: AppConfig;
  private readonly broker: KisBroker;
  private state: PersistedState;

  private stopped = false;
  private ticking = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** 킬스위치/손실한도 정지 알림을 tick마다 반복하지 않기 위한 1회 플래그. */
  private killNotified = false;
  private lossNotified = false;
  /** "장 마감/대기 중" 로그를 매 tick 반복하지 않기 위한 상태. */
  private lastClosedLog = '';

  constructor(cfg: AppConfig, broker: KisBroker) {
    this.cfg = cfg;
    this.broker = broker;
    this.state = loadState(kstNow().day);
  }

  /** 현재 통계 스냅샷(기동 알림/셧다운 로그용). */
  get todayRealizedPnl(): number {
    return this.state.todayRealizedPnl;
  }
  get todayOrderCount(): number {
    return this.state.todayOrderCount;
  }

  /** 루프 시작 — 개장 여부에 따라 tick 또는 다음 개장까지 대기. */
  start(): void {
    this.stopped = false;
    void this.loop();
  }

  /** 정지 요청. 진행 중 tick은 자연 종료 후 멈춘다. */
  stop(): void {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /** 진행 중 tick이 끝날 때까지 대기(graceful shutdown용). */
  async waitIdle(): Promise<void> {
    while (this.ticking) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  private schedule(ms: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => void this.loop(), ms);
  }

  /** 자정 경과 시 당일 누적 리셋 + 정지 플래그 해제. */
  private rolloverIfNewDay(today: string): void {
    if (today !== this.state.day) {
      log(`날짜 롤오버: ${this.state.day} → ${today} (당일 통계 초기화)`);
      this.state = {
        ...this.state,
        day: today,
        todayRealizedPnl: 0,
        todayOrderCount: 0,
      };
      this.killNotified = false;
      this.lossNotified = false;
      saveState(this.state);
    }
  }

  /** 개장 여부 판정. 휴장일/주말/장외 시간이면 false. */
  private isMarketOpen(now: ReturnType<typeof kstNow>): boolean {
    if (now.dow === 0 || now.dow === 6) return false; // 주말
    if (this.cfg.holidays.has(now.day)) return false; // 휴장일
    return now.minutes >= MARKET_OPEN_MIN && now.minutes < MARKET_CLOSE_MIN;
  }

  /** 다음 개장까지 대기할 ms 계산(대략치 — 장중 진입 오차 허용). */
  private msUntilNextOpen(now: ReturnType<typeof kstNow>): number {
    // 오늘 개장 전이고 오늘이 거래일이면 오늘 09:00까지.
    const isTradingDay =
      now.dow !== 0 && now.dow !== 6 && !this.cfg.holidays.has(now.day);
    if (isTradingDay && now.minutes < MARKET_OPEN_MIN) {
      return (MARKET_OPEN_MIN - now.minutes) * 60_000;
    }
    // 그 외: 다음 자정까지 자고 다시 판정(휴장/주말은 하루 단위로 재평가).
    const untilMidnight = (24 * 60 - now.minutes) * 60_000;
    return Math.max(60_000, untilMidnight);
  }

  /** 메인 루프 1스텝. */
  private async loop(): Promise<void> {
    if (this.stopped) return;
    const now = kstNow();
    this.rolloverIfNewDay(now.day);

    if (!this.isMarketOpen(now)) {
      const wait = this.msUntilNextOpen(now);
      const mins = Math.round(wait / 60_000);
      const reason =
        now.dow === 0 || now.dow === 6
          ? '주말'
          : this.cfg.holidays.has(now.day)
            ? '휴장일'
            : '장외 시간';
      const msg = `${reason} — 다음 개장까지 대기(약 ${mins}분 후 재평가)`;
      if (msg !== this.lastClosedLog) {
        log(msg);
        this.lastClosedLog = msg;
      }
      this.schedule(wait);
      return;
    }
    this.lastClosedLog = '';

    await this.tick(now);
    this.schedule(this.cfg.tickIntervalSec * 1000);
  }

  /** 개장 중 1회 tick. */
  private async tick(now: ReturnType<typeof kstNow>): Promise<void> {
    if (this.ticking) return;
    this.ticking = true;
    try {
      // 1) 킬스위치 파일
      if (existsSync(KILL_PATH)) {
        if (!this.killNotified) {
          await notify('킬스위치 활성', 'data/KILL 파일 감지 — 모든 자동 주문을 중단합니다.', 'warn');
          this.killNotified = true;
        }
        return;
      }
      this.killNotified = false;

      // 2) 일일 손실 한도
      if (this.isDailyLossExceeded()) {
        if (!this.lossNotified) {
          await notify(
            '일일 손실 한도 초과',
            `당일 실현손익 ${fmtWon(this.state.todayRealizedPnl)} — 당일 자동매매를 정지합니다.`,
            'warn',
          );
          this.lossNotified = true;
        }
        return;
      }

      // 3) 활성 전략 순회
      const strategies = this.cfg.strategies.filter((s) => s.enabled);
      for (const strategy of strategies) {
        if (this.stopped) break;
        // 매 전략 사이 안전장치 재검사(앱 autoTrader 원칙).
        if (existsSync(KILL_PATH)) {
          if (!this.killNotified) {
            await notify('킬스위치 활성', 'data/KILL 파일 감지 — 남은 전략 집행을 중단합니다.', 'warn');
            this.killNotified = true;
          }
          break;
        }
        if (this.isDailyLossExceeded()) {
          if (!this.lossNotified) {
            await notify(
              '일일 손실 한도 초과',
              `당일 실현손익 ${fmtWon(this.state.todayRealizedPnl)} — 남은 전략 집행을 중단합니다.`,
              'warn',
            );
            this.lossNotified = true;
          }
          break;
        }
        try {
          await this.runStrategy(strategy, now);
        } catch (err) {
          // 개별 전략 실패는 기록만 하고 다음 전략으로.
          log(`[${strategy.name}] 전략 실행 실패: ${errMsg(err)}`, 'error');
        }
      }
    } catch (err) {
      // tick 전역 에러: 로그+알림 후 루프 유지.
      await notify('tick 오류', errMsg(err), 'error');
    } finally {
      saveState(this.state);
      this.ticking = false;
    }
  }

  private isDailyLossExceeded(): boolean {
    return this.state.todayRealizedPnl <= -Math.abs(this.cfg.dailyLossLimit);
  }

  /** 단일 전략 평가 + 안전장치 + 주문. autoTrader.runStrategy 이식. */
  private async runStrategy(
    strategy: StrategyConfig,
    now: ReturnType<typeof kstNow>,
  ): Promise<void> {
    const code = strategy.stockCode;
    const [quote, candles, balance] = await Promise.all([
      this.broker.getQuote(code),
      this.broker.getDailyCandles(code, CANDLE_COUNT),
      this.broker.getBalance(),
    ]);

    const holding = balance.holdings.find((h) => h.code === code);

    // trailing peak: 보유 중일 때만 추적. 첫 보유 tick은 현재가로 시드.
    if (holding) {
      const prevPeak = this.state.peaks[strategy.id] ?? quote.price;
      this.state.peaks[strategy.id] = Math.max(prevPeak, quote.price);
    } else {
      delete this.state.peaks[strategy.id];
      delete this.state.investedCash[strategy.id];
    }

    const ctx: StrategyContext = {
      quote,
      candles,
      holding,
      cash: balance.cash,
      peak: this.state.peaks[strategy.id],
    };

    const signal = evaluateStrategy(strategy, ctx);
    if (signal.action === 'hold') {
      return;
    }

    const maxOrderAmount = this.cfg.maxOrderAmount;

    // ── 매도 ──
    if (signal.action === 'sell') {
      if (!holding || holding.qty <= 0) return;
      // maxOrderAmount는 매도에도 적용하되, 위험 축소 주문이므로 최소 1주는 허용.
      const maxQtyByAmount =
        quote.price > 0
          ? Math.max(1, Math.floor(maxOrderAmount / quote.price))
          : holding.qty;
      const qty = Math.min(strategy.orderQty, holding.qty, maxQtyByAmount);
      if (qty <= 0) return;

      const req: OrderRequest = {
        code,
        name: strategy.stockName || holding.name,
        side: 'sell',
        qty,
        orderType: 'market',
      };
      // 실현손익은 KisBroker가 계산하지 않으므로 매도 전 평균단가로 서버가 산정.
      const trade = await this.executeOrder(req, strategy, signal.reason, holding);
      if (trade) {
        if (holding.qty - qty <= 0) {
          delete this.state.peaks[strategy.id];
          delete this.state.investedCash[strategy.id];
        } else {
          // 부분 매도: 실투입 추적액을 잔여 수량 비율로 차감.
          const tracked = Math.max(
            this.state.investedCash[strategy.id] ?? 0,
            holding.avgPrice * holding.qty,
          );
          this.state.investedCash[strategy.id] = Math.round(
            (tracked * (holding.qty - qty)) / holding.qty,
          );
        }
      }
      return;
    }

    // ── 매수 ──
    const costBasis = holding ? holding.avgPrice * holding.qty : 0;
    const investedAmount = Math.max(this.state.investedCash[strategy.id] ?? 0, costBasis);
    const budgetLeft = Math.max(0, strategy.budget - investedAmount);
    const affordableBudget = Math.min(budgetLeft, maxOrderAmount, balance.cash);
    if (affordableBudget <= 0 || quote.price <= 0) return;

    const maxQtyByBudget = Math.floor(affordableBudget / quote.price);
    const qty = Math.min(strategy.orderQty, maxQtyByBudget);
    if (qty <= 0) return;

    const req: OrderRequest = {
      code,
      name: strategy.stockName,
      side: 'buy',
      qty,
      orderType: 'market',
    };
    const trade = await this.executeOrder(req, strategy, signal.reason, undefined);
    if (trade) {
      // 실투입 현금(수수료 포함) 누적 — 체결 전후 현금 차이로 산정. 실패 시 체결금액 근사.
      let spent = trade.amount;
      try {
        const after = await this.broker.getBalance();
        if (after.cash < balance.cash) spent = balance.cash - after.cash;
      } catch {
        // 근사값 유지.
      }
      this.state.investedCash[strategy.id] = investedAmount + Math.round(spent);
    }
  }

  /**
   * 주문 실행 + 기록/알림/통계 갱신. 실패 시 null.
   * sellHolding이 주어지면(매도) 평균단가로 실현손익을 서버가 산정한다.
   */
  private async executeOrder(
    req: OrderRequest,
    strategy: StrategyConfig,
    reason: string,
    sellHolding: Holding | undefined,
  ): Promise<Trade | null> {
    const raw = await this.broker.placeOrder(req);

    // 매도 실현손익 산정(KisBroker는 미제공). 수수료/세금은 추정 반영하지 않고
    // (체결가·비용 미확정) 단순 (체결추정가 - 평균단가) × 수량으로 근사한다.
    let realizedPnl: number | undefined;
    if (req.side === 'sell' && sellHolding && sellHolding.avgPrice > 0 && raw.price > 0) {
      realizedPnl = Math.round((raw.price - sellHolding.avgPrice) * req.qty);
    }

    const trade: Trade = {
      ...raw,
      source: 'auto',
      strategyId: strategy.id,
      realizedPnl,
      note: raw.note ? `${reason} · ${raw.note}` : reason,
    };

    appendTrade(trade);

    // 통계 갱신.
    this.state.todayOrderCount += 1;
    if (typeof realizedPnl === 'number') {
      this.state.todayRealizedPnl += realizedPnl;
      // 전략 누적 실현손익은 메모리 cfg에만 반영(config 파일은 사용자 관리).
      strategy.realizedPnl += realizedPnl;
    }
    saveState(this.state);

    const sideLabel = trade.side === 'buy' ? '매수' : '매도';
    const pnlText =
      typeof realizedPnl === 'number' ? ` (실현손익 ${fmtWon(realizedPnl)})` : '';
    await notify(
      `자동 ${sideLabel} 체결 — ${trade.name}`,
      `${trade.qty}주 @ ${fmtWon(trade.price)}${pnlText} · ${reason}`,
    );

    return trade;
  }
}
