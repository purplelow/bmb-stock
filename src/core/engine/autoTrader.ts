/**
 * 자동매매 엔진 — 활성 전략을 주기적으로 평가하고 안전장치 통과 시 주문을 낸다.
 * 싱글턴. start(intervalSec)/stop()은 setInterval 기반(포그라운드).
 * 에러는 EngineStatus.lastError에 기록하고 루프를 유지한다.
 */
import {
  EngineStatus,
  OrderRequest,
  StrategyConfig,
  Trade,
} from '@/core/types';
import { getBroker } from '@/core/broker';
import { evaluateStrategy, StrategyContext } from '@/core/engine/strategies';
import { useStrategyStore } from '@/core/store/useStrategyStore';
import { useTradeStore } from '@/core/store/useTradeStore';
import { useSettingsStore } from '@/core/store/useSettingsStore';

// expo-notifications는 환경에 따라 실패할 수 있으므로 모든 호출을 try/catch로 감싼다.
import * as Notifications from 'expo-notifications';

const CANDLE_COUNT = 120; // 지표 계산용 일봉 수

/** EngineStatus 변경 구독 콜백 타입. */
type StatusListener = (status: EngineStatus) => void;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function fmtWon(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

async function notify(title: string, body: string): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // 알림 실패는 무시(권한/환경 문제).
  }
}

class AutoTrader {
  private status: EngineStatus = {
    running: false,
    todayRealizedPnl: 0,
    todayOrderCount: 0,
  };

  private timer: ReturnType<typeof setInterval> | null = null;
  private ticking = false;
  private currentDay = todayKey();

  /** trailing_stop용 전략별 고점 추적(메모리). */
  private peaks = new Map<string, number>();

  private listeners = new Set<StatusListener>();

  getStatus(): EngineStatus {
    return { ...this.status };
  }

  /** 포그라운드 인터벌이 살아있는지(타이머 존재 여부). AppState 복구 점검용. */
  isAlive(): boolean {
    return this.timer !== null;
  }

  subscribe(fn: StatusListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const snapshot = this.getStatus();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private patch(p: Partial<EngineStatus>): void {
    this.status = { ...this.status, ...p };
    this.emit();
  }

  /** 자정 경과 시 오늘 누적값 리셋. */
  private rolloverIfNewDay(): void {
    const key = todayKey();
    if (key !== this.currentDay) {
      this.currentDay = key;
      this.patch({ todayRealizedPnl: 0, todayOrderCount: 0 });
    }
  }

  start(intervalSec: number): void {
    if (this.timer) return;
    this.patch({ running: true });
    const ms = Math.max(5, intervalSec) * 1000;
    // 즉시 1회 실행 후 주기 반복.
    void this.tick();
    this.timer = setInterval(() => {
      void this.tick();
    }, ms);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.patch({ running: false });
  }

  /** 1회 전략 평가 + 주문 실행. */
  async tick(): Promise<void> {
    if (this.ticking) return; // 재진입 방지(이전 tick이 길어질 때)
    this.ticking = true;
    this.rolloverIfNewDay();
    this.patch({ lastTickAt: Date.now() });

    try {
      const { safety } = useSettingsStore.getState();
      if (safety.killSwitch) {
        this.patch({ lastError: '킬스위치 활성 — 자동매매 중단' });
        return;
      }
      if (this.status.todayRealizedPnl <= -Math.abs(safety.dailyLossLimit)) {
        this.patch({ lastError: '일일 손실 한도 초과 — 자동매매 중단' });
        return;
      }

      const strategies = useStrategyStore
        .getState()
        .strategies.filter((s) => s.enabled);

      const broker = getBroker();

      for (const strategy of strategies) {
        try {
          await this.runStrategy(strategy, broker, safety.maxOrderAmount);
        } catch (err) {
          // 개별 전략 실패는 기록만 하고 다음 전략으로.
          this.patch({ lastError: `[${strategy.name}] ${errMsg(err)}` });
        }
      }
    } catch (err) {
      this.patch({ lastError: errMsg(err) });
    } finally {
      this.ticking = false;
    }
  }

  private async runStrategy(
    strategy: StrategyConfig,
    broker: ReturnType<typeof getBroker>,
    maxOrderAmount: number,
  ): Promise<void> {
    const code = strategy.stockCode;
    const [quote, candles, balance] = await Promise.all([
      broker.getQuote(code),
      broker.getDailyCandles(code, CANDLE_COUNT),
      broker.getBalance(),
    ]);

    const holding = balance.holdings.find((h) => h.code === code);

    // trailing peak 시드: 보유 중이면 일봉 최근 고가로 초기화 후 현재가로 갱신.
    if (!this.peaks.has(strategy.id) && candles.length > 0) {
      const seedHigh = Math.max(...candles.map((c) => c.high));
      this.peaks.set(strategy.id, seedHigh);
    }
    if (holding) {
      const prevPeak = this.peaks.get(strategy.id) ?? quote.price;
      this.peaks.set(strategy.id, Math.max(prevPeak, quote.price));
    } else {
      // 미보유면 peak 리셋(다음 진입 대비).
      this.peaks.delete(strategy.id);
    }

    const ctx: StrategyContext = {
      quote,
      candles,
      holding,
      cash: balance.cash,
      peak: this.peaks.get(strategy.id),
    };

    const signal = evaluateStrategy(strategy, ctx);

    // 평가 시각 기록(주문 여부와 무관).
    useStrategyStore.getState().updateStrategy(strategy.id, { lastRunAt: Date.now() });

    if (signal.action === 'hold') {
      return;
    }

    // ── 매도 ──
    if (signal.action === 'sell') {
      if (!holding || holding.qty <= 0) return; // 보유 없음
      const qty = Math.min(strategy.orderQty, holding.qty);
      if (qty <= 0) return;
      const req: OrderRequest = {
        code,
        name: strategy.stockName,
        side: 'sell',
        qty,
        orderType: 'market',
      };
      const trade = await this.executeOrder(req, strategy, signal.reason);
      if (trade) {
        // 매도 후 보유 청산되면 peak 리셋.
        if (holding.qty - qty <= 0) this.peaks.delete(strategy.id);
      }
      return;
    }

    // ── 매수 ──
    // 전략 예산 잔여 = budget - 이미 투입 평가금액(평균단가 기준).
    const investedAmount = holding ? holding.avgPrice * holding.qty : 0;
    const budgetLeft = Math.max(0, strategy.budget - investedAmount);
    const affordableBudget = Math.min(budgetLeft, maxOrderAmount, balance.cash);
    if (affordableBudget <= 0 || quote.price <= 0) return;

    const maxQtyByBudget = Math.floor(affordableBudget / quote.price);
    const qty = Math.min(strategy.orderQty, maxQtyByBudget);
    if (qty <= 0) return; // 예산/현금 부족으로 스킵

    const req: OrderRequest = {
      code,
      name: strategy.stockName,
      side: 'buy',
      qty,
      orderType: 'market',
    };
    await this.executeOrder(req, strategy, signal.reason);
  }

  /** 주문 실행 + 기록/알림/통계 갱신. 실패 시 null. */
  private async executeOrder(
    req: OrderRequest,
    strategy: StrategyConfig,
    reason: string,
  ): Promise<Trade | null> {
    const broker = getBroker();
    const raw = await broker.placeOrder(req);

    // 자동매매 메타 보강.
    const trade: Trade = {
      ...raw,
      source: 'auto',
      strategyId: strategy.id,
      note: raw.note ? `${reason} · ${raw.note}` : reason,
    };

    useTradeStore.getState().addTrade(trade);

    // 통계 갱신
    this.patch({ todayOrderCount: this.status.todayOrderCount + 1 });
    if (trade.side === 'sell' && typeof trade.realizedPnl === 'number') {
      this.patch({
        todayRealizedPnl: this.status.todayRealizedPnl + trade.realizedPnl,
      });
      useStrategyStore.getState().updateStrategy(strategy.id, {
        realizedPnl: strategy.realizedPnl + trade.realizedPnl,
      });
    }

    // 로컬 알림(실패 무시).
    const sideLabel = trade.side === 'buy' ? '매수' : '매도';
    const pnlText =
      trade.side === 'sell' && typeof trade.realizedPnl === 'number'
        ? ` (실현손익 ${fmtWon(trade.realizedPnl)})`
        : '';
    void notify(
      `자동 ${sideLabel} 체결 — ${trade.name}`,
      `${trade.qty}주 @ ${fmtWon(trade.price)}${pnlText}\n${reason}`,
    );

    return trade;
  }
}

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.';
}

/** 싱글턴 인스턴스. */
export const autoTrader = new AutoTrader();
