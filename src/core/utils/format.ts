/**
 * 세타리오 공통 포매팅 유틸리티
 */

/** 천단위 콤마 + '원' */
export function formatKRW(n: number): string {
  const abs = Math.abs(n);
  return abs.toLocaleString('ko-KR') + '원';
}

/** 부호 포함 금액 (예: +1,234,567원 / -500,000원) */
export function formatSignedKRW(n: number): string {
  if (n === 0) return '0원';
  const sign = n > 0 ? '+' : '-';
  return sign + Math.abs(n).toLocaleString('ko-KR') + '원';
}

/** 억/만 단위 압축 (예: '1.2억원', '3,450만원', '9,800원') */
export function formatCompactKRW(n: number): string {
  if (!Number.isFinite(n)) return '0원';
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';

  if (abs >= 1_0000_0000) {
    const eok = abs / 1_0000_0000;
    // 정수면 그대로, 아니면 소수 1자리(.0은 제거)
    const str = Number.isInteger(eok)
      ? eok.toLocaleString('ko-KR')
      : eok.toFixed(1).replace(/\.0$/, '');
    return sign + str + '억원';
  }
  if (abs >= 1_0000) {
    // 만 단위 반올림 후 콤마. (이전엔 toLocaleString 결과를 다시 Number()해 NaN 발생)
    const man = Math.round(abs / 1_0000);
    return sign + man.toLocaleString('ko-KR') + '만원';
  }
  return sign + Math.round(abs).toLocaleString('ko-KR') + '원';
}

/** 등락률 (예: '+1.25%', '-0.30%') */
export function formatPct(n: number, digits = 2, signed = true): string {
  const fixed = Math.abs(n).toFixed(digits);
  if (!signed) return fixed + '%';
  if (n === 0) return '0.' + '0'.repeat(digits) + '%';
  const sign = n > 0 ? '+' : '-';
  return sign + fixed + '%';
}

/** 수량 포매팅 (예: '1,000주') */
export function formatQty(n: number): string {
  return n.toLocaleString('ko-KR') + '주';
}

/** epoch ms → '6월 11일' */
export function formatDate(epochMs: number): string {
  const d = new Date(epochMs);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** epoch ms → 'HH:MM' */
export function formatTime(epochMs: number): string {
  const d = new Date(epochMs);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** epoch ms → '6월 11일 14:35' */
export function formatDateTime(epochMs: number): string {
  return `${formatDate(epochMs)} ${formatTime(epochMs)}`;
}

/** 날짜 레이블로 그룹핑 */
export function groupByDate<T>(
  items: T[],
  getEpoch: (item: T) => number,
): { dateLabel: string; items: T[] }[] {
  const map = new Map<string, T[]>();

  for (const item of items) {
    const label = formatDate(getEpoch(item));
    const existing = map.get(label);
    if (existing) {
      existing.push(item);
    } else {
      map.set(label, [item]);
    }
  }

  return Array.from(map.entries()).map(([dateLabel, groupItems]) => ({
    dateLabel,
    items: groupItems,
  }));
}
