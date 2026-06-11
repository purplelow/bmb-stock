/**
 * 종목 상세 화면 — 차트, 기본 정보, 보유 현황, 매수/매도 주문 시트.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { AmountText, Button, Card, LineChart, ListRow, Segmented, Stepper } from '@/components/ds';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { Candle, Side, Trade } from '@/core/types';
import { getBroker } from '@/core/broker';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { useTradeStore } from '@/core/store/useTradeStore';
import { findStock, STOCKS } from '@/data/stocks';
import { formatKRW, formatQty, formatSignedKRW } from '@/core/utils/format';

type Period = '1M' | '3M';

const PERIOD_OPTIONS = [
  { label: '1개월', value: '1M' },
  { label: '3개월', value: '3M' },
];

// ─────────────────────────────── Header ────────────────────────────────

function DetailHeader({ name, code }: { name: string; code: string }) {
  return (
    <View style={styles.headerBar}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={8}
        style={styles.backBtn}
      >
        <Ionicons name="chevron-back" size={24} color={Colors.text.title} />
      </Pressable>
      <View style={styles.headerCenter}>
        <Text style={styles.headerName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.headerCode}>{code}</Text>
      </View>
      <View style={{ width: 40 }} />
    </View>
  );
}

// ─────────────────────────── Order Sheet Modal ────────────────────────────

interface OrderSheetProps {
  visible: boolean;
  side: Side;
  stockCode: string;
  stockName: string;
  currentPrice: number;
  maxQty: number; // 매도 시 보유 수량, 매수 시 Infinity
  onClose: () => void;
  onSuccess: () => void;
}

function OrderSheet({
  visible,
  side,
  stockCode,
  stockName,
  currentPrice,
  maxQty,
  onClose,
  onSuccess,
}: OrderSheetProps) {
  const addTrade = useTradeStore((s) => s.addTrade);
  const refresh = usePortfolioStore((s) => s.refresh);

  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // loading state 전파 전 빠른 더블탭으로 placeOrder가 중복 호출되는 것을
  // 동기적으로 차단하는 가드 (setState는 비동기라 한 틱의 레이스 윈도우가 있음).
  const submittingRef = useRef(false);

  // 시트가 열릴 때마다 부모에서 key를 바꿔 OrderSheet를 리마운트하므로
  // qty/errorMsg/successMsg는 자동으로 초기값으로 리셋된다(별도 effect 불필요).

  const estimatedAmount = qty * currentPrice;

  const handleOrder = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const broker = getBroker();
      const trade: Trade = await broker.placeOrder({
        code: stockCode,
        name: stockName,
        side,
        qty,
        orderType: 'market',
      });
      // placeOrder가 반환한 Trade를 addTrade에 넣음 (중복 기록 금지)
      addTrade({ ...trade, source: 'manual' });
      await refresh();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSuccessMsg(
        side === 'buy'
          ? `${stockName} ${formatQty(qty)} 매수 완료!`
          : `${stockName} ${formatQty(qty)} 매도 완료!`,
      );
      setTimeout(() => {
        onSuccess();
      }, 1200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '주문 중 오류가 발생했습니다.';
      setErrorMsg(msg);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }, [stockCode, stockName, side, qty, addTrade, refresh, onSuccess]);

  const sideColor = side === 'buy' ? Colors.trade.buy : Colors.trade.sell;
  const sideLabel = side === 'buy' ? '매수' : '매도';
  const confirmDisabled = loading || !!successMsg;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay} />
      </TouchableWithoutFeedback>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrapper}
      >
        <View style={styles.sheet}>
          {/* 드래그 핸들 */}
          <View style={styles.sheetHandle} />

          {/* 타이틀 */}
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: sideColor }]}>
              {sideLabel}
            </Text>
            <Text style={styles.sheetSubtitle}>
              {stockName} · {stockCode}
            </Text>
          </View>

          {/* 주문 타입 안내 */}
          <View style={styles.sheetTag}>
            <Text style={styles.sheetTagText}>시장가 주문</Text>
          </View>

          {/* 수량 */}
          <View style={styles.sheetRow}>
            <Text style={styles.sheetLabel}>수량</Text>
            <Stepper
              value={qty}
              onValueChange={setQty}
              min={1}
              max={maxQty === Infinity ? undefined : maxQty}
            />
          </View>

          {/* 예상 금액 */}
          <View style={styles.sheetRow}>
            <Text style={styles.sheetLabel}>예상 금액</Text>
            <AmountText value={estimatedAmount} format="krw" size="md" />
          </View>

          {/* 에러/성공 메시지 */}
          {errorMsg ? (
            <Text style={styles.errorText}>{errorMsg}</Text>
          ) : successMsg ? (
            <Text style={styles.successText}>{successMsg}</Text>
          ) : null}

          {/* 확인 버튼 — disabled 시에는 사이드 컬러 덮어쓰기를 빼서
              Button 내부 disabled 스타일(Colors.brand.disabled)이 적용되게 함 */}
          <Button
            label={`${sideLabel} 확인`}
            onPress={handleOrder}
            loading={loading}
            disabled={confirmDisabled}
            fullWidth
            style={{
              ...(confirmDisabled ? null : { backgroundColor: sideColor }),
              marginTop: Spacing.md,
            }}
          />

          {/* 캡션 */}
          <Text style={styles.sheetCaption}>
            시뮬레이션/모의투자 모드에서는 가상 자산으로 체결됩니다
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─────────────────────────── Main Screen ────────────────────────────────

export default function StockDetailScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const stockInfo = useMemo(() => findStock(code ?? '') ?? STOCKS[0], [code]);

  const quotes = usePortfolioStore((s) => s.quotes);
  const balance = usePortfolioStore((s) => s.balance);
  const refreshQuotes = usePortfolioStore((s) => s.refreshQuotes);

  // 로드된 캔들과 그 캔들이 속한 종목코드를 함께 보관해, 현재 종목과 코드가
  // 일치하지 않으면 "로딩 중"으로 파생한다(effect 본문 동기 setState 회피).
  const [candleState, setCandleState] = useState<{ code: string; data: Candle[] } | null>(
    null,
  );
  const [period, setPeriod] = useState<Period>('1M');

  const [orderSide, setOrderSide] = useState<Side>('buy');
  const [orderVisible, setOrderVisible] = useState(false);

  const quote = quotes[stockInfo.code];

  // 시세 갱신 (zustand 액션 참조는 안정적이므로 의존성 추가에 따른 재호출 없음)
  useEffect(() => {
    refreshQuotes([stockInfo.code]).catch(() => {});
  }, [stockInfo.code, refreshQuotes]);

  // 일봉 로드
  useEffect(() => {
    let cancelled = false;
    const code = stockInfo.code;
    getBroker()
      .getDailyCandles(code, 60)
      .then((data) => {
        if (!cancelled) setCandleState({ code, data });
      })
      .catch(() => {
        if (!cancelled) setCandleState({ code, data: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [stockInfo.code]);

  // 현재 종목의 캔들만 유효. 코드 불일치 시 로딩 중으로 간주.
  const candles = candleState?.code === stockInfo.code ? candleState.data : [];
  const candleLoading = candleState?.code !== stockInfo.code;

  // 기간별 데이터 슬라이스 (과거→현재 순)
  const chartData = useMemo(() => {
    const count = period === '1M' ? 20 : 60;
    const slice = candles.slice(-count);
    return slice.map((c) => c.close);
  }, [candles, period]);

  // 보유 현황
  const holding = useMemo(
    () => balance?.holdings.find((h) => h.code === stockInfo.code),
    [balance, stockInfo.code],
  );

  const currentPrice = quote?.price ?? 0;
  const priceChange = quote?.change ?? 0;
  const priceChangeRate = quote?.changeRate ?? 0;

  // 매도 시 보유 수량 제한
  const maxSellQty = holding?.qty ?? 0;

  const openOrder = (side: Side) => {
    setOrderSide(side);
    setOrderVisible(true);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* 커스텀 헤더 */}
      <DetailHeader name={stockInfo.name} code={stockInfo.code} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 현재가 블록 */}
        <View style={styles.priceBlock}>
          {quote ? (
            <>
              <AmountText value={currentPrice} format="krw" size="xl" />
              <View style={styles.priceChangeRow}>
                <Text
                  style={[
                    styles.priceChange,
                    { color: priceChange >= 0 ? Colors.trade.buy : Colors.trade.sell },
                  ]}
                >
                  {formatSignedKRW(priceChange)}
                </Text>
                <AmountText
                  value={priceChangeRate}
                  format="pct"
                  size="sm"
                  colorBySign
                  style={styles.priceChangeRate}
                />
              </View>
            </>
          ) : (
            <ActivityIndicator color={Colors.brand.primary} />
          )}
        </View>

        {/* 기간 Segmented */}
        <View style={styles.periodRow}>
          <Segmented
            options={PERIOD_OPTIONS}
            value={period}
            onChange={(v) => setPeriod(v as Period)}
          />
        </View>

        {/* 차트 */}
        <View style={styles.chartWrap}>
          {candleLoading ? (
            <View style={[styles.chartPlaceholder, { height: 160 }]}>
              <ActivityIndicator color={Colors.brand.primary} />
            </View>
          ) : (
            <LineChart data={chartData} height={160} />
          )}
        </View>

        {/* 기본 정보 Card */}
        <Card style={styles.infoCard} padding={0}>
          <ListRow
            title="시가"
            rightText={quote ? formatKRW(quote.open) : '-'}
            divider
          />
          <ListRow
            title="고가"
            rightText={quote ? formatKRW(quote.high) : '-'}
            divider
          />
          <ListRow
            title="저가"
            rightText={quote ? formatKRW(quote.low) : '-'}
            divider
          />
          <ListRow
            title="전일종가"
            rightText={quote ? formatKRW(quote.prevClose) : '-'}
            divider
          />
          <ListRow
            title="거래량"
            rightText={quote ? quote.volume.toLocaleString('ko-KR') + '주' : '-'}
            divider={false}
          />
        </Card>

        {/* 내 보유 Card */}
        {holding && (
          <Card style={styles.holdingCard} padding={0}>
            <View style={styles.holdingHeader}>
              <Text style={styles.holdingTitle}>내 보유</Text>
            </View>
            <ListRow
              title="보유 수량"
              rightText={formatQty(holding.qty)}
              divider
            />
            <ListRow
              title="평균 매입가"
              rightText={formatKRW(holding.avgPrice)}
              divider
            />
            <ListRow
              title="평가손익"
              right={
                <AmountText
                  value={(currentPrice - holding.avgPrice) * holding.qty}
                  format="signedKrw"
                  size="sm"
                  colorBySign
                />
              }
              divider={false}
            />
          </Card>
        )}

        {/* 하단 여백 (버튼 높이만큼) */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* 하단 고정 버튼 영역 */}
      <View style={styles.bottomBar}>
        <Button
          label="매수"
          onPress={() => openOrder('buy')}
          size="lg"
          style={styles.buyBtn}
          fullWidth={false}
        />
        <Button
          label="매도"
          onPress={() => openOrder('sell')}
          size="lg"
          style={styles.sellBtn}
          fullWidth={false}
        />
      </View>

      {/* 주문 시트 — 열릴 때마다 key 변경으로 내부 상태(qty/메시지)를 초기화 */}
      <OrderSheet
        key={orderVisible ? `${orderSide}-open` : 'closed'}
        visible={orderVisible}
        side={orderSide}
        stockCode={stockInfo.code}
        stockName={stockInfo.name}
        currentPrice={currentPrice}
        maxQty={orderSide === 'sell' ? maxSellQty : Infinity}
        onClose={() => setOrderVisible(false)}
        onSuccess={() => setOrderVisible(false)}
      />
    </SafeAreaView>
  );
}

// 모달 오버레이 — theme.ts에 전용 overlay 토큰이 없어 bg.navySoft 토큰에서 파생 (0x66 ≈ 40% 알파)
const OVERLAY_BG = `${Colors.bg.navySoft}66`;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.base,
  },

  // ── Header ──
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    // 상태바 영역은 루트 SafeAreaView(edges=['top'])가 처리 — 고정값 패딩 금지
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    paddingHorizontal: Spacing.page,
    backgroundColor: Colors.bg.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  headerName: {
    ...Type.body1,
    color: Colors.text.title,
  },
  headerCode: {
    ...Type.caption1,
    color: Colors.text.alternative,
  },

  // ── Scroll ──
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.lg,
  },

  // ── Price block ──
  priceBlock: {
    marginBottom: Spacing.lg,
    gap: Spacing.xs,
  },
  priceChangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  priceChange: {
    ...Type.label1,
  },
  priceChangeRate: {
    // color set inline
  },

  // ── Period / Chart ──
  periodRow: {
    marginBottom: Spacing.md,
  },
  chartWrap: {
    marginBottom: Spacing.lg,
  },
  chartPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.surface,
    borderRadius: Radius.lg,
  },

  // ── Info card ──
  infoCard: {
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },

  // ── Holding card ──
  holdingCard: {
    marginBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  holdingHeader: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
    marginBottom: Spacing.xs,
  },
  holdingTitle: {
    ...Type.label1,
    color: Colors.brand.primary,
  },

  // ── Bottom bar ──
  bottomBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.page,
    paddingBottom: Platform.OS === 'ios' ? 32 : Spacing.lg,
    paddingTop: Spacing.sm,
    backgroundColor: Colors.bg.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.light,
  },
  orderBtn: {
    flex: 1,
  },
  // 매수/매도 버튼은 disabled/loading을 사용하지 않으므로 backgroundColor 덮어쓰기가
  // Button 내부 disabled 스타일과 충돌하지 않음. disabled를 쓰게 되면 OrderSheet의
  // 확인 버튼처럼 조건부 덮어쓰기로 전환할 것.
  buyBtn: {
    flex: 1,
    backgroundColor: Colors.trade.buy,
  },
  sellBtn: {
    flex: 1,
    backgroundColor: Colors.trade.sell,
  },

  // ── Order Sheet Modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: OVERLAY_BG,
  },
  sheetWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  sheet: {
    backgroundColor: Colors.bg.base,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.page,
    paddingBottom: Platform.OS === 'ios' ? 40 : Spacing.xxl,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border.strong,
    alignSelf: 'center',
    marginBottom: Spacing.xs,
  },
  sheetHeader: {
    gap: 2,
  },
  sheetTitle: {
    ...Type.h2,
  },
  sheetSubtitle: {
    ...Type.label2,
    color: Colors.text.alternative,
  },
  sheetTag: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.bg.surfaceDeep,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  sheetTagText: {
    ...Type.caption1,
    color: Colors.text.secondary,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetLabel: {
    ...Type.label1,
    color: Colors.text.alternative,
  },
  errorText: {
    ...Type.caption1,
    color: Colors.status.danger,
    textAlign: 'center',
  },
  successText: {
    ...Type.caption1,
    color: Colors.brand.primary,
    textAlign: 'center',
  },
  sheetCaption: {
    ...Type.caption1,
    color: Colors.text.assistive,
    textAlign: 'center',
  },
});
