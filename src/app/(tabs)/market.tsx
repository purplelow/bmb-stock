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

import { AmountText, Input, Screen } from '@/components/ds';
import { Colors, Spacing, Type } from '@/constants/theme';
import { STOCKS } from '@/data/stocks';
import { StockInfo } from '@/core/types';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { formatPct } from '@/core/utils/format';

// 화면 진입 시 갱신할 상위 종목 수
const INITIAL_QUOTE_COUNT = 20;
// lazy 갱신 배치 크기
const LAZY_BATCH_SIZE = 10;

function MarketHeader({ search, onSearch }: { search: string; onSearch: (v: string) => void }) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>종목</Text>
      <Input
        value={search}
        onChangeText={onSearch}
        placeholder="종목명 또는 코드 검색"
        style={styles.searchInput}
      />
    </View>
  );
}

function StockRow({ item }: { item: StockInfo }) {
  const quote = usePortfolioStore((s) => s.quotes[item.code]);

  const price = quote?.price ?? 0;
  const changeRate = quote?.changeRate ?? 0;
  const change = quote?.change ?? 0;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={() => router.push(`/stock/${item.code}`)}
    >
      <View style={styles.rowLeft}>
        <Text style={styles.stockName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.stockSub}>
          {item.code} · {item.market}
        </Text>
      </View>

      <View style={styles.rowRight}>
        {quote ? (
          <>
            <AmountText value={price} format="krw" size="sm" style={styles.priceText} />
            <Text
              style={[
                styles.changeRate,
                { color: changeRate > 0 ? Colors.trade.buy : changeRate < 0 ? Colors.trade.sell : Colors.text.alternative },
              ]}
            >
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
  const { refreshQuotes } = usePortfolioStore();
  const lazyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (!q) return STOCKS;
    return STOCKS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.includes(q),
    );
  }, [search]);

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

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<StockInfo>) => <StockRow item={item} />,
    [],
  );

  const keyExtractor = useCallback((item: StockInfo) => item.code, []);

  return (
    <Screen padded={false} bg={Colors.bg.base}>
      <MarketHeader search={search} onSearch={handleSearchChange} />
      <FlatList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>검색 결과가 없습니다.</Text>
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
  headerTitle: {
    ...Type.h1,
    color: Colors.text.title,
  },
  searchInput: {
    marginBottom: Spacing.xs,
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
  rowRight: {
    alignItems: 'flex-end',
    gap: 2,
    marginLeft: Spacing.sm,
  },
  priceText: {
    color: Colors.text.primary,
  },
  changeRate: {
    ...Type.caption1,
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
