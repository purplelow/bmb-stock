/**
 * 기술적 지표 — 순수 함수. 외부 의존성 없음.
 * 입력 시계열은 항상 과거→현재 순(오래된 값이 index 0)으로 가정한다.
 */

/**
 * 입력 시계열 정합 검사 — 모든 값이 유한한 양수여야 한다.
 * NaN·Infinity·0·음수가 섞이면 지표가 조용히 오염되어(비교가 전부 false)
 * 신호가 영구 hold로 죽으므로, 부적합 시 명시적으로 null을 반환하게 한다.
 */
function isValidSeries(values: number[]): boolean {
  return values.every((v) => Number.isFinite(v) && v > 0);
}

/**
 * 단순이동평균(SMA).
 * values 마지막 period개의 평균을 반환. 데이터 부족·데이터 이상 시 null.
 */
export function sma(values: number[], period: number): number | null {
  if (period <= 0 || values.length < period) return null;
  if (!isValidSeries(values)) return null; // 데이터 이상 — NaN 전파 방지
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) {
    sum += values[i];
  }
  return sum / period;
}

/**
 * RSI (Wilder 방식, 0~100).
 * 첫 period 구간은 단순평균으로 시드한 뒤 이후 구간을 지수평활(Wilder smoothing)한다.
 * 데이터 부족(< period+1)·데이터 이상 시 null. 평균하락이 0이면 100 반환.
 */
export function rsi(closes: number[], period: number): number | null {
  if (period <= 0 || closes.length < period + 1) return null;
  if (!isValidSeries(closes)) return null; // 데이터 이상 — NaN 전파 방지

  // 1) 초기 period 구간 평균 상승폭/하락폭
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  // 2) 이후 구간 Wilder 평활
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff >= 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
