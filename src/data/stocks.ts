import { StockInfo } from '@/core/types';

/**
 * 국내 주요 종목 마스터. 시뮬레이션 모드의 거래 대상이며,
 * KIS 연동 모드에서는 검색 편의용 목록으로 쓰인다.
 * KOSPI 40개 + KOSDAQ 10개 = 총 50개
 */
export const STOCKS: StockInfo[] = [
  // ──────────────────────── KOSPI (40개) ────────────────────────
  // 반도체
  { code: '005930', name: '삼성전자', market: 'KOSPI', sector: '반도체' },
  { code: '000660', name: 'SK하이닉스', market: 'KOSPI', sector: '반도체' },
  // 에너지·화학
  { code: '051910', name: 'LG화학', market: 'KOSPI', sector: '화학' },
  { code: '006400', name: '삼성SDI', market: 'KOSPI', sector: '화학' },
  { code: '010950', name: 'S-Oil', market: 'KOSPI', sector: '석유화학' },
  { code: '096770', name: 'SK이노베이션', market: 'KOSPI', sector: '에너지' },
  // 정유·가스
  { code: '015760', name: '한국전력', market: 'KOSPI', sector: '전력' },
  // 자동차
  { code: '005380', name: '현대차', market: 'KOSPI', sector: '자동차' },
  { code: '000270', name: '기아', market: 'KOSPI', sector: '자동차' },
  // 철강·소재
  { code: '005490', name: 'POSCO홀딩스', market: 'KOSPI', sector: '철강' },
  { code: '010130', name: '고려아연', market: 'KOSPI', sector: '비철금속' },
  // 조선·해양
  { code: '009540', name: 'HD한국조선해양', market: 'KOSPI', sector: '조선' },
  { code: '329180', name: 'HD현대중공업', market: 'KOSPI', sector: '조선' },
  { code: '042660', name: '한화오션', market: 'KOSPI', sector: '조선' },
  { code: '011200', name: 'HMM', market: 'KOSPI', sector: '해운' },
  // 전자·전기
  { code: '009150', name: '삼성전기', market: 'KOSPI', sector: '전자' },
  { code: '018260', name: '삼성에스디에스', market: 'KOSPI', sector: 'IT' },
  { code: '066570', name: 'LG전자', market: 'KOSPI', sector: '전자' },
  // 통신
  { code: '017670', name: 'SK텔레콤', market: 'KOSPI', sector: '통신' },
  { code: '030200', name: 'KT', market: 'KOSPI', sector: '통신' },
  { code: '032640', name: 'LG유플러스', market: 'KOSPI', sector: '통신' },
  // 금융
  { code: '105560', name: 'KB금융', market: 'KOSPI', sector: '금융' },
  { code: '055550', name: '신한지주', market: 'KOSPI', sector: '금융' },
  { code: '086790', name: '하나금융지주', market: 'KOSPI', sector: '금융' },
  { code: '316140', name: '우리금융지주', market: 'KOSPI', sector: '금융' },
  { code: '032830', name: '삼성생명', market: 'KOSPI', sector: '보험' },
  // 소비재·유통
  { code: '028260', name: '삼성물산', market: 'KOSPI', sector: '종합상사' },
  // 인터넷·IT
  { code: '035420', name: 'NAVER', market: 'KOSPI', sector: '인터넷' },
  { code: '035720', name: '카카오', market: 'KOSPI', sector: '인터넷' },
  { code: '036570', name: '엔씨소프트', market: 'KOSPI', sector: '게임' },
  { code: '251270', name: '넷마블', market: 'KOSPI', sector: '게임' },
  { code: '259960', name: '크래프톤', market: 'KOSPI', sector: '게임' },
  { code: '352820', name: '하이브', market: 'KOSPI', sector: '엔터' },
  // 방위·산업
  { code: '012450', name: '한화에어로스페이스', market: 'KOSPI', sector: '방위' },
  // 바이오
  { code: '068270', name: '셀트리온', market: 'KOSPI', sector: '바이오' },
  { code: '207940', name: '삼성바이오로직스', market: 'KOSPI', sector: '바이오' },
  // 신에너지
  { code: '373220', name: 'LG에너지솔루션', market: 'KOSPI', sector: '배터리' },
  // 물류·운송
  { code: '086280', name: '현대글로비스', market: 'KOSPI', sector: '물류' },
  // 광고·미디어
  { code: '003550', name: 'LG', market: 'KOSPI', sector: '전자·화학' },
  { code: '034020', name: '두산에너빌리티', market: 'KOSPI', sector: '에너지' },

  // ──────────────────────── KOSDAQ (10개) ────────────────────────
  { code: '247540', name: '에코프로비엠', market: 'KOSDAQ', sector: '배터리' },
  { code: '086520', name: '에코프로', market: 'KOSDAQ', sector: '배터리' },
  { code: '196170', name: '알테오젠', market: 'KOSDAQ', sector: '바이오' },
  { code: '028300', name: 'HLB', market: 'KOSDAQ', sector: '바이오' },
  { code: '035900', name: 'JYP Ent.', market: 'KOSDAQ', sector: '엔터' },
  { code: '041510', name: '에스엠', market: 'KOSDAQ', sector: '엔터' },
  { code: '263750', name: '펄어비스', market: 'KOSDAQ', sector: '게임' },
  { code: '293490', name: '카카오게임즈', market: 'KOSDAQ', sector: '게임' },
  { code: '058470', name: '리노공업', market: 'KOSDAQ', sector: '소재' },
  { code: '357780', name: '솔브레인', market: 'KOSDAQ', sector: '소재' },
];

export const STOCK_MAP: Record<string, StockInfo> = Object.fromEntries(
  STOCKS.map((s) => [s.code, s]),
);

export function findStock(code: string): StockInfo | undefined {
  return STOCK_MAP[code];
}
