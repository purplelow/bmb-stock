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

// v1은 KRX 한정(의도된 단순화) — 스펙 §3/§4는 J(KRX)/NX(NXT)/UN(통합),
// §5는 EXCG_ID_DVSN_CD KRX/NXT/통합을 허용한다. NXT 상장/통합 거래 종목을
// 지원하려면 종목 메타에 따라 아래 두 값을 분기하도록 매개변수화할 것.
const MRKT_DIV_KRX = 'J';
const EXCG_ID_KRX = 'KRX';

/** 일봉 연속조회 1회 최대 건수(스펙 §4 FHKST03010100). */
const DAILY_PAGE_MAX = 100;
/** 주문 수량 상한(극단값/오버플로우 방어). */
const MAX_ORDER_QTY = 999_999;

/** 안전한 숫자 파싱(빈 문자열/천단위 쉼표/부호 처리). */
function num(v: string | undefined): number {
  if (v == null || v === '') return 0;
  // 천단위 쉼표('1,234,500')가 섞여도 NaN→0으로 둔갑하지 않도록 정규화.
  const n = Number(v.replace(/,/g, ''));
  if (!Number.isFinite(n)) {
    console.warn('[KisBroker] 숫자 파싱 실패, 0으로 대체:', v);
    return 0;
  }
  return n;
}

/** Date → YYYYMMDD(로컬). */
function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}${m}${day}`;
}

/** YYYYMMDD → 전일 Date(로컬). */
function prevDay(yyyymmdd: string): Date {
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6)) - 1;
  const d = Number(yyyymmdd.slice(6, 8));
  return new Date(y, m, d - 1);
}

export class KisBroker implements Broker {
  readonly mode: MarketMode;
  private readonly client: KisClient;
  // 보안: appKey/appSecret은 KisBroker에 보관하지 않는다(메모리 노출 최소화).
  // 브로커가 직접 쓰는 계좌 식별자만 유지하고, 자격증명은 KisClient가 관리한다.
  private readonly accountNo: string;
  private readonly accountProductCode: string;

  constructor(mode: MarketMode, creds: KisCredentials) {
    this.mode = mode;
    this.accountNo = creds.accountNo;
    this.accountProductCode = creds.accountProductCode;
    this.client = new KisClient(mode, creds);
  }

  private get isReal(): boolean {
    return this.mode === 'real';
  }

  async getQuote(code: string): Promise<Quote> {
    const res = await this.client.get<KisQuoteResponse>(QUOTE_PATH, TR_QUOTE, {
      FID_COND_MRKT_DIV_CODE: MRKT_DIV_KRX,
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
    if (count <= 0) return [];

    // 스펙 §4: 1회 최대 100건 → count>100이면 FID_INPUT_DATE_1/2를 슬라이딩하여
    // 연속조회한다. 종료일=오늘에서 시작해, 페이지마다 가장 오래된 일자의 전일로
    // 종료일을 옮기며 누적(날짜 기준 dedupe). 시작일은 count*2일 전(주말/휴장 여유).
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    start.setDate(start.getDate() - Math.max(count * 2, count + 10));
    const startYmd = ymd(start);

    const byDate = new Map<string, Candle>();
    let end = today;
    // 호출 상한: 필요 페이지 수 + 여유 2(휴장일로 페이지당 건수가 줄 수 있음).
    const maxPages = Math.ceil(count / DAILY_PAGE_MAX) + 2;

    for (let page = 0; page < maxPages && byDate.size < count; page++) {
      const endYmd = ymd(end);
      if (endYmd < startYmd) break; // 조회 구간 소진

      const res = await this.client.get<KisDailyChartResponse>(DAILY_PATH, TR_DAILY, {
        FID_COND_MRKT_DIV_CODE: MRKT_DIV_KRX,
        FID_INPUT_ISCD: code,
        FID_INPUT_DATE_1: startYmd,
        FID_INPUT_DATE_2: endYmd,
        FID_PERIOD_DIV_CODE: 'D',
        FID_ORG_ADJ_PRC: '0', // 수정주가
      });

      const rows = (res.output2 ?? []).filter((r) => r.stck_bsop_date);
      if (rows.length === 0) break; // 더 과거 데이터 없음(상장 이전 등)

      let oldest = rows[0].stck_bsop_date;
      for (const r of rows) {
        if (r.stck_bsop_date < oldest) oldest = r.stck_bsop_date;
        if (!byDate.has(r.stck_bsop_date)) {
          byDate.set(r.stck_bsop_date, {
            date: r.stck_bsop_date,
            open: num(r.stck_oprc),
            high: num(r.stck_hgpr),
            low: num(r.stck_lwpr),
            close: num(r.stck_clpr),
            volume: num(r.acml_vol),
          });
        }
      }
      // 다음 페이지: 이번 페이지 최고(最古) 영업일의 전일로 종료일 이동.
      // 호출 간격은 KisClient의 직렬 쓰로틀이 보장한다.
      end = prevDay(oldest);
    }

    // KIS는 최신→과거 순으로 반환 → 과거→현재로 정렬.
    const candles = Array.from(byDate.values());
    candles.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return candles.slice(-count);
  }

  async getBalance(): Promise<Balance> {
    // 연속조회(스펙 §6): 1회 최대 실전 50건/모의 20건 → ctx_area_fk100/nk100을
    // 이어받아 페이지를 순회한다. 다음 페이지 요청에는 tr_cont='N' 헤더 + 직전
    // 응답의 연속조회 키를 전달. nk100이 공백이면 마지막 페이지로 판단한다.
    const trId = this.isReal ? 'TTTC8434R' : 'VTTC8434R';
    const MAX_PAGES = 10; // 보유 500종목 상당 — 무한 루프 방어 상한

    const byCode = new Map<string, Holding>();
    let cash = 0;
    let fk100 = '';
    let nk100 = '';

    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await this.client.get<KisBalanceResponse>(
        BALANCE_PATH,
        trId,
        {
          CANO: this.accountNo,
          ACNT_PRDT_CD: this.accountProductCode,
          AFHR_FLPR_YN: 'N',
          OFL_YN: '',
          INQR_DVSN: '02', // 종목별
          UNPR_DVSN: '01',
          FUND_STTL_ICLD_YN: 'N',
          FNCG_AMT_AUTO_RDPT_YN: 'N',
          PRCS_DVSN: '01', // 전일매매 미포함
          CTX_AREA_FK100: fk100,
          CTX_AREA_NK100: nk100,
        },
        page > 0 ? { tr_cont: 'N' } : undefined,
      );

      for (const h of res.output1 ?? []) {
        if (num(h.hldg_qty) <= 0 || byCode.has(h.pdno)) continue;
        byCode.set(h.pdno, {
          code: h.pdno,
          name: h.prdt_name,
          qty: num(h.hldg_qty),
          avgPrice: Math.round(num(h.pchs_avg_pric)),
          currentPrice: num(h.prpr),
        });
      }

      // 주문가능현금: D+2 예수금(prvs_rcdl_excc_amt) 우선, 없으면 예수금총금액.
      // 계좌 요약(output2)은 모든 페이지에서 동일 — 첫 유효값만 채택.
      const summary = res.output2?.[0];
      if (cash === 0 && summary) {
        cash = num(summary.prvs_rcdl_excc_amt) || num(summary.dnca_tot_amt);
      }

      nk100 = (res.ctx_area_nk100 ?? '').trim();
      fk100 = (res.ctx_area_fk100 ?? '').trim();
      const pageEmpty = (res.output1 ?? []).length === 0;
      if (!nk100 || pageEmpty) break; // 마지막 페이지
    }

    return { cash, holdings: Array.from(byCode.values()) };
  }

  async placeOrder(req: OrderRequest): Promise<Trade> {
    // 입력 검증: 극단값(NaN/Infinity/비정수/과대값)이 주문 바디·금액 계산에
    // 흘러들지 않도록 사전 차단한다(금액은 정수 원 단위).
    if (!Number.isSafeInteger(req.qty) || req.qty <= 0 || req.qty > MAX_ORDER_QTY) {
      throw new Error(`주문 수량은 1~${MAX_ORDER_QTY}주 범위의 정수여야 합니다.`);
    }
    if (req.orderType === 'limit') {
      if (req.price == null || !Number.isSafeInteger(req.price) || req.price <= 0) {
        throw new Error('지정가 주문 가격은 1원 이상의 정수여야 합니다.');
      }
    } else if (req.price != null && (!Number.isFinite(req.price) || req.price < 0)) {
      throw new Error('주문 가격이 올바르지 않습니다.');
    }
    if (req.price != null && !Number.isSafeInteger(req.price * req.qty)) {
      throw new Error('주문 금액(가격×수량)이 허용 범위를 벗어났습니다.');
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
      CANO: this.accountNo,
      ACNT_PRDT_CD: this.accountProductCode,
      PDNO: req.code,
      ORD_DVSN: ordDvsn,
      ORD_QTY: String(req.qty),
      ORD_UNPR: ordUnpr,
      EXCG_ID_DVSN_CD: EXCG_ID_KRX, // 2025 개편 필수 필드(v1은 KRX 한정)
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
