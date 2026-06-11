/**
 * 시뮬레이션 모드 기준가 (원).
 * 실제 시세가 아니라 가상 매매의 시작점이다. 종목코드 → 기준가.
 */
export const SEED_PRICES: Record<string, number> = {
  '005930': 72000,
  '000660': 180000,
  '035420': 210000,
};

export const DEFAULT_SEED_PRICE = 50000;
