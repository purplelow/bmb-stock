/**
 * 읽기 전용 스모크 테스트 — 실전(real) 도메인 연결 검증.
 * 토큰 발급 → 현재가 조회 → 잔고 조회만 수행한다. 주문 코드는 없다.
 * 실행: npm run smoke
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { KisBroker } from './kis.js';

function loadDotEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = readFileSync(resolve(process.cwd(), '.env'), 'utf8');
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const i = t.indexOf('=');
    if (i < 0) continue;
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return out;
}

async function main(): Promise<void> {
  const env = loadDotEnv();
  const { KIS_APP_KEY, KIS_APP_SECRET, KIS_ACCOUNT_NO } = env;
  if (!KIS_APP_KEY || !KIS_APP_SECRET || !KIS_ACCOUNT_NO) {
    console.error('.env에 KIS_APP_KEY / KIS_APP_SECRET / KIS_ACCOUNT_NO가 필요합니다.');
    process.exit(1);
  }

  console.log('── 읽기 전용 스모크 테스트 (실전 도메인, 주문 없음) ──');

  const broker = new KisBroker('real', {
    appKey: KIS_APP_KEY,
    appSecret: KIS_APP_SECRET,
    accountNo: KIS_ACCOUNT_NO,
    accountProductCode: env.KIS_ACCOUNT_PRODUCT_CODE || '01',
  });

  console.log('[1/3] 접근토큰 발급 + 현재가 조회 (삼성전자 005930)...');
  const quote = await broker.getQuote('005930');
  console.log(
    `  ✓ 현재가 ${quote.price.toLocaleString('ko-KR')}원 · 전일대비 ${quote.change.toLocaleString('ko-KR')}원 (${quote.changeRate}%)`,
  );

  console.log('[2/3] 일봉 조회 (최근 5개)...');
  const candles = await broker.getDailyCandles('005930', 5);
  console.log(`  ✓ ${candles.length}건 수신 (최근일 ${candles[candles.length - 1]?.date ?? '-'})`);

  console.log('[3/3] 계좌 잔고 조회...');
  const bal = await broker.getBalance();
  console.log(`  ✓ 주문가능 현금 ${bal.cash.toLocaleString('ko-KR')}원 · 보유종목 ${bal.holdings.length}건`);
  for (const h of bal.holdings.slice(0, 5)) {
    console.log(`    - ${h.name} ${h.qty}주 @ 평단 ${h.avgPrice.toLocaleString('ko-KR')}원`);
  }

  console.log('── 성공: 실전 API 인증·시세·잔고 모두 정상 ──');
}

main().catch((err) => {
  console.error('스모크 테스트 실패:', err instanceof Error ? err.message : err);
  process.exit(1);
});
