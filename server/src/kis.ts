/**
 * KIS OpenAPI Node 이식판 — KisClient(저수준) + KisBroker(Broker 구현).
 * RN 의존(expo-secure-store 등) 제거. Node 20+ 내장 fetch 사용.
 *
 * - 토큰: 파일 캐시(server/data/token.json, 권한 0600) + 메모리. 만료 1시간 전 갱신.
 *   1분 1회 발급 제한 대응: 발급 실패 시 만료 전 캐시 토큰으로 폴백.
 * - hashkey: 주문 POST 위변조 방지 서명.
 * - 쓰로틀: 직렬 큐로 호출 간격 강제(모의 350ms / 실전 60ms).
 * - 신규 tr_id(2025 개편): 매수 TTTC0012U/VTTC0012U, 매도 TTTC0011U/VTTC0011U.
 * - EXCG_ID_DVSN_CD='KRX'. 잔고 연속조회(tr_cont/ctx_area). 일봉 100건 슬라이딩.
 */
import { readFileSync, writeFileSync, mkdirSync, chmodSync, renameSync } from 'node:fs';
import { join } from 'node:path';

import type {
  Balance,
  Broker,
  Candle,
  Holding,
  KisCredentials,
  OrderRequest,
  Quote,
  Trade,
} from '@/core/types';
import { findStock } from '@/data/stocks';
import { SERVER_ROOT } from './config.js';

// KIS 모드는 vts/real만(sim은 서버 대상 아님).
type KisMode = 'vts' | 'real';

const PROD_BASE = 'https://openapi.koreainvestment.com:9443';
const VTS_BASE = 'https://openapivts.koreainvestment.com:29443';

const TOKEN_REFRESH_LEAD_MS = 60 * 60 * 1000; // 만료 1시간 전 갱신
// 문서상 실전 20건/초이나 실측(개인 계좌)에서 60ms 간격도 EGW00201이 발생 → 보수적으로 완화.
// 데몬은 tick당 호출이 소수라 응답성 손해 없음.
const THROTTLE_REAL_MS = 350;
const THROTTLE_VTS_MS = 500;
/** 초당 한도 초과(EGW00201) 시 재시도 횟수/대기 */
const RATE_LIMIT_RETRIES = 2;
const RATE_LIMIT_BACKOFF_MS = 800;

// ───────────────────────── KIS 응답 타입(필요 필드만) ─────────────────────────

interface KisBaseResponse {
  rt_cd: string; // '0' 성공
  msg_cd: string;
  msg1: string;
}
interface KisTokenResponse {
  access_token?: string;
  token_type?: string;
  expires_in?: number;
  error_description?: string;
}
interface KisHashkeyResponse {
  HASH: string;
}
interface KisQuoteResponse extends KisBaseResponse {
  output: {
    stck_prpr: string;
    prdy_vrss: string;
    prdy_ctrt: string;
    stck_oprc: string;
    stck_hgpr: string;
    stck_lwpr: string;
    stck_sdpr: string;
    acml_vol: string;
  };
}
interface KisDailyChartResponse extends KisBaseResponse {
  output2: Array<{
    stck_bsop_date: string;
    stck_oprc: string;
    stck_hgpr: string;
    stck_lwpr: string;
    stck_clpr: string;
    acml_vol: string;
  }>;
}
interface KisBalanceResponse extends KisBaseResponse {
  output1: Array<{
    pdno: string;
    prdt_name: string;
    hldg_qty: string;
    pchs_avg_pric: string;
    prpr: string;
  }>;
  output2: Array<{
    dnca_tot_amt: string;
    prvs_rcdl_excc_amt: string;
  }>;
  ctx_area_fk100?: string;
  ctx_area_nk100?: string;
}
interface KisOrderResponse extends KisBaseResponse {
  output?: { ODNO?: string; ORD_TMD?: string };
}

/** KIS API 비즈니스 에러(rt_cd != '0'). */
export class KisApiError extends Error {
  readonly code: string;
  constructor(message: string, code: string) {
    super(message);
    this.name = 'KisApiError';
    this.code = code;
  }
}

interface CachedToken {
  accessToken: string;
  expiresAt: number; // epoch ms
}

type Headers = Record<string, string>;

// ───────────────────────── KisClient ─────────────────────────

export class KisClient {
  readonly mode: KisMode;
  private readonly creds: KisCredentials;
  private readonly baseUrl: string;
  private readonly throttleMs: number;
  private readonly tokenPath: string;

  private tokenMem: CachedToken | null = null;
  private tokenPromise: Promise<string> | null = null;

  private queue: Promise<unknown> = Promise.resolve();
  private lastCallAt = 0;

  constructor(mode: KisMode, creds: KisCredentials) {
    this.mode = mode;
    this.creds = creds;
    if (mode === 'real') {
      this.baseUrl = PROD_BASE;
      this.throttleMs = THROTTLE_REAL_MS;
    } else {
      this.baseUrl = VTS_BASE;
      this.throttleMs = THROTTLE_VTS_MS;
    }
    // 토큰 캐시는 모드별로 분리(실전/모의 토큰 혼용 방지).
    this.tokenPath = join(SERVER_ROOT, 'data', `token.${mode}.json`);
  }

  // ── 쓰로틀(직렬 큐) ──

  /** 모든 외부 호출을 직렬화하고 호출 간격을 강제한다. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const wait = this.throttleMs - (Date.now() - this.lastCallAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      try {
        return await task();
      } finally {
        this.lastCallAt = Date.now();
      }
    });
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  // ── 토큰 ──

  async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.tokenMem && this.tokenMem.expiresAt - TOKEN_REFRESH_LEAD_MS > now) {
      return this.tokenMem.accessToken;
    }
    if (!this.tokenMem) {
      const disk = this.readTokenCache();
      if (disk) {
        this.tokenMem = disk;
        if (disk.expiresAt - TOKEN_REFRESH_LEAD_MS > now) return disk.accessToken;
      }
    }
    if (!this.tokenPromise) {
      this.tokenPromise = this.issueToken().finally(() => {
        this.tokenPromise = null;
      });
    }
    return this.tokenPromise;
  }

  private async issueToken(): Promise<string> {
    try {
      const res = await this.enqueue(() =>
        fetch(`${this.baseUrl}/oauth2/tokenP`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'client_credentials',
            appkey: this.creds.appKey,
            appsecret: this.creds.appSecret,
          }),
        }),
      );
      const json = (await res.json()) as KisTokenResponse;
      if (!json.access_token) {
        throw new KisApiError('토큰 발급에 실패했습니다.', 'TOKEN_ISSUE');
      }
      const expiresInMs = (json.expires_in ?? 86400) * 1000;
      const cached: CachedToken = {
        accessToken: json.access_token,
        expiresAt: Date.now() + expiresInMs,
      };
      this.tokenMem = cached;
      this.writeTokenCache(cached);
      return cached.accessToken;
    } catch (err) {
      // 1분 1회 제한 등으로 실패 시 만료 전 캐시 토큰 폴백.
      if (this.tokenMem && this.tokenMem.expiresAt > Date.now()) {
        return this.tokenMem.accessToken;
      }
      throw err;
    }
  }

  private readTokenCache(): CachedToken | null {
    try {
      const raw = readFileSync(this.tokenPath, 'utf8');
      const parsed = JSON.parse(raw) as CachedToken;
      if (typeof parsed.accessToken === 'string' && typeof parsed.expiresAt === 'number') {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private writeTokenCache(cached: CachedToken): void {
    try {
      mkdirSync(join(SERVER_ROOT, 'data'), { recursive: true });
      // 원자적 쓰기 후 0600 권한(토큰 유출 방지).
      const tmp = `${this.tokenPath}.tmp`;
      writeFileSync(tmp, JSON.stringify(cached), { mode: 0o600 });
      chmodSync(tmp, 0o600);
      // rename은 fs.renameSync로.
      renameSync(tmp, this.tokenPath);
      chmodSync(this.tokenPath, 0o600);
    } catch {
      // 저장 실패는 치명적이지 않음(메모리 캐시로 동작).
    }
  }

  // ── hashkey ──

  async getHashkey(body: Record<string, unknown>): Promise<string> {
    const res = await this.enqueue(() =>
      fetch(`${this.baseUrl}/uapi/hashkey`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json; charset=utf-8',
          appkey: this.creds.appKey,
          appsecret: this.creds.appSecret,
        },
        body: JSON.stringify(body),
      }),
    );
    const json = (await res.json()) as KisHashkeyResponse;
    return json.HASH;
  }

  // ── 공통 헤더 ──

  private async commonHeaders(trId: string, extra?: Headers): Promise<Headers> {
    const token = await this.getAccessToken();
    return {
      'content-type': 'application/json; charset=utf-8',
      authorization: `Bearer ${token}`,
      appkey: this.creds.appKey,
      appsecret: this.creds.appSecret,
      tr_id: trId,
      custtype: 'P',
      ...extra,
    };
  }

  // ── GET / POST ──

  async get<T extends KisBaseResponse>(
    path: string,
    trId: string,
    params: Record<string, string>,
    extraHeaders?: Headers,
  ): Promise<T> {
    const qs = new URLSearchParams(params).toString();
    // 초당 한도 초과(EGW00201)는 일시적 → 백오프 후 재시도.
    for (let attempt = 0; ; attempt++) {
      const headers = await this.commonHeaders(trId, extraHeaders);
      const res = await this.enqueue(() =>
        fetch(`${this.baseUrl}${path}?${qs}`, { method: 'GET', headers }),
      );
      const json = (await res.json()) as T;
      try {
        this.assertOk(json);
        return json;
      } catch (err) {
        const rateLimited =
          err instanceof KisApiError &&
          (err.code === 'EGW00201' || err.message.includes('초당 거래건수'));
        if (!rateLimited || attempt >= RATE_LIMIT_RETRIES) throw err;
        await new Promise((r) => setTimeout(r, RATE_LIMIT_BACKOFF_MS * (attempt + 1)));
      }
    }
  }

  async post<T extends KisBaseResponse>(
    path: string,
    trId: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    const hashkey = await this.getHashkey(body);
    const headers = await this.commonHeaders(trId, { hashkey });
    const res = await this.enqueue(() =>
      fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      }),
    );
    const json = (await res.json()) as T;
    this.assertOk(json);
    return json;
  }

  private assertOk(json: KisBaseResponse): void {
    if (json.rt_cd !== '0') {
      throw new KisApiError(json.msg1 ?? 'KIS 요청 실패', json.msg_cd ?? 'UNKNOWN');
    }
  }
}

// ───────────────────────── KisBroker ─────────────────────────

const QUOTE_PATH = '/uapi/domestic-stock/v1/quotations/inquire-price';
const DAILY_PATH = '/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice';
const BALANCE_PATH = '/uapi/domestic-stock/v1/trading/inquire-balance';
const ORDER_PATH = '/uapi/domestic-stock/v1/trading/order-cash';

const TR_QUOTE = 'FHKST01010100';
const TR_DAILY = 'FHKST03010100';

// v1은 KRX 한정.
const MRKT_DIV_KRX = 'J';
const EXCG_ID_KRX = 'KRX';

const DAILY_PAGE_MAX = 100;
const MAX_ORDER_QTY = 999_999;

/** 안전한 숫자 파싱(빈 문자열/천단위 쉼표/부호 처리). */
function num(v: string | undefined): number {
  if (v == null || v === '') return 0;
  const n = Number(v.replace(/,/g, ''));
  if (!Number.isFinite(n)) return 0;
  return n;
}

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}${m}${day}`;
}

function prevDay(yyyymmdd: string): Date {
  const y = Number(yyyymmdd.slice(0, 4));
  const m = Number(yyyymmdd.slice(4, 6)) - 1;
  const d = Number(yyyymmdd.slice(6, 8));
  return new Date(y, m, d - 1);
}

export class KisBroker implements Broker {
  readonly mode: KisMode;
  private readonly client: KisClient;
  private readonly accountNo: string;
  private readonly accountProductCode: string;

  constructor(mode: KisMode, creds: KisCredentials) {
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
    return {
      code,
      price: num(o.stck_prpr),
      change: num(o.prdy_vrss),
      changeRate: num(o.prdy_ctrt),
      open: num(o.stck_oprc),
      high: num(o.stck_hgpr),
      low: num(o.stck_lwpr),
      prevClose: num(o.stck_sdpr),
      volume: num(o.acml_vol),
      updatedAt: Date.now(),
    };
  }

  async getDailyCandles(code: string, count: number): Promise<Candle[]> {
    if (count <= 0) return [];

    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    start.setDate(start.getDate() - Math.max(count * 2, count + 10));
    const startYmd = ymd(start);

    const byDate = new Map<string, Candle>();
    let end = today;
    const maxPages = Math.ceil(count / DAILY_PAGE_MAX) + 2;

    for (let page = 0; page < maxPages && byDate.size < count; page++) {
      const endYmd = ymd(end);
      if (endYmd < startYmd) break;

      const res = await this.client.get<KisDailyChartResponse>(DAILY_PATH, TR_DAILY, {
        FID_COND_MRKT_DIV_CODE: MRKT_DIV_KRX,
        FID_INPUT_ISCD: code,
        FID_INPUT_DATE_1: startYmd,
        FID_INPUT_DATE_2: endYmd,
        FID_PERIOD_DIV_CODE: 'D',
        FID_ORG_ADJ_PRC: '0',
      });

      const rows = (res.output2 ?? []).filter((r) => r.stck_bsop_date);
      if (rows.length === 0) break;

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
      end = prevDay(oldest);
    }

    const candles = Array.from(byDate.values());
    candles.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    return candles.slice(-count);
  }

  async getBalance(): Promise<Balance> {
    const trId = this.isReal ? 'TTTC8434R' : 'VTTC8434R';
    const MAX_PAGES = 10;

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
          INQR_DVSN: '02',
          UNPR_DVSN: '01',
          FUND_STTL_ICLD_YN: 'N',
          FNCG_AMT_AUTO_RDPT_YN: 'N',
          PRCS_DVSN: '01',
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

      const summary = res.output2?.[0];
      if (cash === 0 && summary) {
        cash = num(summary.prvs_rcdl_excc_amt) || num(summary.dnca_tot_amt);
      }

      nk100 = (res.ctx_area_nk100 ?? '').trim();
      fk100 = (res.ctx_area_fk100 ?? '').trim();
      const pageEmpty = (res.output1 ?? []).length === 0;
      if (!nk100 || pageEmpty) break;
    }

    return { cash, holdings: Array.from(byCode.values()) };
  }

  async placeOrder(req: OrderRequest): Promise<Trade> {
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

    let trId: string;
    if (req.side === 'buy') {
      trId = this.isReal ? 'TTTC0012U' : 'VTTC0012U';
    } else {
      trId = this.isReal ? 'TTTC0011U' : 'VTTC0011U';
    }

    const ordDvsn = req.orderType === 'market' ? '01' : '00';
    const ordUnpr = req.orderType === 'market' ? '0' : String(req.price ?? 0);

    const body: Record<string, unknown> = {
      CANO: this.accountNo,
      ACNT_PRDT_CD: this.accountProductCode,
      PDNO: req.code,
      ORD_DVSN: ordDvsn,
      ORD_QTY: String(req.qty),
      ORD_UNPR: ordUnpr,
      EXCG_ID_DVSN_CD: EXCG_ID_KRX,
    };

    const res = await this.client.post<KisOrderResponse>(ORDER_PATH, trId, body);

    // 주문 응답엔 체결가가 없다 → 직전 시세로 추정 기록.
    let estPrice = req.orderType === 'limit' ? (req.price ?? 0) : 0;
    try {
      const quote = await this.getQuote(req.code);
      estPrice = quote.price;
    } catch {
      // 시세 조회 실패 시 지정가/0 유지.
    }

    const name = req.name || findStock(req.code)?.name || req.code;
    const amount = estPrice * req.qty;

    return {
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
  }
}
