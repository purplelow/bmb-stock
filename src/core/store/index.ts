/**
 * 스토어 통합 re-export + hydrateAll().
 * 앱 부팅 시 hydrateAll()을 호출하면 모든 영속 스토어를 복원하고,
 * 저장된 모드/자격증명으로 활성 브로커를 구성한다.
 */
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { useStrategyStore } from '@/core/store/useStrategyStore';
import { useTradeStore } from '@/core/store/useTradeStore';

export { useSettingsStore } from '@/core/store/useSettingsStore';
export { usePortfolioStore } from '@/core/store/usePortfolioStore';
export { useStrategyStore } from '@/core/store/useStrategyStore';
export { useTradeStore } from '@/core/store/useTradeStore';
export { useEngineStore } from '@/core/store/useEngineStore';

/**
 * 모든 스토어 hydrate.
 * settings.hydrate()가 내부에서 configureBroker를 호출하므로
 * (저장된 모드/자격증명 반영) 별도 브로커 구성은 불필요하다.
 */
export async function hydrateAll(): Promise<void> {
  // settings를 먼저 복원해 브로커를 구성한 뒤 나머지를 병렬 복원.
  await useSettingsStore.getState().hydrate();
  await Promise.all([
    useStrategyStore.getState().hydrate(),
    useTradeStore.getState().hydrate(),
  ]);
}
