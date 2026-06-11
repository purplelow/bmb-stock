/**
 * 전략 평가 — evaluateStrategy(strategy, ctx) → StrategySignal.
 * 순수 함수에 가깝다(브로커/스토어 의존 없음). 안전장치/주문은 autoTrader가 담당.
 * ctx.candles는 과거→현재 순으로 정렬되어 있다고 가정한다.
 */
import {
  Candle,
  Holding,
  Quote,
  StrategyConfig,
  StrategyParamsMap,
  StrategySignal,
} from '@/core/types';
import { rsi, sma } from '@/core/engine/indicators';

export interface StrategyContext {
  quote: Quote;
  /** 과거→현재 순 일봉 */
  candles: Candle[];
  /** 해당 종목 보유 정보(없으면 미보유) */
  holding?: Holding;
  /** 주문 가능 현금 */
  cash: number;
  /** trailing_stop용 고점(메모리 추적값) */
  peak?: number;
}

function hold(reason: string): StrategySignal {
  return { action: 'hold', reason };
}

function fmt(n: number): string {
  return n.toLocaleString('ko-KR');
}

/** 보유 여부(수량 > 0). */
function isHolding(holding?: Holding): boolean {
  return !!holding && holding.qty > 0;
}

// ───────────────────────── 골든/데드 크로스 ─────────────────────────

/** epoch ms → YYYYMMDD (로컬 기준, Candle.date와 동일 포맷). */
function ymdOf(epochMs: number): string {
  const d = new Date(epochMs);
  const mm = `${d.getMonth() + 1}`.padStart(2, '0');
  const dd = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}${mm}${dd}`;
}

/**
 * 크로스 판정용 '완성 봉' 종가 시계열.
 * 마지막 캔들이 당일(미완성 봉)이면 제외해, 브로커(sim/kis)가 당일 봉을
 * 포함하든 안 하든 동일하게 '어제까지의 확정 종가'만 남긴다.
 */
function completedCloses(candles: Candle[], todayYmd: string): number[] {
  const closes = candles.map((c) => c.close);
  if (candles.length > 0 && candles[candles.length - 1].date >= todayYmd) {
    closes.pop();
  }
  return closes;
}

function evalGoldenCross(
  params: StrategyParamsMap['golden_cross'],
  ctx: StrategyContext,
): StrategySignal {
  const { shortPeriod, longPeriod } = params;
  // 완성 봉(어제까지 확정 종가)만 SMA 포인트로 사용 — 당일 미완성 봉 제외
  const closed = completedCloses(ctx.candles, ymdOf(ctx.quote.updatedAt));
  if (closed.length < longPeriod) {
    return hold('일봉 데이터가 부족합니다 (이동평균 계산 불가)');
  }
  // 오늘 SMA: 확정 종가 + 실시간 현재가(라이브 신호), 어제 SMA: 확정 종가만
  const liveCloses = [...closed, ctx.quote.price];
  const todayShort = sma(liveCloses, shortPeriod);
  const todayLong = sma(liveCloses, longPeriod);
  const yShort = sma(closed, shortPeriod);
  const yLong = sma(closed, longPeriod);
  if (todayShort == null || todayLong == null || yShort == null || yLong == null) {
    return hold('이동평균 계산에 필요한 데이터가 부족합니다');
  }

  const goldenCross = yShort <= yLong && todayShort > todayLong;
  const deadCross = yShort >= yLong && todayShort < todayLong;

  if (goldenCross && !isHolding(ctx.holding)) {
    return {
      action: 'buy',
      reason: `골든크로스 — 단기 ${fmt(Math.round(todayShort))} > 장기 ${fmt(
        Math.round(todayLong),
      )} (${shortPeriod}/${longPeriod})`,
    };
  }
  if (deadCross && isHolding(ctx.holding)) {
    return {
      action: 'sell',
      reason: `데드크로스 — 단기 ${fmt(Math.round(todayShort))} < 장기 ${fmt(
        Math.round(todayLong),
      )} 전량 매도`,
    };
  }
  return hold('크로스 신호 없음');
}

// ───────────────────────── RSI ─────────────────────────

function evalRsi(
  params: StrategyParamsMap['rsi'],
  ctx: StrategyContext,
): StrategySignal {
  const { period, buyBelow, sellAbove } = params;
  const closes = ctx.candles.map((c) => c.close);
  const value = rsi(closes, period);
  if (value == null) {
    return hold('RSI 계산에 필요한 데이터가 부족합니다');
  }
  const r = Math.round(value * 10) / 10;

  if (value < buyBelow && !isHolding(ctx.holding)) {
    return { action: 'buy', reason: `RSI ${r} < ${buyBelow} — 과매도 매수` };
  }
  if (value > sellAbove && isHolding(ctx.holding)) {
    return { action: 'sell', reason: `RSI ${r} > ${sellAbove} — 과매수 매도` };
  }
  return hold(`RSI ${r} — 관망`);
}

// ───────────────────────── 목표가 밴드 ─────────────────────────

function evalTargetBand(
  params: StrategyParamsMap['target_band'],
  ctx: StrategyContext,
): StrategySignal {
  const { buyBelowPrice, targetPrice, stopLossPrice } = params;
  const price = ctx.quote.price;

  if (isHolding(ctx.holding)) {
    if (price >= targetPrice) {
      return { action: 'sell', reason: `현재가 ${fmt(price)}원 >= 목표가 ${fmt(targetPrice)}원 — 익절` };
    }
    if (price <= stopLossPrice) {
      return { action: 'sell', reason: `현재가 ${fmt(price)}원 <= 손절가 ${fmt(stopLossPrice)}원 — 손절` };
    }
    return hold(`현재가 ${fmt(price)}원 — 목표/손절 미도달`);
  }

  if (price <= buyBelowPrice) {
    return { action: 'buy', reason: `현재가 ${fmt(price)}원 <= 매수 하한 ${fmt(buyBelowPrice)}원 — 매수` };
  }
  return hold(`현재가 ${fmt(price)}원 — 매수 하한 미도달`);
}

// ───────────────────────── 트레일링 스탑 ─────────────────────────

function evalTrailingStop(
  params: StrategyParamsMap['trailing_stop'],
  ctx: StrategyContext,
): StrategySignal {
  const { trailPct, activateAbovePct } = params;
  if (!isHolding(ctx.holding) || !ctx.holding) {
    return hold('미보유 — 트레일링 스탑 비활성');
  }
  const price = ctx.quote.price;
  const avg = ctx.holding.avgPrice;
  if (avg <= 0) return hold('평균단가 정보 없음');

  const profitPct = ((price - avg) / avg) * 100;
  if (profitPct < activateAbovePct) {
    return hold(
      `수익률 ${(Math.round(profitPct * 10) / 10).toFixed(1)}% < 발동 ${activateAbovePct}% — 대기`,
    );
  }

  // 발동 이후: peak(고점) 대비 trailPct% 하락 시 매도. peak 미지정 시 현재가로 대체.
  const peak = ctx.peak != null && ctx.peak > 0 ? Math.max(ctx.peak, price) : price;
  const dropFromPeakPct = ((peak - price) / peak) * 100;
  if (dropFromPeakPct >= trailPct) {
    return {
      action: 'sell',
      reason: `고점 ${fmt(Math.round(peak))}원 대비 ${(
        Math.round(dropFromPeakPct * 10) / 10
      ).toFixed(1)}% 하락 (>= ${trailPct}%) — 트레일링 스탑 매도`,
    };
  }
  return hold(
    `고점 ${fmt(Math.round(peak))}원 대비 ${(Math.round(dropFromPeakPct * 10) / 10).toFixed(
      1,
    )}% 하락 — 유지`,
  );
}

// ───────────────────────── 디스패치 ─────────────────────────

/** 전략 종류에 따라 적절한 평가 함수로 분기한다. */
export function evaluateStrategy(
  strategy: StrategyConfig,
  ctx: StrategyContext,
): StrategySignal {
  switch (strategy.type) {
    case 'golden_cross':
      return evalGoldenCross(strategy.params as StrategyParamsMap['golden_cross'], ctx);
    case 'rsi':
      return evalRsi(strategy.params as StrategyParamsMap['rsi'], ctx);
    case 'target_band':
      return evalTargetBand(strategy.params as StrategyParamsMap['target_band'], ctx);
    case 'trailing_stop':
      return evalTrailingStop(strategy.params as StrategyParamsMap['trailing_stop'], ctx);
    default:
      return hold('알 수 없는 전략 유형');
  }
}
