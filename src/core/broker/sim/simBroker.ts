/**
 * 시뮬레이션 브로커 — 결정적 가격 엔진 + 가상 잔고.
 *
 * 가격: 종목코드+날짜를 시드로 한 PRNG(mulberry32)로 일봉 180개를 결정적으로 생성한다.
 *       같은 종목·같은 날이면 항상 같은 캔들이 나온다(재시작 무관). 장중 현재가는
 *       오늘 종가에 분 단위 시드 노이즈를 더해 같은 시각이면 동일한 값을 보장한다.
 * 잔고: 최초 현금 1억원, AsyncStorage('sim.balance') 영속. 평균단가로 보유 관리.
 * 체결: v1은 즉시체결만. 지정가는 즉시 체결 가능 범위일 때만 현재가로 체결.
 */
import {
  Balance,
  Broker,
  Candle,
  Holding,
  MarketMode,
  OrderRequest,
  Quote,
  Trade,
} from '@/core/types';
import { getJSON, setJSON } from '@/core/storage';
import { SEED_PRICES, DEFAULT_SEED_PRICE } from '@/data/seedPrices';

const BALANCE_KEY = 'sim.balance';
const INITIAL_CASH = 100_000_000; // 1억원
const CANDLE_COUNT = 180; // 생성 일봉 개수

// 비용 근사치(원 단위 반올림). 실제 증권사 수수료/세금과 다를 수 있음.
const FEE_RATE = 0.00015; // 매매 수수료 0.015%
const TAX_RATE = 0.0018; // 매도 시 거래세 0.18%

const DAILY_VOL = 0.03; // 일일 변동 ±3% 랜덤워크
const INTRADAY_VOL = 0.007; // 장중 노이즈 ±0.7%

interface PersistedHolding {
  code: string;
  name: string;
  qty: number;
  avgPrice: number;
  /** 누적 매수 수수료(실현손익 계산용). 구버전 영속 데이터에는 없을 수 있다. */
  buyFee?: number;
}

interface SimState {
  cash: number;
  holdings: PersistedHolding[];
}

// ───────────────────────── 결정적 PRNG ─────────────────────────

/** mulberry32 — 32bit 시드 → 0~1 난수 생성기. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 문자열 → 32bit 정수 해시 (시드 안정화). */
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** YYYYMMDD 문자열. epoch ms 기준(로컬). */
function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}${m}${day}`;
}

/** N일 전 날짜 객체. */
function daysAgo(base: Date, n: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setDate(d.getDate() - n);
  return d;
}

function round(n: number): number {
  return Math.round(n);
}

/**
 * 종목코드 기준 일봉 180개를 결정적으로 생성(과거→현재).
 * 시작가 = SEED_PRICES[code] ?? DEFAULT_SEED_PRICE.
 * 각 날짜는 (코드+날짜) 시드 난수로 ±3% 랜덤워크하며 OHLC 정합성을 유지한다.
 */
function generateCandles(code: string, today: Date, count: number): Candle[] {
  const seedPrice = SEED_PRICES[code] ?? DEFAULT_SEED_PRICE;
  const candles: Candle[] = [];
  let prevClose = seedPrice;

  for (let i = count - 1; i >= 0; i--) {
    const date = daysAgo(today, i);
    const dateStr = ymd(date);
    const rng = mulberry32(hashString(`${code}|${dateStr}`));

    // 일일 변동률 ±DAILY_VOL 내 랜덤워크
    const driftPct = (rng() * 2 - 1) * DAILY_VOL;
    const close = Math.max(100, prevClose * (1 + driftPct));

    // 시가는 전일 종가 근방, 고/저는 시·종가를 감싸도록 보정
    const openPct = (rng() * 2 - 1) * (DAILY_VOL / 2);
    const open = Math.max(100, prevClose * (1 + openPct));

    const hiBase = Math.max(open, close);
    const loBase = Math.min(open, close);
    const high = hiBase * (1 + rng() * (DAILY_VOL / 2));
    const low = loBase * (1 - rng() * (DAILY_VOL / 2));

    const volume = round(100_000 + rng() * 900_000);

    candles.push({
      date: dateStr,
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume,
    });
    prevClose = close;
  }

  // 오늘 종가가 기준가(SEED_PRICES) 근처가 되도록 시계열 전체를 재스케일한다.
  // 랜덤워크를 그대로 두면 180일 누적 드리프트로 현재가가 기준가에서 ±40%까지
  // 벗어나 '엉뚱한 주가'로 보인다 — 차트 모양은 유지하고 끝점만 기준가에 고정.
  const lastClose = candles[candles.length - 1]?.close ?? 0;
  if (lastClose > 0) {
    const scale = seedPrice / lastClose;
    for (const c of candles) {
      c.open = Math.max(100, round(c.open * scale));
      c.high = Math.max(100, round(c.high * scale));
      c.low = Math.max(100, round(c.low * scale));
      c.close = Math.max(100, round(c.close * scale));
    }
  }
  return candles;
}

/** 오늘 종가 + 분 단위 시드 노이즈로 장중 현재가 산출(같은 분이면 동일값). */
function intradayPrice(code: string, today: Date, todayClose: number): number {
  const now = new Date();
  const minuteBucket = `${ymd(now)}${now.getHours()}${now.getMinutes()}`;
  const rng = mulberry32(hashString(`${code}|intraday|${minuteBucket}`));
  const noisePct = (rng() * 2 - 1) * INTRADAY_VOL;
  return Math.max(100, round(todayClose * (1 + noisePct)));
}

// ───────────────────────── 잔고 영속 ─────────────────────────

let stateCache: SimState | null = null;

async function loadState(): Promise<SimState> {
  if (stateCache) return stateCache;
  const loaded = await getJSON<SimState | null>(BALANCE_KEY, null);
  stateCache = loaded ?? { cash: INITIAL_CASH, holdings: [] };
  return stateCache;
}

async function saveState(state: SimState): Promise<void> {
  stateCache = state;
  await setJSON(BALANCE_KEY, state);
}

// ───────────────────────── 시세/캔들 빌더 ─────────────────────────

function buildQuote(code: string): Quote {
  const today = new Date();
  const candles = generateCandles(code, today, CANDLE_COUNT);
  const todayCandle = candles[candles.length - 1];
  const prevCandle = candles[candles.length - 2] ?? todayCandle;
  const prevClose = prevCandle.close;
  const price = intradayPrice(code, today, todayCandle.close);
  const change = price - prevClose;
  const changeRate = prevClose > 0 ? (change / prevClose) * 100 : 0;

  return {
    code,
    price,
    change,
    changeRate: Math.round(changeRate * 100) / 100,
    open: todayCandle.open,
    high: Math.max(todayCandle.high, price),
    low: Math.min(todayCandle.low, price),
    prevClose,
    volume: todayCandle.volume,
    updatedAt: Date.now(),
  };
}

// ───────────────────────── Broker 구현 ─────────────────────────

export class SimBroker implements Broker {
  readonly mode: MarketMode = 'sim';

  async getQuote(code: string): Promise<Quote> {
    return buildQuote(code);
  }

  async getDailyCandles(code: string, count: number): Promise<Candle[]> {
    const candles = generateCandles(code, new Date(), Math.min(count, CANDLE_COUNT));
    return candles;
  }

  async getBalance(): Promise<Balance> {
    const state = await loadState();
    const holdings: Holding[] = state.holdings.map((h) => {
      const quote = buildQuote(h.code);
      return {
        code: h.code,
        name: h.name,
        qty: h.qty,
        avgPrice: h.avgPrice,
        currentPrice: quote.price,
      };
    });
    return { cash: state.cash, holdings };
  }

  async placeOrder(req: OrderRequest): Promise<Trade> {
    // NaN/Infinity/소수 수량 차단 — 브로커가 마지막 방어선이므로 자체 검증한다.
    if (!Number.isInteger(req.qty) || req.qty <= 0) {
      throw new Error('주문 수량은 1주 이상의 정수여야 합니다.');
    }

    const quote = buildQuote(req.code);
    const currentPrice = quote.price;

    // 체결가 결정: 시장가는 현재가, 지정가는 즉시 체결 범위일 때만 현재가로 체결
    let fillPrice = currentPrice;
    if (req.orderType === 'limit') {
      const limit = req.price;
      if (limit == null) {
        throw new Error('지정가 주문에는 가격이 필요합니다.');
      }
      if (!Number.isFinite(limit) || limit <= 0) {
        throw new Error('지정가 주문 가격이 올바르지 않습니다.');
      }
      const buyOk = req.side === 'buy' && limit >= currentPrice;
      const sellOk = req.side === 'sell' && limit <= currentPrice;
      if (!buyOk && !sellOk) {
        throw new Error('지정가 주문이 즉시 체결 범위 밖입니다 (v1은 즉시체결만 지원)');
      }
      fillPrice = currentPrice;
    }

    const state = await loadState();
    const gross = fillPrice * req.qty;
    const fee = round(gross * FEE_RATE);

    if (req.side === 'buy') {
      const totalCost = gross + fee;
      if (state.cash < totalCost) {
        throw new Error('현금이 부족합니다.');
      }
      // 평균단가 갱신 + 매수 수수료 누적(매도 시 실현손익에서 차감)
      const existing = state.holdings.find((h) => h.code === req.code);
      if (existing) {
        const newQty = existing.qty + req.qty;
        const newAvg = (existing.avgPrice * existing.qty + gross) / newQty;
        existing.qty = newQty;
        existing.avgPrice = Math.round(newAvg);
        existing.buyFee = (existing.buyFee ?? 0) + fee;
      } else {
        state.holdings.push({
          code: req.code,
          name: req.name,
          qty: req.qty,
          avgPrice: fillPrice,
          buyFee: fee,
        });
      }
      state.cash -= totalCost;
      await saveState(state);

      const trade: Trade = {
        id: `sim-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        code: req.code,
        name: req.name,
        side: 'buy',
        qty: req.qty,
        price: fillPrice,
        amount: gross,
        executedAt: Date.now(),
        source: 'manual',
        note: `수수료 ${fee.toLocaleString('ko-KR')}원`,
      };
      return trade;
    }

    // 매도
    const existing = state.holdings.find((h) => h.code === req.code);
    if (!existing || existing.qty < req.qty) {
      throw new Error('보유 수량이 부족합니다.');
    }
    const tax = round(gross * TAX_RATE);
    const sellCost = fee + tax; // 매도 시 수수료 + 거래세
    // 매도 수량 비례 매수 수수료 — 현금에서는 매수 시 이미 차감됐으므로 실현손익에만 반영
    const buyFeePortion = round(((existing.buyFee ?? 0) * req.qty) / existing.qty);
    const realizedPnl = round((fillPrice - existing.avgPrice) * req.qty - sellCost - buyFeePortion);
    const proceeds = gross - sellCost;

    existing.qty -= req.qty;
    existing.buyFee = (existing.buyFee ?? 0) - buyFeePortion;
    if (existing.qty === 0) {
      state.holdings = state.holdings.filter((h) => h.code !== req.code);
    }
    state.cash += proceeds;
    await saveState(state);

    const trade: Trade = {
      id: `sim-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      code: req.code,
      name: req.name,
      side: 'sell',
      qty: req.qty,
      price: fillPrice,
      amount: gross,
      executedAt: Date.now(),
      source: 'manual',
      realizedPnl,
      note: `수수료 ${fee.toLocaleString('ko-KR')}원 · 거래세 ${tax.toLocaleString('ko-KR')}원 · 매수수수료 ${buyFeePortion.toLocaleString('ko-KR')}원`,
    };
    return trade;
  }
}

/** 시뮬레이션 잔고/보유 초기화(현금 1억으로 리셋). */
export async function resetSimulation(): Promise<void> {
  const prev = await loadState();
  const clearedCodes = prev.holdings.map((h) => h.code);

  const fresh: SimState = { cash: INITIAL_CASH, holdings: [] };
  await saveState(fresh);

  // 리셋으로 청산된 종목의 잔존 시세 캐시를 정리하고 잔고를 즉시 갱신한다.
  // (정적 import는 store → broker → store 순환 의존을 만들므로 동적 import 사용)
  const { usePortfolioStore } = await import('@/core/store/usePortfolioStore');
  if (clearedCodes.length > 0) {
    const quotes = { ...usePortfolioStore.getState().quotes };
    for (const code of clearedCodes) {
      delete quotes[code];
    }
    usePortfolioStore.setState({ quotes });
  }
  await usePortfolioStore.getState().refresh();
}
