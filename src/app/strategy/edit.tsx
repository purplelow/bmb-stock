import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Type, Spacing, Radius } from '@/constants/theme';
import { Button, Card, Chip, Input, Segmented } from '@/components/ds';
import { useStrategyStore } from '@/core/store/useStrategyStore';
import { StrategyType, StrategyParamsMap, StrategyConfig } from '@/core/types';
import { STOCKS } from '@/data/stocks';

// ─── 상수 ───────────────────────────────────────────────────────────────────

const STRATEGY_OPTIONS: { label: string; value: StrategyType }[] = [
  { label: '골든크로스', value: 'golden_cross' },
  { label: 'RSI', value: 'rsi' },
  { label: '목표가 밴드', value: 'target_band' },
  { label: '트레일링 스탑', value: 'trailing_stop' },
];

const STRATEGY_CAPTIONS: Record<StrategyType, string> = {
  golden_cross: '단기 이동평균이 장기 이동평균을 상향 돌파할 때 매수, 하향 돌파 시 매도',
  rsi: 'RSI가 과매도 기준 이하면 매수, 과매수 기준 이상이면 매도',
  target_band: '목표가 도달 시 매도, 하한가 이하면 매수, 손절가 이하면 매도',
  trailing_stop: '고점 대비 일정 % 하락 시 자동 매도로 수익 보호',
};

// ─── 기본 파라미터 ──────────────────────────────────────────────────────────

function defaultParams(type: StrategyType): StrategyParamsMap[StrategyType] {
  switch (type) {
    case 'golden_cross':
      return { shortPeriod: 5, longPeriod: 20 };
    case 'rsi':
      return { period: 14, buyBelow: 30, sellAbove: 70 };
    case 'target_band':
      return { buyBelowPrice: 0, targetPrice: 0, stopLossPrice: 0 };
    case 'trailing_stop':
      return { trailPct: 3, activateAbovePct: 5 };
  }
}

// ─── 입력값 → 숫자 변환 유틸 ────────────────────────────────────────────────

function toNum(s: string): number {
  const n = Number(s.replace(/,/g, ''));
  return isNaN(n) ? 0 : n;
}

function toStr(n: number): string {
  return n === 0 ? '' : String(n);
}

// ─── 검증 한계값 ─────────────────────────────────────────────────────────────

const PERIOD_MIN = 1;
const PERIOD_MAX = 252; // 1년 거래일 수

function validateBudgetInput(s: string): string {
  const n = toNum(s);
  if (!s || n <= 0) return '0보다 큰 예산을 입력해주세요';
  if (!Number.isSafeInteger(n)) return '원 단위 정수 금액을 입력해주세요';
  return '';
}

function validateOrderQtyInput(s: string): string {
  const n = toNum(s);
  if (!s || n <= 0 || !Number.isSafeInteger(n)) return '1 이상의 정수를 입력해주세요';
  return '';
}

// ─── 전략 파라미터 폼 ─────────────────────────────────────────────────────────

interface ParamErrors {
  shortPeriod?: string;
  longPeriod?: string;
  period?: string;
  buyBelow?: string;
  sellAbove?: string;
  buyBelowPrice?: string;
  targetPrice?: string;
  stopLossPrice?: string;
  trailPct?: string;
  activateAbovePct?: string;
}

interface ParamState {
  // golden_cross
  shortPeriod: string;
  longPeriod: string;
  // rsi
  period: string;
  buyBelow: string;
  sellAbove: string;
  // target_band
  buyBelowPrice: string;
  targetPrice: string;
  stopLossPrice: string;
  // trailing_stop
  trailPct: string;
  activateAbovePct: string;
}

function initParamState(params: StrategyParamsMap[StrategyType], type: StrategyType): ParamState {
  const base: ParamState = {
    shortPeriod: '',
    longPeriod: '',
    period: '',
    buyBelow: '',
    sellAbove: '',
    buyBelowPrice: '',
    targetPrice: '',
    stopLossPrice: '',
    trailPct: '',
    activateAbovePct: '',
  };
  switch (type) {
    case 'golden_cross': {
      const p = params as StrategyParamsMap['golden_cross'];
      return { ...base, shortPeriod: toStr(p.shortPeriod), longPeriod: toStr(p.longPeriod) };
    }
    case 'rsi': {
      const p = params as StrategyParamsMap['rsi'];
      return { ...base, period: toStr(p.period), buyBelow: toStr(p.buyBelow), sellAbove: toStr(p.sellAbove) };
    }
    case 'target_band': {
      const p = params as StrategyParamsMap['target_band'];
      return { ...base, buyBelowPrice: toStr(p.buyBelowPrice), targetPrice: toStr(p.targetPrice), stopLossPrice: toStr(p.stopLossPrice) };
    }
    case 'trailing_stop': {
      const p = params as StrategyParamsMap['trailing_stop'];
      return { ...base, trailPct: toStr(p.trailPct), activateAbovePct: toStr(p.activateAbovePct) };
    }
  }
}

function defaultParamState(type: StrategyType): ParamState {
  return initParamState(defaultParams(type), type);
}

interface ParamFormProps {
  type: StrategyType;
  state: ParamState;
  errors: ParamErrors;
  onChange: (patch: Partial<ParamState>) => void;
}

function ParamForm({ type, state, errors, onChange }: ParamFormProps) {
  switch (type) {
    case 'golden_cross':
      return (
        <View style={styles.paramGroup}>
          <Input
            label="단기 이동평균 기간"
            value={state.shortPeriod}
            onChangeText={(v) => onChange({ shortPeriod: v })}
            keyboardType="number-pad"
            suffix="일"
            placeholder="5"
            error={errors.shortPeriod}
          />
          <Input
            label="장기 이동평균 기간"
            value={state.longPeriod}
            onChangeText={(v) => onChange({ longPeriod: v })}
            keyboardType="number-pad"
            suffix="일"
            placeholder="20"
            error={errors.longPeriod}
          />
        </View>
      );
    case 'rsi':
      return (
        <View style={styles.paramGroup}>
          <Input
            label="RSI 기간"
            value={state.period}
            onChangeText={(v) => onChange({ period: v })}
            keyboardType="number-pad"
            suffix="일"
            placeholder="14"
            error={errors.period}
          />
          <Input
            label="과매도 기준 (매수)"
            value={state.buyBelow}
            onChangeText={(v) => onChange({ buyBelow: v })}
            keyboardType="number-pad"
            placeholder="30"
            error={errors.buyBelow}
          />
          <Input
            label="과매수 기준 (매도)"
            value={state.sellAbove}
            onChangeText={(v) => onChange({ sellAbove: v })}
            keyboardType="number-pad"
            placeholder="70"
            error={errors.sellAbove}
          />
        </View>
      );
    case 'target_band':
      return (
        <View style={styles.paramGroup}>
          <Input
            label="매수 하한가"
            value={state.buyBelowPrice}
            onChangeText={(v) => onChange({ buyBelowPrice: v })}
            keyboardType="number-pad"
            suffix="원"
            placeholder="현재가 이하 목표"
            error={errors.buyBelowPrice}
          />
          <Input
            label="목표 매도가"
            value={state.targetPrice}
            onChangeText={(v) => onChange({ targetPrice: v })}
            keyboardType="number-pad"
            suffix="원"
            placeholder="수익 실현 목표가"
            error={errors.targetPrice}
          />
          <Input
            label="손절가"
            value={state.stopLossPrice}
            onChangeText={(v) => onChange({ stopLossPrice: v })}
            keyboardType="number-pad"
            suffix="원"
            placeholder="손절 기준가"
            error={errors.stopLossPrice}
          />
        </View>
      );
    case 'trailing_stop':
      return (
        <View style={styles.paramGroup}>
          <Input
            label="활성화 기준 수익률"
            value={state.activateAbovePct}
            onChangeText={(v) => onChange({ activateAbovePct: v })}
            keyboardType="decimal-pad"
            suffix="%"
            placeholder="5"
            error={errors.activateAbovePct}
          />
          <Input
            label="추적 하락 폭"
            value={state.trailPct}
            onChangeText={(v) => onChange({ trailPct: v })}
            keyboardType="decimal-pad"
            suffix="%"
            placeholder="3"
            error={errors.trailPct}
          />
        </View>
      );
  }
}

// ─── 파라미터 검증 ────────────────────────────────────────────────────────────

function validateParams(type: StrategyType, state: ParamState): { errors: ParamErrors; params: StrategyParamsMap[StrategyType] | null } {
  const errors: ParamErrors = {};

  switch (type) {
    case 'golden_cross': {
      const short = toNum(state.shortPeriod);
      const long = toNum(state.longPeriod);
      if (!state.shortPeriod || !Number.isInteger(short) || short < PERIOD_MIN || short > PERIOD_MAX) {
        errors.shortPeriod = `${PERIOD_MIN}~${PERIOD_MAX} 사이의 정수를 입력해주세요`;
      }
      if (!state.longPeriod || !Number.isInteger(long) || long < PERIOD_MIN || long > PERIOD_MAX) {
        errors.longPeriod = `${PERIOD_MIN}~${PERIOD_MAX} 사이의 정수를 입력해주세요`;
      }
      if (!errors.shortPeriod && !errors.longPeriod && short >= long) {
        errors.shortPeriod = '단기 기간은 장기 기간보다 짧아야 합니다';
      }
      if (Object.keys(errors).length > 0) return { errors, params: null };
      return { errors, params: { shortPeriod: short, longPeriod: long } };
    }
    case 'rsi': {
      const period = toNum(state.period);
      const buyBelow = toNum(state.buyBelow);
      const sellAbove = toNum(state.sellAbove);
      if (!state.period || !Number.isInteger(period) || period < PERIOD_MIN || period > PERIOD_MAX) {
        errors.period = `${PERIOD_MIN}~${PERIOD_MAX} 사이의 정수를 입력해주세요`;
      }
      if (!state.buyBelow || buyBelow <= 0 || buyBelow >= 100) errors.buyBelow = '0 초과 100 미만의 숫자를 입력해주세요';
      if (!state.sellAbove || sellAbove <= 0 || sellAbove >= 100) errors.sellAbove = '0 초과 100 미만의 숫자를 입력해주세요';
      if (!errors.buyBelow && !errors.sellAbove && buyBelow >= sellAbove) {
        errors.buyBelow = '매수 기준은 매도 기준보다 낮아야 합니다';
      }
      if (Object.keys(errors).length > 0) return { errors, params: null };
      return { errors, params: { period, buyBelow, sellAbove } };
    }
    case 'target_band': {
      const buyBelowPrice = toNum(state.buyBelowPrice);
      const targetPrice = toNum(state.targetPrice);
      const stopLossPrice = toNum(state.stopLossPrice);
      if (!state.buyBelowPrice || buyBelowPrice <= 0 || !Number.isSafeInteger(buyBelowPrice)) errors.buyBelowPrice = '0보다 큰 정수 금액을 입력해주세요';
      if (!state.targetPrice || targetPrice <= 0 || !Number.isSafeInteger(targetPrice)) errors.targetPrice = '0보다 큰 정수 금액을 입력해주세요';
      if (!state.stopLossPrice || stopLossPrice <= 0 || !Number.isSafeInteger(stopLossPrice)) errors.stopLossPrice = '0보다 큰 정수 금액을 입력해주세요';
      if (!errors.targetPrice && !errors.buyBelowPrice && targetPrice <= buyBelowPrice) {
        errors.targetPrice = '목표가는 매수 하한가보다 높아야 합니다';
      }
      if (!errors.stopLossPrice && !errors.buyBelowPrice && stopLossPrice >= buyBelowPrice) {
        errors.stopLossPrice = '손절가는 매수 하한가보다 낮아야 합니다';
      }
      if (Object.keys(errors).length > 0) return { errors, params: null };
      return { errors, params: { buyBelowPrice, targetPrice, stopLossPrice } };
    }
    case 'trailing_stop': {
      const trailPct = toNum(state.trailPct);
      const activateAbovePct = toNum(state.activateAbovePct);
      if (!state.trailPct || trailPct <= 0 || trailPct >= 100) errors.trailPct = '0 초과 100 미만의 숫자를 입력해주세요';
      if (!state.activateAbovePct || activateAbovePct <= 0 || !Number.isFinite(activateAbovePct)) {
        errors.activateAbovePct = '0보다 큰 숫자를 입력해주세요';
      }
      if (Object.keys(errors).length > 0) return { errors, params: null };
      return { errors, params: { trailPct, activateAbovePct } };
    }
  }
}

// ─── 메인 화면 ────────────────────────────────────────────────────────────────

export default function StrategyEditScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { strategies, addStrategy, updateStrategy, removeStrategy } = useStrategyStore();

  const editTarget: StrategyConfig | undefined = id
    ? strategies.find((s) => s.id === id)
    : undefined;
  const isEdit = Boolean(editTarget);

  // 종목 검색
  const [stockQuery, setStockQuery] = useState('');
  const [selectedStock, setSelectedStock] = useState<{ code: string; name: string } | null>(
    editTarget ? { code: editTarget.stockCode, name: editTarget.stockName } : null,
  );
  const [stockError, setStockError] = useState('');

  // 전략 타입
  const [strategyType, setStrategyType] = useState<StrategyType>(
    editTarget ? editTarget.type : 'golden_cross',
  );

  // 파라미터 폼
  const [paramState, setParamState] = useState<ParamState>(
    editTarget
      ? initParamState(editTarget.params, editTarget.type)
      : defaultParamState('golden_cross'),
  );
  const [paramErrors, setParamErrors] = useState<ParamErrors>({});

  // 예산·수량
  const [budget, setBudget] = useState(editTarget ? toStr(editTarget.budget) : '');
  const [orderQty, setOrderQty] = useState(editTarget ? toStr(editTarget.orderQty) : '');
  const [budgetError, setBudgetError] = useState('');
  const [orderQtyError, setOrderQtyError] = useState('');

  const [saving, setSaving] = useState(false);

  // 전략 타입 변경 시 파라미터 초기화
  const handleTypeChange = (value: string) => {
    const newType = value as StrategyType;
    setStrategyType(newType);
    setParamState(defaultParamState(newType));
    setParamErrors({});
  };

  // 종목 검색 결과 (상위 8개)
  const stockResults = useMemo(() => {
    const q = stockQuery.trim();
    if (!q) return [];
    const lower = q.toLowerCase();
    return STOCKS.filter(
      (s) =>
        s.name.toLowerCase().includes(lower) ||
        s.code.includes(q),
    ).slice(0, 8);
  }, [stockQuery]);

  // 저장
  const handleSave = async () => {
    let valid = true;

    // 종목 검증
    if (!selectedStock) {
      setStockError('종목을 선택해주세요');
      valid = false;
    } else {
      setStockError('');
    }

    // 파라미터 검증
    const { errors: pErrors, params } = validateParams(strategyType, paramState);
    setParamErrors(pErrors);
    if (!params) valid = false;

    // 예산 검증
    const budgetNum = toNum(budget);
    if (!budget || budgetNum <= 0) {
      setBudgetError('0보다 큰 예산을 입력해주세요');
      valid = false;
    } else {
      setBudgetError('');
    }

    // 수량 검증
    const orderQtyNum = toNum(orderQty);
    if (!orderQty || orderQtyNum <= 0 || !Number.isInteger(orderQtyNum)) {
      setOrderQtyError('1 이상의 정수를 입력해주세요');
      valid = false;
    } else {
      setOrderQtyError('');
    }

    if (!valid || !params || !selectedStock) return;

    setSaving(true);
    try {
      if (isEdit && editTarget) {
        updateStrategy(editTarget.id, {
          stockCode: selectedStock.code,
          stockName: selectedStock.name,
          type: strategyType,
          params,
          budget: budgetNum,
          orderQty: orderQtyNum,
        });
      } else {
        addStrategy({
          name: `${selectedStock.name} ${STRATEGY_OPTIONS.find((o) => o.value === strategyType)?.label ?? ''}`,
          stockCode: selectedStock.code,
          stockName: selectedStock.name,
          type: strategyType,
          params,
          budget: budgetNum,
          orderQty: orderQtyNum,
          enabled: false,
        });
      }
      router.back();
    } finally {
      setSaving(false);
    }
  };

  // 삭제
  const handleDelete = () => {
    Alert.alert(
      '전략 삭제',
      '이 전략을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () => {
            if (editTarget) {
              removeStrategy(editTarget.id);
            }
            router.back();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* 헤더 */}
        <View style={styles.header}>
          <Text style={[Type.h2, { color: Colors.text.title }]}>
            {isEdit ? '전략 수정' : '새 전략'}
          </Text>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={24} color={Colors.text.secondary} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* 종목 선택 */}
          <Card style={styles.section}>
            <Text style={[Type.body2, { color: Colors.text.title, marginBottom: Spacing.sm }]}>
              종목 선택
            </Text>

            {/* 선택된 종목 칩 */}
            {selectedStock ? (
              <View style={styles.selectedChipRow}>
                <Chip label={selectedStock.name} tone="green" size="md" />
                <Pressable
                  onPress={() => {
                    setSelectedStock(null);
                    setStockQuery('');
                  }}
                  hitSlop={8}
                >
                  <Ionicons name="close-circle" size={18} color={Colors.text.alternative} />
                </Pressable>
              </View>
            ) : null}

            <Input
              label={selectedStock ? undefined : '종목 검색'}
              value={stockQuery}
              onChangeText={(v) => {
                setStockQuery(v);
                setStockError('');
              }}
              placeholder="종목명 또는 코드 입력"
              error={stockError}
            />

            {/* 검색 결과 */}
            {stockResults.length > 0 && !selectedStock ? (
              <View style={styles.searchResults}>
                {stockResults.map((stock) => (
                  <Pressable
                    key={stock.code}
                    style={({ pressed }) => [
                      styles.searchResultItem,
                      pressed && { backgroundColor: Colors.bg.surface },
                    ]}
                    onPress={() => {
                      setSelectedStock({ code: stock.code, name: stock.name });
                      setStockQuery('');
                      setStockError('');
                    }}
                  >
                    <Text style={[Type.body3, { color: Colors.text.primary }]}>{stock.name}</Text>
                    <View style={styles.searchResultRight}>
                      <Text style={[Type.label2, { color: Colors.text.assistive }]}>{stock.code}</Text>
                      <Text style={[Type.caption1, { color: Colors.text.assistive }]}>{stock.market}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>

          {/* 전략 타입 */}
          <Card style={styles.section}>
            <Text style={[Type.body2, { color: Colors.text.title, marginBottom: Spacing.sm }]}>
              전략 유형
            </Text>
            <Segmented
              options={STRATEGY_OPTIONS}
              value={strategyType}
              onChange={handleTypeChange}
            />
            <Text style={[Type.caption1, { color: Colors.text.alternative, marginTop: Spacing.sm }]}>
              {STRATEGY_CAPTIONS[strategyType]}
            </Text>
          </Card>

          {/* 파라미터 */}
          <Card style={styles.section}>
            <Text style={[Type.body2, { color: Colors.text.title, marginBottom: Spacing.sm }]}>
              전략 파라미터
            </Text>
            <ParamForm
              type={strategyType}
              state={paramState}
              errors={paramErrors}
              onChange={(patch) => {
                setParamState((prev) => ({ ...prev, ...patch }));
                setParamErrors({});
              }}
            />
          </Card>

          {/* 예산 및 수량 */}
          <Card style={styles.section}>
            <Text style={[Type.body2, { color: Colors.text.title, marginBottom: Spacing.sm }]}>
              예산 및 주문 설정
            </Text>
            <View style={styles.paramGroup}>
              <Input
                label="전략 예산"
                value={budget}
                onChangeText={(v) => {
                  setBudget(v);
                  setBudgetError('');
                }}
                keyboardType="number-pad"
                suffix="원"
                placeholder="최대 운용 금액"
                error={budgetError}
              />
              <Input
                label="1회 주문 수량"
                value={orderQty}
                onChangeText={(v) => {
                  setOrderQty(v);
                  setOrderQtyError('');
                }}
                keyboardType="number-pad"
                suffix="주"
                placeholder="1"
                error={orderQtyError}
              />
            </View>
          </Card>

          {/* 저장 버튼 */}
          <Button
            label={isEdit ? '전략 저장' : '전략 만들기'}
            variant="primary"
            size="lg"
            fullWidth
            loading={saving}
            disabled={saving}
            onPress={handleSave}
            style={styles.saveBtn}
          />

          {/* 삭제 버튼 (편집 모드) */}
          {isEdit ? (
            <Pressable onPress={handleDelete} style={styles.deleteBtn}>
              <Text style={[Type.body3, { color: Colors.status.danger }]}>전략 삭제</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg.base,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.page,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.page,
    paddingVertical: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxl * 2,
  },
  section: {
    gap: Spacing.xs,
  },
  paramGroup: {
    gap: Spacing.md,
  },
  selectedChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  searchResults: {
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border.base,
    overflow: 'hidden',
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  searchResultRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  saveBtn: {
    borderRadius: Radius.md,
    marginTop: Spacing.sm,
  },
  deleteBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
  },
});
