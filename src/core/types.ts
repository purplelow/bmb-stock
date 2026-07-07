/**
 * 도메인 타입 계약 — 코어 엔진(브로커/전략/스토어)과 UI가 공유하는 단일 소스.
 * 이 파일의 시그니처를 변경할 때는 양쪽(코어/UI) 영향 범위를 함께 수정한다.
 */

/** 거래 모드: 시뮬레이션(내장 가상매매) / KIS 모의투자(VTS) / KIS 실전투자 */
export type MarketMode = 'sim' | 'vts' | 'real';

export type Side = 'buy' | 'sell';
export type OrderType = 'market' | 'limit';

export interface StockInfo {
  /** 종목코드 6자리 (예: '005930') */
  code: string;
  name: string;
  market: 'KOSPI' | 'KOSDAQ';
  sector?: string;
}

export interface Quote {
  code: string;
  /** 현재가 (원) */
  price: number;
  /** 전일대비 (원, 음수 가능) */
  change: number;
  /** 등락률 (%, 음수 가능) */
  changeRate: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  volume: number;
  /** epoch ms */
  updatedAt: number;
}

/** 일봉 캔들 (지표 계산용) */
export interface Candle {
  /** YYYYMMDD */
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Holding {
  code: string;
  name: string;
  qty: number;
  /** 평균 매입가 */
  avgPrice: number;
  /** 현재가 (잔고 조회 시점) */
  currentPrice: number;
}

export interface Balance {
  /** 주문 가능 현금 (원) */
  cash: number;
  holdings: Holding[];
}

export interface OrderRequest {
  code: string;
  name: string;
  side: Side;
  qty: number;
  orderType: OrderType;
  /** limit일 때 지정가. market이면 무시 */
  price?: number;
}

export interface Trade {
  id: string;
  code: string;
  name: string;
  side: Side;
  qty: number;
  /** 체결가 */
  price: number;
  /** 체결 금액 = qty * price */
  amount: number;
  /** epoch ms */
  executedAt: number;
  source: 'auto' | 'manual';
  strategyId?: string;
  /** 매도 시 실현 손익 (원). 매수는 undefined */
  realizedPnl?: number;
  note?: string;
}

/** 자동매매 전략 종류 */
export type StrategyType =
  | 'golden_cross' // 이동평균 골든/데드 크로스
  | 'rsi' // RSI 과매도 매수 / 과매수 매도
  | 'target_band' // 목표가 매도 + 손절가 매도 + 하한 매수
  | 'trailing_stop'; // 고점 대비 trailing % 하락 시 매도

export interface StrategyParamsMap {
  golden_cross: { shortPeriod: number; longPeriod: number };
  rsi: { period: number; buyBelow: number; sellAbove: number };
  target_band: { buyBelowPrice: number; targetPrice: number; stopLossPrice: number };
  trailing_stop: { trailPct: number; activateAbovePct: number };
}

export interface StrategyConfig {
  id: string;
  name: string;
  stockCode: string;
  stockName: string;
  type: StrategyType;
  params: StrategyParamsMap[StrategyType];
  /** 이 전략이 사용할 최대 예산 (원) */
  budget: number;
  /** 1회 주문 수량 */
  orderQty: number;
  enabled: boolean;
  createdAt: number;
  lastRunAt?: number;
  /** 전략별 누적 실현 손익 */
  realizedPnl: number;
}

/** 전략 평가 결과 — 엔진이 브로커에 주문을 낼지 결정 */
export interface StrategySignal {
  action: 'buy' | 'sell' | 'hold';
  reason: string;
}

/** 자동매매 엔진 안전장치 설정 */
export interface SafetySettings {
  /** 글로벌 킬스위치: true면 모든 자동 주문 중단 */
  killSwitch: boolean;
  /** 일일 실현손실 한도 (원). 초과 시 자동매매 정지 */
  dailyLossLimit: number;
  /** 종목당 1회 최대 주문 금액 (원) */
  maxOrderAmount: number;
  /** 자동매매 주기 (초) */
  tickIntervalSec: number;
}

export interface EngineStatus {
  running: boolean;
  lastTickAt?: number;
  lastError?: string;
  /** 오늘 자동매매로 실현된 손익 (원) */
  todayRealizedPnl: number;
  /** 오늘 자동 주문 횟수 */
  todayOrderCount: number;
}

/** KIS OpenAPI 자격 증명 (SecureStore에 저장) */
export interface KisCredentials {
  appKey: string;
  appSecret: string;
  /** 계좌번호 앞 8자리 */
  accountNo: string;
  /** 계좌상품코드 뒤 2자리 (보통 '01') */
  accountProductCode: string;
}

/**
 * 브로커 추상화 — SimBroker(시뮬레이션)와 KisBroker(모의/실전)가 구현.
 * UI와 엔진은 이 인터페이스에만 의존한다.
 */
export interface Broker {
  readonly mode: MarketMode;
  getQuote(code: string): Promise<Quote>;
  /** 최신순이 아닌 과거→현재 순으로 정렬된 일봉 반환 */
  getDailyCandles(code: string, count: number): Promise<Candle[]>;
  getBalance(): Promise<Balance>;
  placeOrder(req: OrderRequest): Promise<Trade>;
}

// ───────────────────────── Store 계약 (zustand) ─────────────────────────
// 구현: src/core/store/*.ts (useSettingsStore, usePortfolioStore,
// useStrategyStore, useTradeStore, useEngineStore).
// UI는 아래 시그니처만 신뢰하고, 시그니처 변경은 팀장 승인 후에만 한다.

export interface SettingsState {
  hydrated: boolean;
  mode: MarketMode;
  hasOnboarded: boolean;
  safety: SafetySettings;
  /** KIS 키 등록 여부 (키 원문은 SecureStore에만 저장) */
  kisConfigured: boolean;
  hydrate(): Promise<void>;
  setMode(mode: MarketMode): Promise<void>;
  completeOnboarding(): void;
  updateSafety(patch: Partial<SafetySettings>): void;
  saveKisCredentials(creds: KisCredentials): Promise<void>;
  clearKisCredentials(): Promise<void>;
}

export interface PortfolioState {
  balance: Balance | null;
  quotes: Record<string, Quote>;
  loading: boolean;
  lastError?: string;
  /** 잔고(+보유 평가) 새로고침 — 진입/수동 시 1회, 최소 간격 가드. */
  refresh(): Promise<void>;
  /** 지정 종목 시세 1회 조회(신선하면 스킵). 종목 상세 등 단발성. */
  refreshQuotes(codes: string[]): Promise<void>;
  /** 폴링 대상(화면에 보이는 종목) 설정. */
  setWatched(codes: string[]): void;
  /** 시세 폴링 시작. 반환된 해제 함수를 화면 이탈 시 호출(구독 카운트). */
  startPolling(): () => void;
}

export interface StrategyState {
  hydrated: boolean;
  strategies: StrategyConfig[];
  hydrate(): Promise<void>;
  addStrategy(
    input: Omit<StrategyConfig, 'id' | 'createdAt' | 'realizedPnl' | 'lastRunAt'>,
  ): StrategyConfig;
  updateStrategy(id: string, patch: Partial<StrategyConfig>): void;
  removeStrategy(id: string): void;
  toggleStrategy(id: string): void;
}

export interface TradeState {
  hydrated: boolean;
  /** 최신순 정렬 */
  trades: Trade[];
  hydrate(): Promise<void>;
  addTrade(trade: Trade): void;
  clearAll(): Promise<void>;
}

export interface EngineStoreState {
  status: EngineStatus;
  /** 자동매매 시작 (포그라운드 인터벌 기반) */
  start(): Promise<void>;
  stop(): void;
  /** 수동으로 1회 전략 평가 실행 */
  tickNow(): Promise<void>;
}
