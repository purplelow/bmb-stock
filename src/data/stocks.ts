import { StockInfo } from '@/core/types';

/**
 * 국내 주요 종목 마스터. 시뮬레이션 모드의 거래 대상이며,
 * KIS 연동 모드에서는 검색 편의용 목록으로 쓰인다.
 */
export const STOCKS: StockInfo[] = [
  { code: '005930', name: '삼성전자', market: 'KOSPI', sector: '반도체' },
  { code: '000660', name: 'SK하이닉스', market: 'KOSPI', sector: '반도체' },
  { code: '035420', name: 'NAVER', market: 'KOSPI', sector: '인터넷' },
];

export const STOCK_MAP: Record<string, StockInfo> = Object.fromEntries(
  STOCKS.map((s) => [s.code, s]),
);

export function findStock(code: string): StockInfo | undefined {
  return STOCK_MAP[code];
}
