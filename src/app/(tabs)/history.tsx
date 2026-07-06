import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  SectionList,
  SectionListData,
  SectionListRenderItem,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';

import { Colors, Type, Spacing, Radius, Shadow } from '@/constants/theme';
import { Screen, Card, Chip, AmountText, EmptyState, StockAvatar } from '@/components/ds';
import { useTradeStore } from '@/core/store';
import { Trade } from '@/core/types';
import { formatQty, groupByDate } from '@/core/utils/format';

// ─── 날짜 라벨 헬퍼 ────────────────────────────────────────────────────────────

function getDateLabel(epochMs: number): string {
  const now = new Date();
  const target = new Date(epochMs);

  const toMidnight = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const diffDays = Math.round(
    (toMidnight(now) - toMidnight(target)) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return '오늘';
  if (diffDays === 1) return '어제';
  return `${target.getMonth() + 1}월 ${target.getDate()}일`;
}

// ─── 소스 필터 타입 ────────────────────────────────────────────────────────────

type SourceFilter = 'all' | 'auto' | 'manual';

const FILTER_OPTIONS: { key: SourceFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'auto', label: '자동' },
  { key: 'manual', label: '수동' },
];

// ─── 이번 달 집계 ─────────────────────────────────────────────────────────────

function calcMonthSummary(trades: Trade[]): {
  totalPnl: number;
  tradeCount: number;
} {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let totalPnl = 0;
  let tradeCount = 0;

  for (const t of trades) {
    if (t.executedAt < monthStart) continue;
    tradeCount++;
    if (t.side === 'sell' && t.realizedPnl !== undefined) {
      totalPnl += t.realizedPnl;
    }
  }

  return { totalPnl, tradeCount };
}

// ─── 개별 거래 행 컴포넌트 ────────────────────────────────────────────────────

interface TradeRowProps {
  trade: Trade;
}

const TradeRow = React.memo(function TradeRow({ trade }: TradeRowProps) {
  const isBuy = trade.side === 'buy';
  const chipTone = isBuy ? 'red' : 'blue';
  const chipLabel = isBuy ? '매수' : '매도';

  const subText = `${formatQty(trade.qty)} @ ${trade.price.toLocaleString('ko-KR')}원`;

  const pnl = trade.realizedPnl;
  const pnlMarker = pnl !== undefined ? (pnl > 0 ? '▲ ' : pnl < 0 ? '▼ ' : '') : '';

  return (
    <View style={styles.tradeRow}>
      <StockAvatar name={trade.name} code={trade.code} size={36} />

      {/* 왼쪽 영역 */}
      <View style={styles.tradeLeft}>
        <View style={styles.tradeTopLine}>
          <Chip label={chipLabel} tone={chipTone} size="sm" style={styles.sideChip} />
          <Text style={styles.tradeName} numberOfLines={1}>
            {trade.name}
          </Text>
        </View>
        {trade.strategyId ? (
          <Chip label="전략" tone="green" size="sm" />
        ) : null}
        <Text style={styles.tradeSub}>{subText}</Text>
      </View>

      {/* 오른쪽 영역 */}
      <View style={styles.tradeRight}>
        <AmountText value={trade.amount} format="krw" size="sm" style={styles.tabularNum} />
        {trade.side === 'sell' && pnl !== undefined ? (
          <View style={styles.pnlRow}>
            <Text style={[styles.pnlMarker, { color: pnl > 0 ? Colors.trade.buy : pnl < 0 ? Colors.trade.sell : Colors.text.alternative }]}>
              {pnlMarker}
            </Text>
            <AmountText
              value={pnl}
              format="signedKrw"
              size="sm"
              colorBySign
              style={styles.tabularNum}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
});

// ─── 섹션 구조 ────────────────────────────────────────────────────────────────

interface TradeSection {
  title: string;
  data: Trade[];
}

// ─── 메인 화면 ────────────────────────────────────────────────────────────────

export default function HistoryScreen() {
  const { hydrated, trades } = useTradeStore();
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  // 필터 적용
  const filtered = useMemo<Trade[]>(() => {
    if (sourceFilter === 'all') return trades;
    return trades.filter((t) => t.source === sourceFilter);
  }, [trades, sourceFilter]);

  // 이번 달 요약 (필터 무관하게 전체 기준)
  const { totalPnl, tradeCount } = useMemo(() => calcMonthSummary(trades), [trades]);

  // 날짜별 섹션 그룹핑.
  // groupByDate는 항목이 1개 이상인 그룹만 생성하므로 items[0]은 항상 존재한다.
  const sections = useMemo<TradeSection[]>(() => {
    const groups = groupByDate(filtered, (t) => t.executedAt);
    return groups.map((g) => ({
      title: getDateLabel(g.items[0].executedAt),
      data: g.items,
    }));
  }, [filtered]);

  // SectionList에 안정된 함수 참조를 넘겨 불필요한 행 리렌더 방지
  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionListData<Trade, TradeSection> }) => (
      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionHeaderText}>{section.title}</Text>
      </View>
    ),
    [],
  );

  const renderItem = useCallback<SectionListRenderItem<Trade, TradeSection>>(
    ({ item, index, section }) => (
      <View
        style={[
          styles.tradeCardWrap,
          index === 0 && styles.tradeCardFirst,
          index === section.data.length - 1 && styles.tradeCardLast,
        ]}
      >
        <TradeRow trade={item} />
        {index < section.data.length - 1 ? (
          <View style={styles.separator} />
        ) : null}
      </View>
    ),
    [],
  );

  if (!hydrated) {
    return (
      <Screen>
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.brand.primary} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false} bg={Colors.bg.surface}>
      <SectionList<Trade, TradeSection>
        sections={sections as SectionListData<Trade, TradeSection>[]}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {/* 페이지 제목 */}
            <Text style={styles.pageTitle}>기록</Text>

            {/* 이번 달 요약 카드 */}
            <Card style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>이번 달 실현손익</Text>
              <AmountText
                value={totalPnl}
                format="signedKrw"
                size="lg"
                colorBySign
                style={styles.summaryAmount}
              />
              <View style={styles.summaryDivider} />
              <Text style={styles.summaryCountLabel}>
                이번 달 거래{' '}
                <Text style={styles.summaryCountValue}>
                  {tradeCount.toLocaleString('ko-KR')}건
                </Text>
              </Text>
            </Card>

            {/* 소스 필터 칩 행 */}
            <View style={styles.filterRow}>
              {FILTER_OPTIONS.map((opt) => {
                const active = sourceFilter === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setSourceFilter(opt.key)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text
                      style={[styles.filterChipText, active && styles.filterChipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="아직 거래 기록이 없어요"
            description="매수/매도를 하면 여기에 기록이 쌓입니다"
          />
        }
        renderSectionHeader={renderSectionHeader}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
      />
    </Screen>
  );
}

// ─── 스타일 ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  listContent: {
    paddingBottom: Spacing.xxl,
  },

  // ── 리스트 헤더 영역 ──
  listHeader: {
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.bg.surface,
  },

  pageTitle: {
    ...Type.h1,
    color: Colors.text.title,
    marginBottom: Spacing.lg,
  },

  // ── 요약 카드 ──
  summaryCard: {
    marginBottom: Spacing.lg,
    backgroundColor: Colors.bg.base,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    ...Shadow,
  },

  summaryLabel: {
    ...Type.label2,
    color: Colors.text.alternative,
    marginBottom: Spacing.xs,
  },

  summaryAmount: {
    marginBottom: Spacing.md,
    fontVariant: ['tabular-nums'],
  },

  summaryDivider: {
    height: 1,
    backgroundColor: Colors.border.light,
    marginBottom: Spacing.md,
  },

  summaryCountLabel: {
    ...Type.label2,
    color: Colors.text.alternative,
  },

  summaryCountValue: {
    ...Type.label2,
    color: Colors.text.primary,
  },

  // ── 필터 칩 행 ──
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },

  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    backgroundColor: Colors.bg.surfaceDeep,
  },

  filterChipActive: {
    backgroundColor: Colors.brand.tint,
  },

  filterChipText: {
    ...Type.label2,
    color: Colors.text.alternative,
  },

  filterChipTextActive: {
    color: Colors.brand.primary,
  },

  // ── 섹션 헤더 ──
  sectionHeaderWrap: {
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.bg.surface,
  },

  sectionHeaderText: {
    ...Type.label1,
    color: Colors.text.alternative,
  },

  // ── 거래 카드 래퍼 ──
  tradeCardWrap: {
    marginHorizontal: Spacing.page,
    backgroundColor: Colors.bg.base,
    ...Shadow,
  },

  tradeCardFirst: {
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
  },

  tradeCardLast: {
    borderBottomLeftRadius: Radius.lg,
    borderBottomRightRadius: Radius.lg,
  },

  separator: {
    height: 1,
    backgroundColor: Colors.border.light,
    marginHorizontal: Spacing.lg,
  },

  // ── 거래 행 ──
  tradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },

  tradeLeft: {
    flex: 1,
    gap: 2,
  },

  tradeTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },

  sideChip: {
    flexShrink: 0,
  },

  tradeName: {
    ...Type.label1,
    color: Colors.text.primary,
    flexShrink: 1,
  },

  tradeSub: {
    ...Type.caption1,
    color: Colors.text.assistive,
  },

  tradeRight: {
    alignItems: 'flex-end',
    gap: 2,
  },

  pnlText: {
    marginTop: 2,
  },

  pnlRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  pnlMarker: {
    ...Type.label1,
    fontVariant: ['tabular-nums'],
  },

  tabularNum: {
    fontVariant: ['tabular-nums'],
  },
});
