/**
 * KIS 브로커 — Broker 구현(모의 VTS / 실전).
 * 시세/일봉/잔고/주문을 KisClient로 호출하고 도메인 타입으로 매핑한다.
 * 주문 응답에는 체결가가 없으므로 직전 시세로 Trade를 기록한다(체결가는 추정치).
 */
import {
  Balance,
  Broker,
  Candle,
  Holding,
  KisCredentials,
  MarketMode,
  OrderRequest,
  Quote,
  Trade,
} from '@/core/types';
import { KisClient } from '@/core/broker/kis/client';
import {
  KisBalanceResponse,
  KisDailyChartResponse,
  KisOrderResponse,
  KisQuoteResponse,
} from '@/core/broker/kis/types';
import { findStock } from '@/data/stocks';

const QUOTE_PATH = '/uapi/domestic-stock/v1/quotations/inquire-price';
const DAILY_PATH = '/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice';
const BALANCE_PATH = '/uapi/domestic-stock/v1/trading/inquire-balance';
const ORDER_PATH = '/uapi/domestic-stock/v1/trading/order-cash';

const TR_QUOTE = 'FHKST01010100';
const TR_DAILY = 'FHKST03010100';

/** 안전한 숫자 파싱(빈 문자열/부호 처리). */
function num(v: string | undefined): number {
  if (v == null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Date → YYYYMMDD(로컬). */
function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}${m}${day}`;
}

export class KisBroker implements Broker {
  readonly mode: MarketMode;
  private readonly client: KisClient;
  private readonly creds: KisCredentials;

  constructor(mode: MarketMode, creds: KisCredentials) {
    this.mode = mode;
    this.creds = creds;
    this.client = new KisClient(mode, creds);
  }

  private get isReal(): boolean {
    return this.mode === 'real';
  }

  async getQuote(code: string): Promise<Quote> {
    const res = await this.client.get<KisQuoteResponse>(QUOTE_PATH, TR_QUOTE, {
      FID_COND_MRKT_DIV_CODE: 'J',
      FID_INPUT_ISCD: code,
    });
    const o = res.output;
    const price = num(o.stck_prpr);
    const prevClose = num(o.stck_sdpr);
    return {
      code,
      price,
      change: num(o.prdy_vrss),
      changeRate: num(o.prdy_ctrt),
      open: num(o.stck_oprc),
      high: num(o.stck_hgpr),
      low: num(o.stck_lwpr),
      prevClose,
      volume: num(o.acml_vol),
      updatedAt: Date.now(),
    };
  }

  async getDailyCandles(code: string, count: number): Promise<Candle[]> {
    // 1회 최대 100건. 종료일=오늘, 시작일은 count*2일 전(주말/휴장 여유).
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    start.setDate(start.getDate() - Math.max(count * 2, count + 10));

    const res = await this.client.get<KisDailyChartResponse>(DAILY_PATH, TR_DAILY, {
      FID_COND_MRKT_DIV_CODE: 'J',
      FID_INPUT_ISCD: code,
      FID_INPUT_DATE_1: ymd(start),
      FID_INPUT_DATE_2: ymd(today),
      FID_PERIOD_DIV_CODE: 'D',
      FID_ORG_ADJ_PRC: '0', // 수정주가
    });

    const rows = (res.output2 ?? []).filter((r) => r.stck_bsop_date);
    const candles: Candle[] = rows.map((r) => ({
      date: r.stck_bsop_date,
      open: num(r.stck_oprc),
      high: num(r.stck_hgpr),
      low: num(r.stck_lwpr),
      close: num(r.stck_clpr),
      volume: num(r.acml_vol),
    }));
    // KIS는 최신→과거 순으로 반환 → 과거→현재로 역정렬.
    candles.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return candles.slice(-count);
  }

  async getBalance(): Promise<Balance> {
    const trId = this.isReal ? 'TTTC8434R' : 'VTTC8434R';
    const res = await this.client.get<KisBalanceResponse>(BALANCE_PATH, trId, {
      CANO: this.creds.accountNo,
      ACNT_PRDT_CD: this.creds.accountProductCode,
      AFHR_FLPR_YN: 'N',
      OFL_YN: '',
      INQR_DVSN: '02', // 종목별
      UNPR_DVSN: '01',
      FUND_STTL_ICLD_YN: 'N',
      FNCG_AMT_AUTO_RDPT_YN: 'N',
      PRCS_DVSN: '01', // 전일매매 미포함
      CTX_AREA_FK100: '',
      CTX_AREA_NK100: '',
    });

    const holdings: Holding[] = (res.output1 ?? [])
      .filter((h) => num(h.hldg_qty) > 0)
      .map((h) => ({
        code: h.pdno,
        name: h.prdt_name,
        qty: num(h.hldg_qty),
        avgPrice: Math.round(num(h.pchs_avg_pric)),
        currentPrice: num(h.prpr),
      }));

    // 주문가능현금: D+2 예수금(prvs_rcdl_excc_amt) 우선, 없으면 예수금총금액.
    const summary = res.output2?.[0];
    const cash = summary
      ? num(summary.prvs_rcdl_excc_amt) || num(summary.dnca_tot_amt)
      : 0;

    return { cash, holdings };
  }

  async placeOrder(req: OrderRequest): Promise<Trade> {
    if (req.qty <= 0) {
      throw new Error('주문 수량은 1주 이상이어야 합니다.');
    }

    // 신규 tr_id (2025 개편). 실전 매수 TTTC0012U/매도 TTTC0011U, 모의 VTTC0012U/VTTC0011U.
    let trId: string;
    if (req.side === 'buy') {
      trId = this.isReal ? 'TTTC0012U' : 'VTTC0012U';
    } else {
      trId = this.isReal ? 'TTTC0011U' : 'VTTC0011U';
    }

    const ordDvsn = req.orderType === 'market' ? '01' : '00'; // 시장가/지정가
    const ordUnpr = req.orderType === 'market' ? '0' : String(req.price ?? 0);

    const body: Record<string, unknown> = {
      CANO: this.creds.accountNo,
      ACNT_PRDT_CD: this.creds.accountProductCode,
      PDNO: req.code,
      ORD_DVSN: ordDvsn,
      ORD_QTY: String(req.qty),
      ORD_UNPR: ordUnpr,
      EXCG_ID_DVSN_CD: 'KRX', // 2025 개편 필수 필드
    };

    const res = await this.client.post<KisOrderResponse>(ORDER_PATH, trId, body);

    // 주문 응답엔 체결가가 없다 → 직전 시세로 추정 기록.
    let estPrice = req.orderType === 'limit' ? (req.price ?? 0) : 0;
    try {
      const quote = await this.getQuote(req.code);
      estPrice = quote.price;
    } catch {
      // 시세 조회 실패 시 지정가/0 유지
    }

    const name = req.name || findStock(req.code)?.name || req.code;
    const amount = estPrice * req.qty;

    const trade: Trade = {
      id: res.output?.ODNO || `kis-${Date.now()}`,
      code: req.code,
      name,
      side: req.side,
      qty: req.qty,
      price: estPrice,
      amount,
      executedAt: Date.now(),
      source: 'manual',
      note: '체결가는 추정치(주문 응답에 체결가 미포함)',
    };
    return trade;
  }
}
