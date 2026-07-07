/**
 * KIS OpenAPI 저수준 클라이언트 — fetch 기반.
 * - 토큰: SecureStore('kis.token.'+mode) 캐싱, 만료 1시간 전 갱신.
 *   1분 1회 발급 제한을 고려해 발급 실패 시 캐시 토큰으로 폴백.
 * - hashkey: 주문 POST 위변조 방지 서명 발급.
 * - 쓰로틀: 직렬 큐로 호출 간격 보장(모의 350ms / 실전 60ms).
 * - rt_cd !== '0' 이면 msg1을 담아 KisApiError throw.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { KisCredentials, MarketMode } from '@/core/types';
import { removeItem } from '@/core/storage';
import {
  KisBaseResponse,
  KisHashkeyResponse,
  KisTokenResponse,
} from '@/core/broker/kis/types';

const PROD_BASE = 'https://openapi.koreainvestment.com:9443';
const VTS_BASE = 'https://openapivts.koreainvestment.com:29443';

const TOKEN_REFRESH_LEAD_MS = 60 * 60 * 1000; // 만료 1시간 전 갱신
// 실측 한도(문서보다 빡빡함): 실전 60ms·모의 350ms에서도 EGW00201 발생 → 보수적으로.
const THROTTLE_REAL_MS = 350; // 실전 호출 간격
const THROTTLE_VTS_MS = 600; // 모의 호출 간격
// 초당 한도 초과(EGW00201) 시 재시도
const RATE_LIMIT_RETRIES = 2;
const RATE_LIMIT_BACKOFF_MS = 800;
// 토큰 발급 실패 시 회로차단 지속 시간(ms) — 이 동안 모든 KIS 호출을 즉시 거부.
const CIRCUIT_OPEN_MS = 30_000;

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

  // 회로차단기: 토큰 발급이 실패하면 이 시각까지 KIS 호출을 전면 차단한다.
  // 키 오류/한도 초과 시 화면들이 종목마다 토큰 발급을 재시도해 폭주하는 것을 막는다.
  private circuitOpenUntil = 0;
  private lastCircuitReason = '';

  // 직렬 호출 큐: 마지막 호출 시각 기준으로 간격 확보
  private queue: Promise<unknown> = Promise.resolve();
  private lastCallAt = 0;

  constructor(mode: MarketMode, creds: KisCredentials) {
    // 'sim'은 KIS 클라이언트 대상이 아니므로 vts로 취급(방어).
    this.mode = mode;
    this.creds = creds;
    const isReal = mode === 'real';
    // 웹은 CORS 때문에 KIS 직접 호출 불가 → 개발 서버의 프록시 경유(metro.config.js).
    // 네이티브는 KIS 도메인 직접 호출.
    if (Platform.OS === 'web') {
      this.baseUrl = `/kis-proxy/${isReal ? 'real' : 'vts'}`;
    } else {
      this.baseUrl = isReal ? PROD_BASE : VTS_BASE;
    }
    this.throttleMs = isReal ? THROTTLE_REAL_MS : THROTTLE_VTS_MS;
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

    // 메모리 캐시(유효한 토큰이 있으면 회로 상태와 무관하게 사용)
    if (this.tokenMem && this.tokenMem.expiresAt - TOKEN_REFRESH_LEAD_MS > now) {
      return this.tokenMem.accessToken;
    }

    // 회로차단: 최근 발급 실패로 차단 중이면 네트워크 호출 없이 즉시 거부.
    if (now < this.circuitOpenUntil) {
      throw new KisApiError(
        this.lastCircuitReason || 'KIS 연동 일시 중단(잠시 후 다시 시도)',
        'CIRCUIT_OPEN',
      );
    }

    // 디스크 캐시(SecureStore)
    if (!this.tokenMem) {
      // 과거 버전이 AsyncStorage에 평문 저장한 토큰이 있다면 제거(마이그레이션).
      void removeItem(this.tokenCacheKey);
      const disk = await this.readTokenCache();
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
        // error_description은 자격증명 관련 정보가 섞일 수 있어 사용자 메시지에 싣지 않는다.
        if (__DEV__ && json.error_description) {
          console.warn('[KisClient] 토큰 발급 실패:', json.error_description);
        }
        throw new KisApiError('토큰 발급에 실패했습니다.', 'TOKEN_ISSUE');
      }
      const expiresInMs = (json.expires_in ?? 86400) * 1000;
      const cached: CachedToken = {
        accessToken: json.access_token,
        expiresAt: Date.now() + expiresInMs,
      };
      this.tokenMem = cached;
      await this.writeTokenCache(cached);
      return cached.accessToken;
    } catch (err) {
      // 1분 1회 제한 등으로 발급 실패 시 만료 전 캐시 토큰으로 폴백.
      if (this.tokenMem && this.tokenMem.expiresAt > Date.now()) {
        return this.tokenMem.accessToken;
      }
      // 폴백할 토큰도 없으면 회로 차단 — 이후 호출은 CIRCUIT_OPEN_MS 동안 즉시 거부되어
      // 종목별 재시도로 인한 토큰 발급 폭주를 막는다.
      this.circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
      this.lastCircuitReason =
        err instanceof KisApiError ? err.message : '토큰 발급에 실패했습니다.';
      throw err;
    }
  }

  /**
   * 토큰 캐시 읽기. 없거나 파싱 실패 시 null.
   * 웹은 SecureStore 미지원 → localStorage 폴백(재발급 남발로 1분 1회 제한에
   * 걸리는 것을 방지. 웹에서는 모의 키만 쓰는 전제).
   */
  private async readTokenCache(): Promise<CachedToken | null> {
    try {
      const raw =
        Platform.OS === 'web'
          ? window.localStorage.getItem(this.tokenCacheKey)
          : await SecureStore.getItemAsync(this.tokenCacheKey);
      if (raw == null) return null;
      return JSON.parse(raw) as CachedToken;
    } catch {
      return null;
    }
  }

  /** 토큰 캐시 저장. 실패해도 메모리 캐시로 동작하므로 무시. */
  private async writeTokenCache(cached: CachedToken): Promise<void> {
    try {
      const raw = JSON.stringify(cached);
      if (Platform.OS === 'web') {
        window.localStorage.setItem(this.tokenCacheKey, raw);
        return;
      }
      await SecureStore.setItemAsync(this.tokenCacheKey, raw);
    } catch {
      // 저장 실패는 치명적이지 않음 — 다음 실행 시 재발급.
    }
  }

  // ───────────────────────── hashkey ─────────────────────────

  /** 주문 바디에 대한 hashkey 발급. */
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

  /** 조회(GET). 쿼리스트링 직렬화 + rt_cd 검사. extraHeaders로 tr_cont 등 전달. */
  async get<T extends KisBaseResponse>(
    path: string,
    trId: string,
    params: Record<string, string>,
    extraHeaders?: RequestHeaders,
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
