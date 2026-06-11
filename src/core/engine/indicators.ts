/**
 * 기술적 지표 — 순수 함수. 외부 의존성 없음.
 * 입력 시계열은 항상 과거→현재 순(오래된 값이 index 0)으로 가정한다.
 */

/**
 * 단순이동평균(SMA).
 * values 마지막 period개의 평균을 반환. 데이터 부족 시 null.
 */
export function sma(values: number[], period: number): number | null {
  if (period <= 0 || values.length < period) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) {
    sum += values[i];
  }
  return sum / period;
}

/**
 * RSI (Wilder 방식, 0~100).
 * 첫 period 구간은 단순평균으로 시드한 뒤 이후 구간을 지수평활(Wilder smoothing)한다.
 * 데이터 부족(< period+1) 시 null. 평균하락이 0이면 100 반환.
 */
export function rsi(closes: number[], period: number): number | null {
  if (period <= 0 || closes.length < period + 1) return null;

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
