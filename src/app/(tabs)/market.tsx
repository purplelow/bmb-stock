/**
 * 종목 탭 — 전체 종목 목록, 검색, 시세 표시.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';

import { AmountText, Input, Screen, Segmented, Sparkline, StockAvatar } from '@/components/ds';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { STOCKS } from '@/data/stocks';
import { SEED_PRICES, DEFAULT_SEED_PRICE } from '@/data/seedPrices';
import { StockInfo } from '@/core/types';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { getBroker } from '@/core/broker';
import { formatPct } from '@/core/utils/format';

// 화면 진입 시 갱신할 상위 종목 수 (KIS 모의 한도 ~2건/초 — burst 최소화)
const INITIAL_QUOTE_COUNT = 10;
// lazy 갱신 배치 크기
const LAZY_BATCH_SIZE = 10;
// 스파크라인 lazy 로드 상한 (검색 결과 상위 N개만)
const SPARKLINE_LOAD_LIMIT = 15;

/** 예산 필터·정렬 기준가(정적 참조가). 행의 'N주' 표시는 실시간 시세를 쓴다. */
function refPrice(code: string): number {
  return SEED_PRICES[code] ?? DEFAULT_SEED_PRICE;
}

type MarketFilter = 'all' | 'KOSPI' | 'KOSDAQ';

const MARKET_FILTER_OPTIONS: { label: string; value: MarketFilter }[] = [
  { label: '전체', value: 'all' },
  { label: 'KOSPI', value: 'KOSPI' },
  { label: 'KOSDAQ', value: 'KOSDAQ' },
];

// 종목 코드 → 스파크라인 종가 배열 캐시(화면 생명주기 동안 유지, 실패 종목은 저장하지 않음)
const sparklineCache = new Map<string, number[]>();

interface MarketHeaderProps {
  search: string;
  onSearch: (v: string) => void;
  budget: string;
  onBudget: (v: string) => void;
  affordableOnly: boolean;
  onToggleAffordable: () => void;
  marketFilter: MarketFilter;
  onMarketFilter: (v: MarketFilter) => void;
}

function MarketHeader({
  search,
  onSearch,
  budget,
  onBudget,
  affordableOnly,
  onToggleAffordable,
  marketFilter,
  onMarketFilter,
}: MarketHeaderProps) {
  const mode = useSettingsStore((s) => s.mode);
  return (
    <View style={styles.header}>
      <View style={styles.headerTitleRow}>
        <Text style={styles.headerTitle}>종목</Text>
        {mode === 'sim' && (
          <View style={styles.simBadge}>
            <Text style={styles.simBadgeText}>가상 시세</Text>
          </View>
        )}
      </View>
      {mode === 'sim' && (
        <Text style={styles.simNotice}>
          시뮬레이션 모드 — 실제 주가가 아닌 가상 생성 시세입니다
        </Text>
      )}
      <View style={styles.searchPillWrap}>
        <Input
          value={search}
          onChangeText={onSearch}
          placeholder="종목명 또는 코드 검색"
          style={styles.searchInput}
        />
      </View>
      <View style={styles.budgetRow}>
        <Input
          value={budget}
          onChangeText={onBudget}
          placeholder="예산 (예: 100000)"
          keyboardType="number-pad"
          suffix="원"
          style={styles.budgetInput}
        />
        <Pressable
          onPress={onToggleAffordable}
          style={[styles.affordChip, affordableOnly && styles.affordChipOn]}
        >
          <Text
            style={[
              styles.affordChipText,
              affordableOnly && styles.affordChipTextOn,
            ]}
          >
            예산 내 종목
          </Text>
        </Pressable>
      </View>
      <Segmented
        options={MARKET_FILTER_OPTIONS}
        value={marketFilter}
        onChange={(v) => onMarketFilter(v as MarketFilter)}
      />
    </View>
  );
}

function StockRow({
  item,
  budget,
  sparkData,
}: {
  item: StockInfo;
  budget: number;
  sparkData?: number[];
}) {
  const quote = usePortfolioStore((s) => s.quotes[item.code]);

  const price = quote?.price ?? 0;
  const changeRate = quote?.changeRate ?? 0;
  // 예산으로 살 수 있는 주식 수(실시간 시세 기준). 시세 없으면 참조가로 근사.
  const unitPrice = price > 0 ? price : refPrice(item.code);
  const shares = budget > 0 && unitPrice > 0 ? Math.floor(budget / unitPrice) : null;

  const changeColor =
    changeRate > 0 ? Colors.trade.buy : changeRate < 0 ? Colors.trade.sell : Colors.text.alternative;
  const changeMarker = changeRate > 0 ? '▲ ' : changeRate < 0 ? '▼ ' : '';

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={() => router.push(`/stock/${item.code}`)}
    >
      <StockAvatar name={item.name} code={item.code} size={40} />

      <View style={styles.rowLeft}>
        <Text style={styles.stockName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.stockSub}>
          {item.code} · {item.market}
          {shares !== null
            ? shares > 0
              ? ` · 예산 ${shares}주`
              : ' · 예산 초과'
            : ''}
        </Text>
      </View>

      {sparkData && sparkData.length >= 2 ? (
        <View style={styles.sparkWrap}>
          <Sparkline data={sparkData} width={64} height={28} />
        </View>
      ) : null}

      <View style={styles.rowRight}>
        {quote ? (
          <>
            <AmountText
              value={price}
              format="krw"
              size="sm"
              style={styles.priceText}
            />
            <Text style={[styles.changeRate, { color: changeColor }]}>
              {changeMarker}
              {formatPct(changeRate)}
            </Text>
          </>
        ) : (
          <Text style={styles.noQuote}>-</Text>
        )}
      </View>
    </Pressable>
  );
}

const Separator = React.memo(() => <View style={styles.separator} />);
Separator.displayName = 'Separator';

export default function MarketScreen() {
  const [search, setSearch] = useState('');
  const [budget, setBudget] = useState('');
  const [affordableOnly, setAffordableOnly] = useState(false);
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [sparkVersion, setSparkVersion] = useState(0);
  const { refreshQuotes } = usePortfolioStore();
  const mode = useSettingsStore((s) => s.mode);
  const lazyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sparkLoadingRef = useRef<Set<string>>(new Set());

  const budgetNum = useMemo(() => {
    const n = parseInt(budget.replace(/,/g, ''), 10);
    return isNaN(n) || n < 0 ? 0 : n;
  }, [budget]);

  // 화면 진입 시 상위 20개 시세 갱신
  useEffect(() => {
    const codes = STOCKS.slice(0, INITIAL_QUOTE_COUNT).map((s) => s.code);
    refreshQuotes(codes).catch(() => {});
  }, [refreshQuotes]);

  // unmount 시 lazy 갱신 타이머 정리
  useEffect(() => {
    return () => {
      if (lazyTimerRef.current) clearTimeout(lazyTimerRef.current);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = q
      ? STOCKS.filter(
          (s) => s.name.toLowerCase().includes(q) || s.code.includes(q),
        )
      : STOCKS;

    if (marketFilter !== 'all') {
      list = list.filter((s) => s.market === marketFilter);
    }

    // 예산 내 종목: 1주 이상 살 수 있는 종목만 저가순 정렬.
    if (affordableOnly && budgetNum > 0) {
      list = list
        .filter((s) => refPrice(s.code) <= budgetNum)
        .sort((a, b) => refPrice(a.code) - refPrice(b.code));
    }
    return list;
  }, [search, affordableOnly, budgetNum, marketFilter]);

  // 검색 결과 변경 시 보이는 종목 시세 lazy 갱신 (10개 단위)
  const handleSearchChange = useCallback(
    (text: string) => {
      setSearch(text);
      if (lazyTimerRef.current) clearTimeout(lazyTimerRef.current);
      lazyTimerRef.current = setTimeout(() => {
        const q = text.trim().toLowerCase();
        const list = q
          ? STOCKS.filter(
              (s) => s.name.toLowerCase().includes(q) || s.code.includes(q),
            )
          : STOCKS.slice(0, INITIAL_QUOTE_COUNT);

        const batches: string[][] = [];
        for (let i = 0; i < list.length; i += LAZY_BATCH_SIZE) {
          batches.push(list.slice(i, i + LAZY_BATCH_SIZE).map((s) => s.code));
        }
        // 첫 배치만 갱신 (과호출 방지)
        if (batches[0] && batches[0].length > 0) {
          refreshQuotes(batches[0]).catch(() => {});
        }
      }, 400);
    },
    [refreshQuotes],
  );

  // 스파크라인 lazy 로드: sim 모드에서만, 검색 결과 상위 N개, 캐시 활용.
  // vts/real 모드는 실 API 호출 비용 보호를 위해 생략한다.
  useEffect(() => {
    if (mode !== 'sim') return;
    const targets = filtered.slice(0, SPARKLINE_LOAD_LIMIT);
    const broker = getBroker();
    let cancelled = false;

    targets.forEach((s) => {
      if (sparklineCache.has(s.code) || sparkLoadingRef.current.has(s.code)) return;
      sparkLoadingRef.current.add(s.code);
      broker
        .getDailyCandles(s.code, 20)
        .then((candles) => {
          if (cancelled) return;
          const closes = candles.map((c) => c.close);
          if (closes.length >= 2) {
            sparklineCache.set(s.code, closes);
            setSparkVersion((v) => v + 1);
          }
        })
        .catch(() => {
          // 실패는 무시 — 스파크라인 없이 렌더.
        })
        .finally(() => {
          sparkLoadingRef.current.delete(s.code);
        });
    });

    return () => {
      cancelled = true;
    };
  }, [filtered, mode]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<StockInfo>) => (
      <StockRow item={item} budget={budgetNum} sparkData={sparklineCache.get(item.code)} />
    ),
    [budgetNum],
  );

  const keyExtractor = useCallback((item: StockInfo) => item.code, []);

  const emptyText =
    affordableOnly && budgetNum > 0
      ? '이 예산으로 살 수 있는 종목이 없습니다.'
      : '검색 결과가 없습니다.';

  return (
    <Screen padded={false} bg={Colors.bg.base}>
      <MarketHeader
        search={search}
        onSearch={handleSearchChange}
        budget={budget}
        onBudget={setBudget}
        affordableOnly={affordableOnly}
        onToggleAffordable={() => setAffordableOnly((v) => !v)}
        marketFilter={marketFilter}
        onMarketFilter={setMarketFilter}
      />
      <FlatList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        extraData={[budgetNum, sparkVersion]}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{emptyText}</Text>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.bg.base,
    gap: Spacing.sm,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  headerTitle: {
    ...Type.h1,
    color: Colors.text.title,
  },
  simBadge: {
    backgroundColor: Colors.brand.tint,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  simBadgeText: {
    ...Type.caption1,
    color: Colors.brand.dark,
  },
  simNotice: {
    ...Type.caption1,
    color: Colors.text.assistive,
    marginTop: -2,
  },
  searchPillWrap: {
    borderRadius: Radius.full,
    overflow: 'hidden',
    marginBottom: Spacing.xs,
  },
  searchInput: {
    marginBottom: 0,
  },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  budgetInput: {
    flex: 1,
  },
  affordChip: {
    paddingHorizontal: Spacing.md,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border.base,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.base,
  },
  affordChipOn: {
    backgroundColor: Colors.brand.tint,
    borderColor: Colors.brand.primary,
  },
  affordChipText: {
    ...Type.label1,
    color: Colors.text.alternative,
  },
  affordChipTextOn: {
    color: Colors.brand.primary,
  },
  listContent: {
    paddingHorizontal: Spacing.page,
    paddingBottom: Spacing.xxl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: Colors.bg.base,
    gap: Spacing.md,
  },
  rowPressed: {
    opacity: 0.7,
  },
  rowLeft: {
    flex: 1,
    gap: 3,
  },
  stockName: {
    ...Type.body3,
    color: Colors.text.title,
  },
  stockSub: {
    ...Type.caption1,
    color: Colors.text.alternative,
  },
  sparkWrap: {
    marginHorizontal: Spacing.xs,
  },
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
    marginLeft: Spacing.xs,
  },
  priceText: {
    color: Colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  changeRate: {
    ...Type.caption1,
    fontVariant: ['tabular-nums'],
  },
  noQuote: {
    ...Type.label1,
    color: Colors.text.assistive,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.light,
  },
  empty: {
    paddingTop: Spacing.xxl * 2,
    alignItems: 'center',
  },
  emptyText: {
    ...Type.body3,
    color: Colors.text.assistive,
  },
});
