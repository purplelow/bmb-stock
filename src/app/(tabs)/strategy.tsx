import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Colors, Type, Spacing, Radius, Shadow } from '@/constants/theme';
import {
  Screen,
  Card,
  Chip,
  AmountText,
  EmptyState,
  Button,
  toast,
} from '@/components/ds';
import { useEngineStore } from '@/core/store/useEngineStore';
import { useStrategyStore } from '@/core/store/useStrategyStore';
import { StrategyConfig, StrategyType } from '@/core/types';
import { formatKRW, formatSignedKRW } from '@/core/utils/format';

// ─── 전략 타입 레이블 및 파라미터 요약 ───────────────────────────────────────

function strategyTypeLabel(type: StrategyType): string {
  switch (type) {
    case 'golden_cross':
      return '골든크로스';
    case 'rsi':
      return 'RSI';
    case 'target_band':
      return '목표가 밴드';
    case 'trailing_stop':
      return '트레일링 스탑';
  }
}

function strategyChipTone(type: StrategyType): 'green' | 'blue' | 'red' | 'default' {
  switch (type) {
    case 'golden_cross':
      return 'green';
    case 'rsi':
      return 'blue';
    case 'target_band':
      return 'red';
    case 'trailing_stop':
      return 'default';
  }
}

function strategyParamSummary(strategy: StrategyConfig): string {
  const { type, params } = strategy;
  switch (type) {
    case 'golden_cross': {
      const p = params as { shortPeriod: number; longPeriod: number };
      return `SMA ${p.shortPeriod}/${p.longPeriod}`;
    }
    case 'rsi': {
      const p = params as { period: number; buyBelow: number; sellAbove: number };
      return `RSI ${p.period} · ${p.buyBelow}↓ 매수 ${p.sellAbove}↑ 매도`;
    }
    case 'target_band': {
      const p = params as { buyBelowPrice: number; targetPrice: number; stopLossPrice: number };
      return `매수 ${formatKRW(p.buyBelowPrice)} / 목표 ${formatKRW(p.targetPrice)} / 손절 ${formatKRW(p.stopLossPrice)}`;
    }
    case 'trailing_stop': {
      const p = params as { trailPct: number; activateAbovePct: number };
      return `활성화 +${p.activateAbovePct}% · 추적 ${p.trailPct}%`;
    }
  }
}

// ─── 엔진 컨트롤 카드 ─────────────────────────────────────────────────────────

function EngineControlCard() {
  const { status, start, stop, tickNow } = useEngineStore();
  const [tickLoading, setTickLoading] = useState(false);

  const handleToggle = async () => {
    if (status.running) {
      stop();
      toast.info('자동매매를 정지했어요');
    } else {
      await start();
      if (useEngineStore.getState().status.running) {
        toast.success('자동매매를 시작했어요');
      }
    }
  };

  // 지금 1회 실행: 결과(체결/조건미충족/오류)를 토스트로 즉시 피드백.
  const handleTickNow = async () => {
    setTickLoading(true);
    const before = useEngineStore.getState().status;
    try {
      await tickNow();
      const after = useEngineStore.getState().status;
      const orders = after.todayOrderCount - before.todayOrderCount;
      if (after.lastError && after.lastError !== before.lastError) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        toast.error(after.lastError);
      } else if (orders > 0) {
        const pnl = after.todayRealizedPnl - before.todayRealizedPnl;
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        toast.success(
          `${orders}건 체결${pnl !== 0 ? ` · 손익 ${formatSignedKRW(pnl)}` : ''}`,
        );
      } else {
        toast.info('지금은 매매 조건을 만족하는 전략이 없어요');
      }
    } finally {
      setTickLoading(false);
    }
  };

  return (
    <Card glow={status.running} style={styles.engineCard}>
      {/* 상태 행 */}
      <View style={styles.engineStatusRow}>
        <View style={styles.engineStatusLeft}>
          <View
            style={[
              styles.statusDot,
              status.running && styles.statusDotOn,
              { backgroundColor: status.running ? Colors.brand.primary : Colors.border.strong },
            ]}
          />
          <Text style={[Type.body1, { color: Colors.text.title }]}>
            {status.running ? '자동매매 실행 중' : '자동매매 대기'}
          </Text>
        </View>
        {status.lastTickAt ? (
          <Text style={[Type.caption1, { color: Colors.text.assistive }]}>
            마지막 틱: {new Date(status.lastTickAt).toLocaleTimeString('ko-KR')}
          </Text>
        ) : null}
      </View>

      {/* 오늘 통계 */}
      <View style={styles.engineStats}>
        <View style={styles.engineStatItem}>
          <Text style={[Type.caption1, { color: Colors.text.alternative }]}>오늘 주문</Text>
          <Text style={[Type.body1, { color: Colors.text.title }]}>
            {status.todayOrderCount}건
          </Text>
        </View>
        <View style={styles.engineStatDivider} />
        <View style={styles.engineStatItem}>
          <Text style={[Type.caption1, { color: Colors.text.alternative }]}>오늘 실현손익</Text>
          <AmountText
            value={status.todayRealizedPnl}
            format="signedKrw"
            size="md"
            colorBySign
          />
        </View>
      </View>

      {/* 경고 */}
      {status.lastError ? (
        <View style={styles.errorRow}>
          <Text style={[Type.caption1, { color: Colors.status.danger }]}>
            오류: {status.lastError}
          </Text>
        </View>
      ) : null}

      {/* 버튼 */}
      <View style={styles.engineButtons}>
        <Button
          label={status.running ? '자동매매 정지' : '자동매매 시작'}
          variant={status.running ? 'danger' : 'primary'}
          size="md"
          fullWidth
          pill
          onPress={handleToggle}
          style={styles.engineMainBtn}
        />
        <Button
          label="지금 1회 실행"
          variant="secondary"
          size="md"
          fullWidth
          pill
          loading={tickLoading}
          disabled={tickLoading}
          onPress={handleTickNow}
          style={styles.engineTickBtn}
        />
        <Text style={styles.tickHint}>
          주기를 기다리지 않고 전략을 지금 한 번 평가합니다
        </Text>
      </View>
    </Card>
  );
}

// ─── 전략 카드 ─────────────────────────────────────────────────────────────────

interface StrategyCardProps {
  strategy: StrategyConfig;
  onPress: () => void;
  onToggle: () => void;
}

function StrategyCard({ strategy, onPress, onToggle }: StrategyCardProps) {
  return (
    <Card
      onPress={onPress}
      style={StyleSheet.flatten([
        styles.strategyCard,
        !strategy.enabled && styles.strategyCardOff,
      ])}
    >
      {/* 상단: 종목명 + 타입 칩 + 스위치 */}
      <View style={styles.strategyHeader}>
        <View style={styles.strategyTitleRow}>
          <Text style={[Type.body2, { color: Colors.text.title, flex: 1 }]} numberOfLines={1}>
            {strategy.stockName}
          </Text>
          <Chip
            label={strategyTypeLabel(strategy.type)}
            tone={strategyChipTone(strategy.type)}
            size="sm"
            style={styles.typeChip}
          />
        </View>
        <Switch
          value={strategy.enabled}
          onValueChange={onToggle}
          trackColor={{ false: Colors.border.strong, true: Colors.brand.primary }}
          thumbColor={Colors.text.white}
          ios_backgroundColor={Colors.border.strong}
          style={styles.strategySwitch}
        />
      </View>

      {/* 파라미터 요약 */}
      <Text style={[Type.caption1, { color: Colors.text.alternative, marginTop: 4 }]} numberOfLines={1}>
        {strategyParamSummary(strategy)}
      </Text>

      {/* 하단: 예산·수량·손익 */}
      <View style={styles.strategyFooter}>
        <View style={styles.strategyFooterItem}>
          <Text style={[Type.caption1, { color: Colors.text.assistive }]}>예산</Text>
          <Text style={[Type.label2, { color: Colors.text.secondary }]}>
            {formatKRW(strategy.budget)}
          </Text>
        </View>
        <View style={styles.strategyFooterItem}>
          <Text style={[Type.caption1, { color: Colors.text.assistive }]}>1회 수량</Text>
          <Text style={[Type.label2, { color: Colors.text.secondary }]}>
            {strategy.orderQty}주
          </Text>
        </View>
        <View style={styles.strategyFooterItem}>
          <Text style={[Type.caption1, { color: Colors.text.assistive }]}>누적 손익</Text>
          <AmountText
            value={strategy.realizedPnl}
            format="signedKrw"
            size="sm"
            colorBySign
          />
        </View>
      </View>
    </Card>
  );
}

// ─── 메인 화면 ────────────────────────────────────────────────────────────────

export default function StrategyScreen() {
  const router = useRouter();
  const { strategies, hydrated, toggleStrategy } = useStrategyStore();

  if (!hydrated) {
    return (
      <Screen padded={false} bg={Colors.bg.base}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={Colors.brand.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} aurora bg={Colors.bg.base}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Text style={[Type.h1, { color: Colors.text.title }]}>자동매매</Text>
        <Pressable
          onPress={() => router.push('/strategy/edit')}
          hitSlop={12}
        >
          <Text style={[Type.body3, { color: Colors.brand.primary }]}>+ 새 전략</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 엔진 컨트롤 */}
        <EngineControlCard />

        {/* 전략 목록 */}
        {strategies.length === 0 ? (
          <EmptyState
            icon="flash-outline"
            title="전략을 만들어 자동매매를 시작해보세요"
            actionLabel="새 전략 만들기"
            onAction={() => router.push('/strategy/edit')}
            pill
          />
        ) : (
          <View style={styles.strategyList}>
            <Text style={[Type.label1, { color: Colors.text.alternative, marginBottom: Spacing.sm }]}>
              전략 목록 ({strategies.length}개)
            </Text>
            {strategies.map((strategy) => (
              <StrategyCard
                key={strategy.id}
                strategy={strategy}
                onPress={() => router.push({ pathname: '/strategy/edit', params: { id: strategy.id } })}
                onToggle={() => toggleStrategy(strategy.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    // 배경 없음 — 오로라가 헤더 뒤로 자연스럽게 이어지도록(홈과 동일).
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl * 2,
    gap: Spacing.lg,
  },
  // 엔진 카드
  engineCard: {
    gap: Spacing.md,
  },
  engineStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  engineStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusDotOn: {
    // 실행 중 강조 — 브랜드색 글로우
    shadowColor: Colors.brand.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 5,
  },
  engineStats: {
    flexDirection: 'row',
    backgroundColor: Colors.bg.surface,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  engineStatItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  engineStatDivider: {
    width: 1,
    backgroundColor: Colors.border.base,
    marginVertical: 4,
  },
  errorRow: {
    backgroundColor: Colors.status.danger + '1A',
    borderRadius: Radius.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  engineButtons: {
    gap: Spacing.sm,
  },
  engineMainBtn: {},
  engineTickBtn: {},
  tickHint: {
    ...Type.caption1,
    color: Colors.text.assistive,
    textAlign: 'center',
    marginTop: 2,
  },
  // 전략 목록
  strategyList: {
    gap: Spacing.sm,
  },
  strategyCard: {
    gap: Spacing.xs,
    borderRadius: Radius.xl,
  },
  strategyCardOff: {
    // 비활성 전략은 흐리게 — 활성/비활성 구분을 시각적으로 강조
    opacity: 0.55,
  },
  strategyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  strategyTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginRight: Spacing.sm,
  },
  typeChip: {
    flexShrink: 0,
  },
  strategySwitch: {
    flexShrink: 0,
  },
  strategyFooter: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border.light,
  },
  strategyFooterItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
});
