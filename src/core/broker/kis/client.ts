/**
 * KIS OpenAPI 저수준 클라이언트 — fetch 기반.
 * - 토큰: AsyncStorage('kis.token.'+mode) 캐싱, 만료 1시간 전 갱신.
 *   1분 1회 발급 제한을 고려해 발급 실패 시 캐시 토큰으로 폴백.
 * - hashkey: 주문 POST 위변조 방지 서명 발급.
 * - 쓰로틀: 직렬 큐로 호출 간격 보장(모의 350ms / 실전 60ms).
 * - rt_cd !== '0' 이면 msg1을 담아 KisApiError throw.
 */
import { KisCredentials, MarketMode } from '@/core/types';
import { getJSON, setJSON } from '@/core/storage';
import {
  KisBaseResponse,
  KisHashkeyResponse,
  KisTokenResponse,
} from '@/core/broker/kis/types';

const PROD_BASE = 'https://openapi.koreainvestment.com:9443';
const VTS_BASE = 'https://openapivts.koreainvestment.com:29443';

const TOKEN_REFRESH_LEAD_MS = 60 * 60 * 1000; // 만료 1시간 전 갱신
const THROTTLE_REAL_MS = 60; // 실전 호출 간격
const THROTTLE_VTS_MS = 350; // 모의 호출 간격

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
  /** epoch ms */
  expiresAt: number;
}

interface RequestHeaders {
  [key: string]: string;
}

export class KisClient {
  readonly mode: MarketMode;
  private readonly creds: KisCredentials;
  private readonly baseUrl: string;
  private readonly throttleMs: number;

  private tokenMem: CachedToken | null = null;
  private tokenPromise: Promise<string> | null = null;

  // 직렬 호출 큐: 마지막 호출 시각 기준으로 간격 확보
  private queue: Promise<unknown> = Promise.resolve();
  private lastCallAt = 0;

  constructor(mode: MarketMode, creds: KisCredentials) {
    // 'sim'은 KIS 클라이언트 대상이 아니므로 vts로 취급(방어).
    this.mode = mode;
    this.creds = creds;
    if (mode === 'real') {
      this.baseUrl = PROD_BASE;
      this.throttleMs = THROTTLE_REAL_MS;
    } else {
      this.baseUrl = VTS_BASE;
      this.throttleMs = THROTTLE_VTS_MS;
    }
  }

  private get tokenCacheKey(): string {
    return `kis.token.${this.mode}`;
  }

  // ───────────────────────── 쓰로틀(직렬 큐) ─────────────────────────

  /** 모든 외부 호출을 직렬화하고 호출 간격을 강제한다. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const wait = this.throttleMs - (Date.now() - this.lastCallAt);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      try {
        return await task();
      } finally {
        this.lastCallAt = Date.now();
      }
    });
    // 큐 체인은 거부를 흡수해 다음 호출이 막히지 않도록 한다.
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  // ───────────────────────── 토큰 ─────────────────────────

  /** 유효한 액세스 토큰 반환(캐시 → 갱신 순). */
  async getAccessToken(): Promise<string> {
    const now = Date.now();

    // 메모리 캐시
    if (this.tokenMem && this.tokenMem.expiresAt - TOKEN_REFRESH_LEAD_MS > now) {
      return this.tokenMem.accessToken;
    }

    // 디스크 캐시
    if (!this.tokenMem) {
      const disk = await getJSON<CachedToken | null>(this.tokenCacheKey, null);
      if (disk) {
        this.tokenMem = disk;
        if (disk.expiresAt - TOKEN_REFRESH_LEAD_MS > now) {
          return disk.accessToken;
        }
      }
    }

    // 갱신(중복 발급 방지)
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
      const json = (await res.json()) as KisTokenResponse & { error_description?: string };
      if (!json.access_token) {
        throw new KisApiError(
          json.error_description ?? '토큰 발급에 실패했습니다.',
          'TOKEN_ISSUE',
        );
      }
      const expiresInMs = (json.expires_in ?? 86400) * 1000;
      const cached: CachedToken = {
        accessToken: json.access_token,
        expiresAt: Date.now() + expiresInMs,
      };
      this.tokenMem = cached;
      await setJSON(this.tokenCacheKey, cached);
      return cached.accessToken;
    } catch (err) {
      // 1분 1회 제한 등으로 발급 실패 시 만료 전 캐시 토큰으로 폴백.
      if (this.tokenMem && this.tokenMem.expiresAt > Date.now()) {
        return this.tokenMem.accessToken;
      }
      throw err;
    }
  }

  // ───────────────────────── hashkey ─────────────────────────

  /** 주문 바디에 대한 hashkey 발급. */
  async getHashkey(body: Record<string, unknown>): Promise<string> {
    const res = await this.enqueue(() =>
      fetch(`${this.baseUrl}/uapi/hashkey`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          appkey: this.creds.appKey,
          appsecret: this.creds.appSecret,
        },
        body: JSON.stringify(body),
      }),
    );
    const json = (await res.json()) as KisHashkeyResponse;
    return json.HASH;
  }

  // ───────────────────────── 공통 헤더 ─────────────────────────

  private async commonHeaders(trId: string, extra?: RequestHeaders): Promise<RequestHeaders> {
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

  // ───────────────────────── GET / POST ─────────────────────────

  /** 조회(GET). 쿼리스트링 직렬화 + rt_cd 검사. */
  async get<T extends KisBaseResponse>(
    path: string,
    trId: string,
    params: Record<string, string>,
  ): Promise<T> {
    const qs = new URLSearchParams(params).toString();
    const headers = await this.commonHeaders(trId);
    const res = await this.enqueue(() =>
      fetch(`${this.baseUrl}${path}?${qs}`, { method: 'GET', headers }),
    );
    const json = (await res.json()) as T;
    this.assertOk(json);
    return json;
  }

  /** 주문(POST). hashkey 발급 후 헤더 포함 + rt_cd 검사. */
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
