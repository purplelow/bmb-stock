/**
 * 영속 상태 저장 — JSON 파일 기반.
 * - state.json: 전략별 실투입 현금·trailing peak·당일 실현손익·기준 날짜.
 * - trades.jsonl: 체결 1건당 1줄 append(JSON Lines).
 * 원자적 쓰기(tmp→rename)로 크래시 시 파일 손상 방지.
 */
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  mkdirSync,
  renameSync,
} from 'node:fs';
import { join } from 'node:path';

import type { Trade } from '@/core/types';
import { SERVER_ROOT } from './config.js';

const DATA_DIR = join(SERVER_ROOT, 'data');
const STATE_PATH = join(DATA_DIR, 'state.json');
const TRADES_PATH = join(DATA_DIR, 'trades.jsonl');
/** 킬스위치 파일 — 존재하면 모든 자동 주문 중단. */
export const KILL_PATH = join(DATA_DIR, 'KILL');

/** 영속 상태 스키마. 금액은 전부 정수(원). */
export interface PersistedState {
  /** 통계 기준 날짜(KST) YYYY-MM-DD. 자정 롤오버 판단용. */
  day: string;
  /** 당일 자동매매 실현손익(원). */
  todayRealizedPnl: number;
  /** 당일 자동 주문 횟수. */
  todayOrderCount: number;
  /** 전략별 누적 실투입 현금(수수료 포함). budget 차감 기준. */
  investedCash: Record<string, number>;
  /** 전략별 trailing_stop 고점. */
  peaks: Record<string, number>;
}

function ensureDataDir(): void {
  mkdirSync(DATA_DIR, { recursive: true });
}

/** 임의 문자열을 원자적으로 파일에 쓴다(tmp→rename). */
function atomicWrite(path: string, content: string): void {
  ensureDataDir();
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, content);
  renameSync(tmp, path);
}

function emptyState(day: string): PersistedState {
  return {
    day,
    todayRealizedPnl: 0,
    todayOrderCount: 0,
    investedCash: {},
    peaks: {},
  };
}

/** state.json 로드. 없거나 손상 시 빈 상태로 초기화. */
export function loadState(day: string): PersistedState {
  let raw: string;
  try {
    raw = readFileSync(STATE_PATH, 'utf8');
  } catch {
    return emptyState(day);
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      day: typeof parsed.day === 'string' ? parsed.day : day,
      todayRealizedPnl:
        typeof parsed.todayRealizedPnl === 'number' ? parsed.todayRealizedPnl : 0,
      todayOrderCount:
        typeof parsed.todayOrderCount === 'number' ? parsed.todayOrderCount : 0,
      investedCash:
        parsed.investedCash && typeof parsed.investedCash === 'object'
          ? (parsed.investedCash as Record<string, number>)
          : {},
      peaks:
        parsed.peaks && typeof parsed.peaks === 'object'
          ? (parsed.peaks as Record<string, number>)
          : {},
    };
  } catch {
    return emptyState(day);
  }
}

/** state.json 원자적 저장. */
export function saveState(state: PersistedState): void {
  atomicWrite(STATE_PATH, JSON.stringify(state, null, 2));
}

/** 체결 1건을 trades.jsonl에 append. */
export function appendTrade(trade: Trade): void {
  ensureDataDir();
  appendFileSync(TRADES_PATH, JSON.stringify(trade) + '\n');
}
