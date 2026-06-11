/**
 * 브로커 싱글턴 팩토리.
 * configureBroker(mode, creds?)로 모드 전환 시 인스턴스를 재생성하고,
 * getBroker()는 현재 활성 브로커를 반환한다.
 * - sim: SimBroker(자격증명 불필요)
 * - vts/real: KisBroker(자격증명 필요)
 */
import { Broker, KisCredentials, MarketMode } from '@/core/types';
import { SimBroker } from '@/core/broker/sim/simBroker';
import { KisBroker } from '@/core/broker/kis/kisBroker';

let current: Broker | null = null;

/**
 * 활성 브로커를 (재)구성한다.
 * mode가 바뀌거나 자격증명이 바뀌면 새 인스턴스를 만든다.
 */
export function configureBroker(mode: MarketMode, creds?: KisCredentials): Broker {
  if (mode === 'sim') {
    current = new SimBroker();
    return current;
  }
  if (!creds) {
    throw new Error('KIS 모드에는 자격증명이 필요합니다.');
  }
  current = new KisBroker(mode, creds);
  return current;
}

/** 현재 활성 브로커. 미구성 시 시뮬레이션 브로커로 초기화. */
export function getBroker(): Broker {
  if (!current) {
    current = new SimBroker();
  }
  return current;
}

export { SimBroker, resetSimulation } from '@/core/broker/sim/simBroker';
export { KisBroker } from '@/core/broker/kis/kisBroker';
export { KisClient, KisApiError } from '@/core/broker/kis/client';
