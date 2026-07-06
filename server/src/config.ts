/**
 * 설정 로딩·검증 — 의존성 최소화를 위해 dotenv 없이 .env를 직접 파싱한다.
 * KIS 자격증명/안전장치/전략(strategies.json)/휴장일(holidays.json)을 읽어
 * 검증하고, 실패 시 명확한 한국어 메시지로 프로세스를 종료(exit 1)한다.
 *
 * 실전(real) 모드는 CONFIRM_REAL === 'I-UNDERSTAND-REAL-MONEY'를 요구하여
 * 실계좌 오발사를 원천 차단한다.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { KisCredentials, StrategyConfig, StrategyType } from '@/core/types';

/**
 * 서버 루트(= server/). .env, config/, data/, logs/의 기준 경로.
 * import.meta.url 기준으로 잡으면 dev(src/)와 build(dist/server/src/)에서
 * '..' 깊이가 달라져 dist/server를 가리키는 버그가 생긴다. dev(tsx)·check·
 * start(launchd WorkingDirectory=server)·build 모두 cwd가 server/이므로
 * process.cwd()를 단일 기준으로 사용한다.
 */
export const SERVER_ROOT = process.cwd();

export interface AppConfig {
  mode: 'vts' | 'real';
  creds: KisCredentials;
  tickIntervalSec: number;
  dailyLossLimit: number;
  maxOrderAmount: number;
  telegram: { botToken: string; chatId: string } | null;
  notifyMacos: boolean;
  strategies: StrategyConfig[];
  /** KRX 휴장일 (YYYY-MM-DD). */
  holidays: Set<string>;
}

/** 검증 실패를 사용자용 한국어 메시지와 함께 전달. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

// ───────────────────────── .env 파싱 ─────────────────────────

/** KEY=VALUE 형식의 .env를 파싱. 따옴표/주석/빈 줄 처리. dotenv 미사용. */
function parseEnvFile(path: string): Record<string, string> {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    return {};
  }
  const out: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    // 양끝 따옴표 제거.
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key) out[key] = val;
  }
  return out;
}

/** .env 값이 있으면 우선, 없으면 실제 process.env 폴백(launchd 환경변수 대응). */
function envValue(fileEnv: Record<string, string>, key: string): string {
  const v = fileEnv[key];
  if (v != null && v !== '') return v;
  const p = process.env[key];
  return p != null ? p : '';
}

/** 정수 파싱 + 검증. 실패 시 ConfigError. */
function parseIntStrict(raw: string, name: string, min: number): number {
  if (!/^-?\d+$/.test(raw.trim())) {
    throw new ConfigError(`${name} 값이 정수가 아닙니다: "${raw}"`);
  }
  const n = Number.parseInt(raw, 10);
  if (!Number.isSafeInteger(n) || n < min) {
    throw new ConfigError(`${name} 값은 ${min} 이상의 정수여야 합니다 (현재: ${raw}).`);
  }
  return n;
}

// ───────────────────────── 전략 검증 ─────────────────────────

const STRATEGY_TYPES: StrategyType[] = [
  'golden_cross',
  'rsi',
  'target_band',
  'trailing_stop',
];

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** 전략별 params 형태 검증(엔진에 부정확한 params가 흘러들지 않도록). */
function validateParams(type: StrategyType, params: unknown, label: string): void {
  const p = params as Record<string, unknown>;
  if (p == null || typeof p !== 'object') {
    throw new ConfigError(`${label}: params 객체가 없습니다.`);
  }
  const req = (keys: string[]) => {
    for (const k of keys) {
      if (!isFiniteNumber(p[k])) {
        throw new ConfigError(`${label}: params.${k}가 유효한 숫자가 아닙니다.`);
      }
    }
  };
  switch (type) {
    case 'golden_cross':
      req(['shortPeriod', 'longPeriod']);
      if ((p.shortPeriod as number) >= (p.longPeriod as number)) {
        throw new ConfigError(`${label}: shortPeriod는 longPeriod보다 작아야 합니다.`);
      }
      break;
    case 'rsi':
      req(['period', 'buyBelow', 'sellAbove']);
      break;
    case 'target_band':
      req(['buyBelowPrice', 'targetPrice', 'stopLossPrice']);
      break;
    case 'trailing_stop':
      req(['trailPct', 'activateAbovePct']);
      break;
  }
}

/** strategies.json 배열 검증 후 정규화된 StrategyConfig[] 반환. */
function validateStrategies(data: unknown): StrategyConfig[] {
  if (!Array.isArray(data)) {
    throw new ConfigError('strategies.json 최상위는 배열이어야 합니다.');
  }
  const ids = new Set<string>();
  const out: StrategyConfig[] = [];
  data.forEach((item, i) => {
    const s = item as Record<string, unknown>;
    const label = `strategies[${i}]`;
    if (typeof s.id !== 'string' || !s.id) {
      throw new ConfigError(`${label}: id(문자열)가 필요합니다.`);
    }
    if (ids.has(s.id)) {
      throw new ConfigError(`${label}: id "${s.id}"가 중복됩니다.`);
    }
    ids.add(s.id);
    if (typeof s.stockCode !== 'string' || !/^\d{6}$/.test(s.stockCode)) {
      throw new ConfigError(`${label}: stockCode는 6자리 숫자여야 합니다.`);
    }
    if (typeof s.type !== 'string' || !STRATEGY_TYPES.includes(s.type as StrategyType)) {
      throw new ConfigError(
        `${label}: type은 ${STRATEGY_TYPES.join('|')} 중 하나여야 합니다.`,
      );
    }
    if (!isFiniteNumber(s.budget) || (s.budget as number) < 0) {
      throw new ConfigError(`${label}: budget은 0 이상의 숫자여야 합니다.`);
    }
    if (!Number.isSafeInteger(s.orderQty) || (s.orderQty as number) <= 0) {
      throw new ConfigError(`${label}: orderQty는 1 이상의 정수여야 합니다.`);
    }
    validateParams(s.type as StrategyType, s.params, label);

    out.push({
      id: s.id,
      name: typeof s.name === 'string' && s.name ? s.name : s.id,
      stockCode: s.stockCode,
      stockName: typeof s.stockName === 'string' ? s.stockName : '',
      type: s.type as StrategyType,
      params: s.params as StrategyConfig['params'],
      budget: Math.round(s.budget as number),
      orderQty: s.orderQty as number,
      enabled: s.enabled !== false,
      createdAt: isFiniteNumber(s.createdAt) ? (s.createdAt as number) : Date.now(),
      lastRunAt: isFiniteNumber(s.lastRunAt) ? (s.lastRunAt as number) : undefined,
      realizedPnl: isFiniteNumber(s.realizedPnl) ? (s.realizedPnl as number) : 0,
    });
  });
  return out;
}

// ───────────────────────── JSON 로더 ─────────────────────────

function readJson(path: string, label: string): unknown {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    throw new ConfigError(
      `${label} 파일을 찾을 수 없습니다: ${path}\n` +
        `예시 파일을 복사해 작성하세요.`,
    );
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new ConfigError(
      `${label} JSON 파싱 실패: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/** holidays.json(선택) 로드. 없으면 빈 집합. */
function loadHolidays(path: string): Set<string> {
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch {
    return new Set(); // 휴장일 파일은 선택 사항
  }
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    throw new ConfigError(
      `holidays.json JSON 파싱 실패: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!Array.isArray(data)) {
    throw new ConfigError('holidays.json 최상위는 문자열 배열이어야 합니다.');
  }
  const set = new Set<string>();
  for (const d of data) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      throw new ConfigError(`holidays.json 항목은 YYYY-MM-DD 형식이어야 합니다: "${d}"`);
    }
    set.add(d);
  }
  return set;
}

// ───────────────────────── 메인 로더 ─────────────────────────

/**
 * 전체 설정을 로드·검증한다. 검증 실패 시 ConfigError를 throw.
 * (호출측 index.ts가 잡아 한국어 안내 후 exit 1.)
 */
export function loadConfig(): AppConfig {
  const envPath = join(SERVER_ROOT, '.env');
  const fileEnv = parseEnvFile(envPath);

  const modeRaw = envValue(fileEnv, 'KIS_MODE').toLowerCase() || 'vts';
  if (modeRaw !== 'vts' && modeRaw !== 'real') {
    throw new ConfigError(
      `KIS_MODE는 vts 또는 real이어야 합니다 (현재: "${modeRaw}"). ` +
        `.env가 없으면 .env.example을 복사해 작성하세요.`,
    );
  }
  const mode = modeRaw as 'vts' | 'real';

  // 모드별 키 세트(KIS_VTS_* / KIS_REAL_*)를 우선 사용하고,
  // 없으면 구버전 공용 키(KIS_APP_KEY 등)로 폴백한다.
  // → 실전·모의 키를 동시에 적재해두고 KIS_MODE 한 줄로 전환 가능.
  const P = mode === 'real' ? 'KIS_REAL_' : 'KIS_VTS_';
  const appKey = envValue(fileEnv, `${P}APP_KEY`) || envValue(fileEnv, 'KIS_APP_KEY');
  const appSecret = envValue(fileEnv, `${P}APP_SECRET`) || envValue(fileEnv, 'KIS_APP_SECRET');
  const accountNo = envValue(fileEnv, `${P}ACCOUNT_NO`) || envValue(fileEnv, 'KIS_ACCOUNT_NO');
  const productCode =
    envValue(fileEnv, `${P}ACCOUNT_PRODUCT_CODE`) ||
    envValue(fileEnv, 'KIS_ACCOUNT_PRODUCT_CODE') ||
    '01';

  const missing: string[] = [];
  if (!appKey) missing.push(`${P}APP_KEY`);
  if (!appSecret) missing.push(`${P}APP_SECRET`);
  if (!accountNo) missing.push(`${P}ACCOUNT_NO`);
  if (missing.length > 0) {
    throw new ConfigError(
      `필수 환경변수가 비어 있습니다: ${missing.join(', ')}\n` +
        `현재 KIS_MODE=${mode} — 해당 모드의 키 세트를 server/.env에 입력하세요.`,
    );
  }
  if (!/^\d{8}$/.test(accountNo)) {
    throw new ConfigError(
      `KIS_ACCOUNT_NO는 계좌번호 앞 8자리 숫자여야 합니다 (현재: "${accountNo}").`,
    );
  }

  // ★ 실전 오발사 방지: real이면 명시적 확인 문자열 요구.
  if (mode === 'real') {
    const confirm = envValue(fileEnv, 'CONFIRM_REAL');
    if (confirm !== 'I-UNDERSTAND-REAL-MONEY') {
      throw new ConfigError(
        '실전(real) 모드는 실계좌 실제 주문을 발생시킵니다.\n' +
          "기동하려면 .env에 CONFIRM_REAL=I-UNDERSTAND-REAL-MONEY 를 정확히 설정하세요.\n" +
          '먼저 KIS_MODE=vts(모의)로 충분히 검증할 것을 강력히 권장합니다.',
      );
    }
  }

  const tickIntervalSec = parseIntStrict(
    envValue(fileEnv, 'TICK_INTERVAL_SEC') || '60',
    'TICK_INTERVAL_SEC',
    5,
  );
  // 안전장치 한도도 모드별 오버라이드 지원(KIS_VTS_/KIS_REAL_ 접두어).
  // 모의는 가상 자금이라 넉넉히, 실전은 보수적 기본값을 각각 유지할 수 있다.
  const dailyLossLimit = parseIntStrict(
    envValue(fileEnv, `${P}DAILY_LOSS_LIMIT`) ||
      envValue(fileEnv, 'DAILY_LOSS_LIMIT') ||
      '50000',
    'DAILY_LOSS_LIMIT',
    0,
  );
  const maxOrderAmount = parseIntStrict(
    envValue(fileEnv, `${P}MAX_ORDER_AMOUNT`) ||
      envValue(fileEnv, 'MAX_ORDER_AMOUNT') ||
      '100000',
    'MAX_ORDER_AMOUNT',
    1,
  );

  const botToken = envValue(fileEnv, 'TELEGRAM_BOT_TOKEN');
  const chatId = envValue(fileEnv, 'TELEGRAM_CHAT_ID');
  const telegram = botToken && chatId ? { botToken, chatId } : null;

  const notifyMacos = envValue(fileEnv, 'NOTIFY_MACOS').toLowerCase() !== 'false';

  // 전략(필수) / 휴장일(선택) 로드.
  const strategiesPath = join(SERVER_ROOT, 'config', 'strategies.json');
  const strategies = validateStrategies(readJson(strategiesPath, 'config/strategies.json'));
  if (strategies.length === 0) {
    throw new ConfigError('config/strategies.json에 전략이 하나도 없습니다.');
  }

  const holidaysPath = join(SERVER_ROOT, 'config', 'holidays.json');
  const holidays = loadHolidays(holidaysPath);

  return {
    mode,
    creds: {
      appKey,
      appSecret,
      accountNo,
      accountProductCode: productCode,
    },
    tickIntervalSec,
    dailyLossLimit,
    maxOrderAmount,
    telegram,
    notifyMacos,
    strategies,
    holidays,
  };
}
