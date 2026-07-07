/**
 * 홈 대시보드 — 세타리오 앱 메인 화면
 * 소유: 화면 담당 Sonnet #1
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, Spacing, Type, Radius } from '@/constants/theme';
import {
  Screen,
  Card,
  Chip,
  AmountText,
  ListRow,
  SectionHeader,
  EmptyState,
  Button,
  ModeBanner,
  StatCard,
  StockAvatar,
  Sparkline,
} from '@/components/ds';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { useEngineStore } from '@/core/store/useEngineStore';
import { useTradeStore } from '@/core/store/useTradeStore';
import { useStrategyStore } from '@/core/store/useStrategyStore';
import { getBroker } from '@/core/broker';
import { Holding, Trade } from '@/core/types';
import { formatKRW, formatSignedKRW, formatCompactKRW, formatTime } from '@/core/utils/format';

// ─── 인사 헤더 ────────────────────────────────────────────────────────────────

// 시장 추세 스파크라인 캐시(모듈 스코프 — 탭 재진입 시 재요청 방지)
const TREND_CACHE_MS = 5 * 60 * 1000;
let trendCache: { at: number; data: number[] } | null = null;

function getGreeting(hour: number): string {
  if (hour >= 5 && hour < 11) return '좋은 아침이에요 ☀️';
  if (hour >= 11 && hour < 17) return '좋은 하루예요 👋';
  if (hour >= 17 && hour < 22) return '오늘도 수고했어요 🌆';
  return '편안한 밤이에요 🌙';
}

function GreetingHeader() {
  const greeting = getGreeting(new Date().getHours());
  return (
    <View style={styles.header}>
      <Text style={styles.logoText}>Setario</Text>
      <Text style={styles.greeting}>{greeting}</Text>
      <Text style={styles.greetingSub}>오늘의 포트폴리오를 확인하세요</Text>
    </View>
  );
}

// ─── 총자산 히어로 카드 ───────────────────────────────────────────────────────

interface HeroCardProps {
  totalAsset: number;
  todayPnl: number;
  todayPnlRate: number;
  trendData: number[];
}

function HeroCard({ totalAsset, todayPnl, todayPnlRate, trendData }: HeroCardProps) {
  return (
    <Card glow variant="glass" padding={Spacing.xl} style={styles.heroCard}>
      <View style={styles.heroRowMain}>
        <View style={styles.heroLeft}>
          <Text style={styles.heroLabel}>총자산</Text>
          <AmountText value={totalAsset} format="krw" size="xl" style={styles.heroAmount} />
          <View style={styles.heroPnlRow}>
            <Text style={styles.heroPnlLabel}>오늘 손익 </Text>
            <AmountText value={todayPnlRate} format="pct" size="sm" colorBySign />
            <Text style={styles.heroPnlLabel}> </Text>
            <AmountText value={todayPnl} format="signedKrw" size="sm" colorBySign />
          </View>
        </View>
        <View style={styles.heroRight}>
          <Sparkline data={trendData} width={110} height={40} />
          <Text style={styles.heroSparkLabel}>시장 추세(삼성전자)</Text>
        </View>
      </View>
    </Card>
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
          pill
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
      leading={<StockAvatar name={holding.name} code={holding.code} size={40} />}
      title={holding.name}
      subtitle={`${holding.qty.toLocaleString()}주 · 평단 ${formatKRW(holding.avgPrice)}`}
      right={
        <View style={styles.holdingRight}>
          <AmountText value={evalAmount} format="krw" size="sm" />
          <View style={styles.holdingMarkerRow}>
            <Text style={[styles.holdingMarker, { color: pnlRate >= 0 ? Colors.trade.buy : Colors.trade.sell }]}>
              {pnlRate >= 0 ? '▲' : '▼'}
            </Text>
            <AmountText
              value={pnlRate}
              format="pct"
              size="sm"
              colorBySign
              style={styles.holdingPct}
            />
          </View>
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
      leading={<StockAvatar name={trade.name} code={trade.code} size={40} />}
      title={trade.name}
      subtitle={`${trade.qty.toLocaleString()}주 @ ${formatKRW(trade.price)} · ${formatTime(trade.executedAt)}`}
      right={<Chip label={sideLabel} tone={sideTone} size="sm" />}
    />
  );
}

// ─── 메인 화면 ────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter();

  const { balance, quotes, loading, refresh } = usePortfolioStore();
  const { safety } = useSettingsStore();
  const { status, start, stop } = useEngineStore();
  const { trades } = useTradeStore();
  const { strategies } = useStrategyStore();

  const hydrated = useSettingsStore((s) => s.hydrated);

  const [trendData, setTrendData] = useState<number[]>([]);

  // 진입 시 + 새로고침
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  // 마운트 시 1회: 시장 추세용 삼성전자 일봉 로드(실패 무시).
  // 탭 재진입마다 재요청하지 않도록 모듈 캐시(TTL 5분) 사용 — KIS 한도 보호.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (trendCache && Date.now() - trendCache.at < TREND_CACHE_MS) {
        setTrendData(trendCache.data);
        return;
      }
      try {
        const candles = await getBroker().getDailyCandles('005930', 30);
        if (candles.length > 0) {
          const data = candles.map((c) => c.close);
          trendCache = { at: Date.now(), data };
          if (!cancelled) setTrendData(data);
        }
      } catch {
        // 로드 실패는 무시 — 스파크라인 빈 상태로 유지.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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

  // 미실현 손익 (현재 평가 - 매입 원가) — 히어로 카드의 '오늘 손익' 자리에 표기
  const investedTotal = holdings.reduce((sum, h) => sum + h.qty * h.avgPrice, 0);
  const unrealizedPnl = stockValue - investedTotal;
  const unrealizedPnlRate = investedTotal > 0 ? (unrealizedPnl / investedTotal) * 100 : 0;

  // 활성 전략 수
  const activeStrategyCount = strategies.filter((s) => s.enabled).length;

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
      aurora
      refreshing={loading}
      onRefresh={handleRefresh}
      bg={Colors.bg.surface}
      padded={false}
    >
      {/* 0. 최상단 풀폭 모드 배너 */}
      <ModeBanner />

      <View style={styles.pageWrapper}>
        {/* 1. 인사 헤더 */}
        <GreetingHeader />

        {/* 2. 총자산 히어로 카드 */}
        <HeroCard
          totalAsset={totalAsset}
          todayPnl={unrealizedPnl}
          todayPnlRate={unrealizedPnlRate}
          trendData={trendData}
        />

        {/* 3. 스탯 카드 3분할 */}
        <View style={styles.statRow}>
          <StatCard label="현금" value={formatCompactKRW(cash)} />
          <StatCard
            label="평가손익"
            value={formatCompactKRW(unrealizedPnl)}
            tone={unrealizedPnl >= 0 ? 'buy' : 'sell'}
          />
          <StatCard
            label="활성 전략"
            value={`${activeStrategyCount}개`}
            sub={status.running ? '가동 중' : undefined}
            tone="brand"
          />
        </View>

        {/* 4. 자동매매 상태 카드 */}
        <EngineCard
          running={status.running}
          killSwitch={safety.killSwitch}
          todayOrderCount={status.todayOrderCount}
          todayRealizedPnl={status.todayRealizedPnl}
          onToggle={handleEngineToggle}
          onCardPress={() => router.push('/strategy')}
        />

        {/* 5. 보유종목 */}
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
              description="관심 종목을 담고 자동매매를 시작해보세요"
              actionLabel="종목 둘러보기"
              onAction={() => router.push('/market')}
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

        {/* 6. 최근 자동 체결 */}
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

  // 인사 헤더
  header: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: 2,
  },
  logoText: {
    ...Type.caption1,
    color: Colors.brand.primary,
    marginBottom: Spacing.xs,
  },
  greeting: {
    ...Type.h1,
    color: Colors.text.title,
  },
  greetingSub: {
    ...Type.label2,
    color: Colors.text.alternative,
  },

  // 히어로 카드
  heroCard: {
    marginBottom: Spacing.md,
    borderRadius: Radius.xxl,
  },
  heroRowMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  heroLeft: {
    flex: 1,
  },
  heroLabel: {
    ...Type.label1,
    color: Colors.text.alternative,
    marginBottom: Spacing.xs,
  },
  heroAmount: {
    marginBottom: Spacing.sm,
    fontVariant: ['tabular-nums'],
    // 1억원(13자)도 스파크라인 옆 한 줄에 들어가도록 xl(28) 대신 24로 보정.
    fontSize: 24,
    lineHeight: 32,
  },
  heroPnlRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroPnlLabel: {
    ...Type.label2,
    color: Colors.text.alternative,
  },
  heroRight: {
    alignItems: 'center',
    marginLeft: Spacing.md,
  },
  heroSparkLabel: {
    ...Type.caption1,
    color: Colors.text.assistive,
    marginTop: Spacing.xs,
  },

  // 스탯 카드 3분할
  statRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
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
  holdingMarkerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  holdingMarker: {
    ...Type.caption1,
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
