/**
 * 홈 대시보드 — 세타리오 앱 메인 화면
 * 소유: 화면 담당 Sonnet #1
 */
import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, Spacing, Type, Radius, Shadow } from '@/constants/theme';
import {
  Screen,
  Card,
  Chip,
  AmountText,
  ListRow,
  SectionHeader,
  EmptyState,
  Button,
} from '@/components/ds';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { useEngineStore } from '@/core/store/useEngineStore';
import { useTradeStore } from '@/core/store/useTradeStore';
import { MarketMode, Holding, Trade } from '@/core/types';
import { formatKRW, formatSignedKRW, formatPct, formatTime } from '@/core/utils/format';

// ─── 모드 칩 ────────────────────────────────────────────────────────────────

function ModeChip({ mode }: { mode: MarketMode }) {
  if (mode === 'sim') {
    return <Chip label="시뮬레이션" tone="green" size="sm" />;
  }
  if (mode === 'vts') {
    return <Chip label="모의투자" tone="navy" size="sm" />;
  }
  return <Chip label="실전투자" tone="red" size="sm" />;
}

// ─── 헤더 ────────────────────────────────────────────────────────────────────

function HomeHeader({ mode }: { mode: MarketMode }) {
  return (
    <View style={styles.header}>
      <Text style={styles.logoText}>Setario</Text>
      <ModeChip mode={mode} />
    </View>
  );
}

// ─── 총자산 히어로 카드 ───────────────────────────────────────────────────────

interface HeroCardProps {
  totalAsset: number;
  unrealizedPnl: number;
  unrealizedPnlRate: number;
  cash: number;
  stockValue: number;
}

function HeroCard({
  totalAsset,
  unrealizedPnl,
  unrealizedPnlRate,
  cash,
  stockValue,
}: HeroCardProps) {
  return (
    <View style={styles.heroCard}>
      <Text style={styles.heroLabel}>총자산</Text>
      <AmountText value={totalAsset} format="krw" size="xl" style={styles.heroAmount} />

      {/* 평가손익 / 수익률 */}
      <View style={styles.heroRow}>
        <AmountText
          value={unrealizedPnl}
          format="signedKrw"
          size="sm"
          colorBySign
        />
        <Text style={styles.heroDivider}> · </Text>
        <AmountText
          value={unrealizedPnlRate}
          format="pct"
          size="sm"
          colorBySign
        />
      </View>

      {/* 하단 구분 행 */}
      <View style={styles.heroBottomRow}>
        <View style={styles.heroBottomItem}>
          <Text style={styles.heroBottomLabel}>현금</Text>
          <Text style={styles.heroBottomValue}>{formatKRW(cash)}</Text>
        </View>
        <View style={styles.heroBottomSeparator} />
        <View style={styles.heroBottomItem}>
          <Text style={styles.heroBottomLabel}>주식평가</Text>
          <Text style={styles.heroBottomValue}>{formatKRW(stockValue)}</Text>
        </View>
      </View>
    </View>
  );
}

// ─── 상태 점 (running = 그린 펄스) ─────────────────────────────────────────

function StatusDot({ running }: { running: boolean }) {
  // useState 지연 초기화로 Animated.Value를 한 번만 생성하고 안정적으로 유지.
  const [pulse] = useState(() => new Animated.Value(1));

  React.useEffect(() => {
    if (!running) {
      pulse.setValue(1);
      return;
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.6, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [running, pulse]);

  const dotColor = running ? Colors.brand.primary : Colors.text.assistive;

  return (
    <View style={styles.dotWrap}>
      {running && (
        <Animated.View
          style={[
            styles.dotPulse,
            { transform: [{ scale: pulse }] },
          ]}
        />
      )}
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
    </View>
  );
}

// ─── 자동매매 상태 카드 ───────────────────────────────────────────────────────

interface EngineCardProps {
  running: boolean;
  killSwitch: boolean;
  todayOrderCount: number;
  todayRealizedPnl: number;
  onToggle: () => void;
  onCardPress: () => void;
}

function EngineCard({
  running,
  killSwitch,
  todayOrderCount,
  todayRealizedPnl,
  onToggle,
  onCardPress,
}: EngineCardProps) {
  const statusLabel = running ? '자동매매 가동 중' : '자동매매 정지됨';
  const pnlText = formatSignedKRW(todayRealizedPnl);

  return (
    <Card onPress={onCardPress} style={styles.engineCard}>
      <View style={styles.engineRow}>
        {/* 좌측: 상태 정보 */}
        <View style={styles.engineLeft}>
          <View style={styles.engineStatusRow}>
            <StatusDot running={running} />
            <Text style={styles.engineStatus}>{statusLabel}</Text>
          </View>
          <Text style={styles.engineSub}>
            오늘 {todayOrderCount}회 주문 · 실현손익 {pnlText}
          </Text>
          {killSwitch && (
            <Chip label="킬스위치 ON" tone="red" size="sm" style={styles.killChip} />
          )}
        </View>

        {/* 우측: 버튼 */}
        <Button
          label={running ? '정지' : '시작'}
          variant={running ? 'ghost' : 'primary'}
          size="sm"
          disabled={killSwitch}
          onPress={onToggle}
        />
      </View>
    </Card>
  );
}

// ─── 보유종목 행 ──────────────────────────────────────────────────────────────

function HoldingRow({ holding }: { holding: Holding }) {
  const evalAmount = holding.qty * holding.currentPrice;
  const investedAmount = holding.qty * holding.avgPrice;
  const pnl = evalAmount - investedAmount;
  const pnlRate = investedAmount > 0 ? (pnl / investedAmount) * 100 : 0;

  return (
    <ListRow
      title={holding.name}
      subtitle={`${holding.qty.toLocaleString()}주 · 평단 ${formatKRW(holding.avgPrice)}`}
      right={
        <View style={styles.holdingRight}>
          <AmountText value={evalAmount} format="krw" size="sm" />
          <AmountText
            value={pnlRate}
            format="pct"
            size="sm"
            colorBySign
            style={styles.holdingPct}
          />
        </View>
      }
    />
  );
}

// ─── 최근 자동 체결 행 ────────────────────────────────────────────────────────

function TradeRow({ trade }: { trade: Trade }) {
  const sideLabel = trade.side === 'buy' ? '매수' : '매도';
  const sideTone = trade.side === 'buy' ? 'red' : 'blue';

  return (
    <ListRow
      title={trade.name}
      subtitle={`${trade.qty.toLocaleString()}주 @ ${formatKRW(trade.price)} · ${formatTime(trade.executedAt)}`}
      leading={<Chip label={sideLabel} tone={sideTone} size="sm" />}
    />
  );
}

// ─── 메인 화면 ────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();

  const { balance, quotes, loading, refresh } = usePortfolioStore();
  const { mode } = useSettingsStore();
  const { status, start, stop } = useEngineStore();
  const { trades } = useTradeStore();
  const { safety } = useSettingsStore();

  const hydrated = useSettingsStore((s) => s.hydrated);

  // 진입 시 + 새로고침
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const handleRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);

  const handleEngineToggle = useCallback(() => {
    if (status.running) {
      stop();
    } else {
      void start();
    }
  }, [status.running, start, stop]);

  // ── 포트폴리오 계산 ──
  const cash = balance?.cash ?? 0;
  const holdings = balance?.holdings ?? [];

  const stockValue = holdings.reduce((sum, h) => {
    const q = quotes[h.code];
    const price = q?.price ?? h.currentPrice;
    return sum + h.qty * price;
  }, 0);

  const totalAsset = cash + stockValue;

  // 미실현 손익 (현재 평가 - 매입 원가)
  const investedTotal = holdings.reduce((sum, h) => sum + h.qty * h.avgPrice, 0);
  const unrealizedPnl = stockValue - investedTotal;
  const unrealizedPnlRate = investedTotal > 0 ? (unrealizedPnl / investedTotal) * 100 : 0;

  // 최근 자동 체결 3건
  const recentAutoTrades = trades.filter((t) => t.source === 'auto').slice(0, 3);

  // hydration 전 로딩
  if (!hydrated) {
    return (
      <Screen bg={Colors.bg.base}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>불러오는 중...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      refreshing={loading}
      onRefresh={handleRefresh}
      bg={Colors.bg.surface}
      padded={false}
    >
      <View style={styles.pageWrapper}>
        {/* 1. 헤더 */}
        <HomeHeader mode={mode} />

        {/* 2. 총자산 히어로 카드 */}
        <HeroCard
          totalAsset={totalAsset}
          unrealizedPnl={unrealizedPnl}
          unrealizedPnlRate={unrealizedPnlRate}
          cash={cash}
          stockValue={stockValue}
        />

        {/* 3. 자동매매 상태 카드 */}
        <EngineCard
          running={status.running}
          killSwitch={safety.killSwitch}
          todayOrderCount={status.todayOrderCount}
          todayRealizedPnl={status.todayRealizedPnl}
          onToggle={handleEngineToggle}
          onCardPress={() => router.push('/strategy')}
        />

        {/* 4. 보유종목 */}
        <View style={styles.section}>
          <SectionHeader
            title="보유종목"
            actionLabel="전체보기"
            onAction={() => router.push('/market')}
          />
          {holdings.length === 0 ? (
            <EmptyState
              icon="bar-chart-outline"
              title="아직 보유한 종목이 없어요"
            />
          ) : (
            <Card padding={0} style={styles.listCard}>
              {holdings.slice(0, 5).map((h) => {
                const q = quotes[h.code];
                const currentPrice = q?.price ?? h.currentPrice;
                const enriched = { ...h, currentPrice };
                return (
                  <HoldingRow key={h.code} holding={enriched} />
                );
              })}
            </Card>
          )}
        </View>

        {/* 5. 최근 자동 체결 */}
        <View style={[styles.section, styles.sectionLast]}>
          <SectionHeader title="최근 자동 체결" />
          {recentAutoTrades.length === 0 ? (
            <View style={styles.emptyTrade}>
              <Text style={styles.emptyTradeText}>자동 체결 내역이 없어요</Text>
            </View>
          ) : (
            <Card padding={0} style={styles.listCard}>
              {recentAutoTrades.map((t) => (
                <TradeRow key={t.id} trade={t} />
              ))}
            </Card>
          )}
        </View>
      </View>
    </Screen>
  );
}

// ─── 스타일 ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  pageWrapper: {
    paddingHorizontal: Spacing.page,
    paddingBottom: Spacing.xxl,
  },

  // 로딩
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    ...Type.body2,
    color: Colors.text.assistive,
  },

  // 헤더
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  logoText: {
    ...Type.h1,
    color: Colors.brand.primary,
  },

  // 히어로 카드
  heroCard: {
    backgroundColor: Colors.brand.tint,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    marginBottom: Spacing.md,
    ...Shadow,
  },
  heroLabel: {
    ...Type.label1,
    color: Colors.brand.dark,
    marginBottom: Spacing.xs,
  },
  heroAmount: {
    marginBottom: Spacing.xs,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  heroDivider: {
    ...Type.label1,
    color: Colors.text.assistive,
  },
  heroBottomRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.brand.primary + '40',
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  heroBottomItem: {
    flex: 1,
    gap: 2,
  },
  heroBottomLabel: {
    ...Type.caption1,
    color: Colors.brand.dark,
  },
  heroBottomValue: {
    ...Type.label1,
    color: Colors.text.title,
  },
  heroBottomSeparator: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: Colors.brand.primary + '40',
    alignSelf: 'stretch',
  },

  // 엔진 카드
  engineCard: {
    marginBottom: Spacing.md,
  },
  engineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  engineLeft: {
    flex: 1,
    marginRight: Spacing.md,
    gap: 4,
  },
  engineStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  engineStatus: {
    ...Type.body1,
    color: Colors.text.title,
  },
  engineSub: {
    ...Type.label2,
    color: Colors.text.alternative,
  },
  killChip: {
    marginTop: 4,
  },

  // 상태 점
  dotWrap: {
    width: 10,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    position: 'absolute',
  },
  dotPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.brand.tint,
    position: 'absolute',
  },

  // 섹션
  section: {
    marginTop: Spacing.sm,
  },
  sectionLast: {
    marginBottom: 0,
  },

  // 리스트 카드
  listCard: {
    overflow: 'hidden',
    paddingHorizontal: Spacing.lg,
  },

  // 보유종목 우측
  holdingRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  holdingPct: {
    // AmountText sm 크기로 위임
  },

  // 빈 자동 체결
  emptyTrade: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  emptyTradeText: {
    ...Type.label2,
    color: Colors.text.assistive,
  },
});
