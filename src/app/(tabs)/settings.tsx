/**
 * 설정 탭 화면
 * 소유: Sonnet #5
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';

import {
  Screen,
  Card,
  Button,
  Input,
  ToggleRow,
  ListRow,
  SectionHeader,
  Segmented,
} from '@/components/ds';
import { Colors, Type, Spacing } from '@/constants/theme';
import { useSettingsStore } from '@/core/store/useSettingsStore';
import { useTradeStore } from '@/core/store/useTradeStore';
import { usePortfolioStore } from '@/core/store/usePortfolioStore';
import { MarketMode, KisCredentials } from '@/core/types';

const TICK_OPTIONS = [
  { label: '30초', value: '30' },
  { label: '1분', value: '60' },
  { label: '5분', value: '300' },
];

const MODE_LABELS: Record<MarketMode, string> = {
  sim: '시뮬레이션',
  vts: 'KIS 모의투자',
  real: 'KIS 실전투자',
};

export default function SettingsScreen() {
  const router = useRouter();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const mode = useSettingsStore((s) => s.mode);
  const safety = useSettingsStore((s) => s.safety);
  const kisConfigured = useSettingsStore((s) => s.kisConfigured);
  const setMode = useSettingsStore((s) => s.setMode);
  const updateSafety = useSettingsStore((s) => s.updateSafety);
  const saveKisCredentials = useSettingsStore((s) => s.saveKisCredentials);
  const clearKisCredentials = useSettingsStore((s) => s.clearKisCredentials);
  const { clearAll: clearTrades } = useTradeStore();
  const { refresh: refreshPortfolio } = usePortfolioStore();

  // KIS 폼 상태
  const [appKey, setAppKey] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountProductCode, setAccountProductCode] = useState('01');
  const [kisLoading, setKisLoading] = useState(false);

  // 안전장치 입력 상태 (원 단위 문자열).
  // RootLayout이 hydrateAll() 완료 전에는 화면을 렌더하지 않으므로
  // 마운트 시점의 safety는 이미 영속 값이다 — 동기화 effect 불필요.
  const [dailyLossInput, setDailyLossInput] = useState(() =>
    String(safety.dailyLossLimit),
  );
  const [maxOrderInput, setMaxOrderInput] = useState(() =>
    String(safety.maxOrderAmount),
  );

  const handleModeSelect = useCallback(
    async (next: MarketMode) => {
      if (next === mode) return;

      if (next === 'real') {
        Alert.alert(
          'KIS 실전투자 전환',
          '실제 주문이 전송됩니다. 모든 책임은 사용자에게 있습니다.',
          [
            { text: '취소', style: 'cancel' },
            {
              text: '확인',
              style: 'destructive',
              onPress: async () => {
                try {
                  await setMode('real');
                } catch (e) {
                  Alert.alert(
                    'KIS 연동 필요',
                    'KIS OpenAPI 자격증명을 먼저 저장하세요.',
                  );
                }
              },
            },
          ],
        );
        return;
      }

      if (next === 'vts' && !kisConfigured) {
        Alert.alert(
          'KIS 연동 필요',
          'KIS OpenAPI 자격증명을 먼저 저장하세요.',
        );
        return;
      }

      try {
        await setMode(next);
      } catch (e) {
        Alert.alert(
          'KIS 연동 필요',
          'KIS OpenAPI 자격증명을 먼저 저장하세요.',
        );
      }
    },
    [mode, kisConfigured, setMode],
  );

  const handleSaveKis = useCallback(async () => {
    if (!appKey.trim() || !appSecret.trim() || !accountNo.trim()) {
      Alert.alert('입력 오류', '앱키, 앱시크릿, 계좌번호를 모두 입력하세요.');
      return;
    }
    if (accountNo.replace(/-/g, '').length < 8) {
      Alert.alert('입력 오류', '계좌번호를 8자리 이상 입력하세요.');
      return;
    }

    setKisLoading(true);
    const wasConfigured = useSettingsStore.getState().kisConfigured;
    try {
      const creds: KisCredentials = {
        appKey: appKey.trim(),
        appSecret: appSecret.trim(),
        accountNo: accountNo.trim(),
        accountProductCode: accountProductCode.trim() || '01',
      };
      await saveKisCredentials(creds);
      Alert.alert('저장 완료', 'KIS OpenAPI 자격증명이 저장되었습니다.');
      setAppKey('');
      setAppSecret('');
      setAccountNo('');
      setAccountProductCode('01');
    } catch (e) {
      // 저장 도중 브로커 재구성 실패 시 kisConfigured가 true로 남는
      // 상태 불일치 방지 — 이번 시도에서 플래그가 켜졌다면 롤백.
      if (!wasConfigured && useSettingsStore.getState().kisConfigured) {
        try {
          await clearKisCredentials();
        } catch {
          // 롤백 실패 시 다음 hydrate에서 자격증명 부재로 sim 폴백된다.
        }
      }
      Alert.alert('저장 실패', e instanceof Error ? e.message : '오류가 발생했습니다.');
    } finally {
      setKisLoading(false);
    }
  }, [appKey, appSecret, accountNo, accountProductCode, saveKisCredentials, clearKisCredentials]);

  const handleClearKis = useCallback(() => {
    Alert.alert(
      'KIS 연동 해제',
      'KIS OpenAPI 자격증명을 삭제합니다. 계속하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '해제',
          style: 'destructive',
          onPress: async () => {
            await clearKisCredentials();
            Alert.alert('해제 완료', 'KIS 연동이 해제되었습니다. 시뮬레이션 모드로 전환됩니다.');
          },
        },
      ],
    );
  }, [clearKisCredentials]);

  const handleSafetySave = useCallback(() => {
    const daily = parseInt(dailyLossInput.replace(/,/g, ''), 10);
    const maxOrder = parseInt(maxOrderInput.replace(/,/g, ''), 10);
    if (isNaN(daily) || daily < 0) {
      Alert.alert('입력 오류', '일일 손실 한도를 올바르게 입력하세요.');
      return;
    }
    if (isNaN(maxOrder) || maxOrder < 0) {
      Alert.alert('입력 오류', '1회 최대 주문금액을 올바르게 입력하세요.');
      return;
    }
    updateSafety({ dailyLossLimit: daily, maxOrderAmount: maxOrder });
    Alert.alert('저장 완료', '안전장치 설정이 저장되었습니다.');
  }, [dailyLossInput, maxOrderInput, updateSafety]);

  const handleResetSim = useCallback(() => {
    Alert.alert(
      '시뮬레이션 초기화',
      '가상 잔고와 모든 거래 기록이 삭제됩니다. 계속하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearTrades();
              await refreshPortfolio();
              Alert.alert('초기화 완료', '시뮬레이션이 초기화되었습니다.');
            } catch (e) {
              Alert.alert('오류', '초기화 중 오류가 발생했습니다.');
            }
          },
        },
      ],
    );
  }, [clearTrades, refreshPortfolio]);

  if (!hydrated) {
    return (
      <Screen>
        <View style={styles.loadingCenter}>
          <ActivityIndicator color={Colors.brand.primary} size="large" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll padded bg={Colors.bg.surface}>
      {/* 페이지 타이틀 */}
      <View style={styles.pageHeader}>
        <Text style={[Type.h1, { color: Colors.text.title }]}>설정</Text>
      </View>

      {/* 섹션 1: 거래 모드 */}
      <SectionHeader title="거래 모드" />
      <Card style={styles.card}>
        <View style={styles.modeCurrentRow}>
          <Text style={[Type.caption1, { color: Colors.text.alternative }]}>현재 모드</Text>
          <View style={styles.modeChip}>
            <Text style={[Type.label2, { color: Colors.brand.primary }]}>
              {MODE_LABELS[mode]}
            </Text>
          </View>
        </View>

        {(['sim', 'vts', 'real'] as MarketMode[]).map((m, idx, arr) => (
          <ModeRow
            key={m}
            label={MODE_LABELS[m]}
            subtitle={
              m === 'sim'
                ? '가상 자산 1억원으로 시뮬레이션'
                : m === 'vts'
                ? 'KIS 모의투자 서버 연동 (실제 주문 아님)'
                : 'KIS 실전투자 연동 (실제 주문 발생)'
            }
            selected={mode === m}
            onPress={() => handleModeSelect(m)}
            divider={idx < arr.length - 1}
            danger={m === 'real'}
          />
        ))}
      </Card>

      {/* 섹션 2: KIS OpenAPI 연동 */}
      <SectionHeader title="KIS OpenAPI 연동" />
      <Card style={styles.card}>
        {kisConfigured && (
          <View style={styles.kisStatusRow}>
            <View style={styles.kisRegisteredDot} />
            <Text style={[Type.label2, { color: Colors.brand.primary }]}>
              자격증명 등록됨
            </Text>
          </View>
        )}
        <Input
          label="앱키 (App Key)"
          value={appKey}
          onChangeText={setAppKey}
          placeholder="발급받은 앱키를 입력하세요"
          autoCapitalize="none"
          style={styles.inputGap}
        />
        <Input
          label="앱시크릿 (App Secret)"
          value={appSecret}
          onChangeText={setAppSecret}
          placeholder="발급받은 앱시크릿을 입력하세요"
          secureTextEntry
          autoCapitalize="none"
          style={styles.inputGap}
        />
        <Input
          label="계좌번호 (앞 8자리)"
          value={accountNo}
          onChangeText={setAccountNo}
          placeholder="12345678"
          keyboardType="number-pad"
          style={styles.inputGap}
        />
        <Input
          label="상품코드 (기본 01)"
          value={accountProductCode}
          onChangeText={setAccountProductCode}
          placeholder="01"
          keyboardType="number-pad"
          style={styles.inputGap}
        />
        <Button
          label="저장"
          onPress={handleSaveKis}
          loading={kisLoading}
          fullWidth
          style={styles.btnGap}
        />
        {kisConfigured && (
          <Button
            label="연동 해제"
            variant="ghost"
            onPress={handleClearKis}
            fullWidth
            style={styles.btnGapSm}
          />
        )}
      </Card>

      {/* 섹션 3: 안전장치 */}
      <SectionHeader title="안전장치" />
      <Card style={styles.card}>
        <ToggleRow
          title="킬스위치"
          description="모든 자동 주문 즉시 차단"
          value={safety.killSwitch}
          onValueChange={(v) => updateSafety({ killSwitch: v })}
        />
        <View style={styles.separator} />
        <Input
          label="일일 손실 한도"
          value={dailyLossInput}
          onChangeText={setDailyLossInput}
          placeholder="500000"
          keyboardType="number-pad"
          suffix="원"
          style={styles.inputGap}
        />
        <Input
          label="1회 최대 주문금액"
          value={maxOrderInput}
          onChangeText={setMaxOrderInput}
          placeholder="1000000"
          keyboardType="number-pad"
          suffix="원"
          style={styles.inputGap}
        />
        <View style={styles.inputGap}>
          <Text style={[Type.label1, { color: Colors.text.secondary, marginBottom: Spacing.xs }]}>
            평가 주기
          </Text>
          <Segmented
            options={TICK_OPTIONS}
            value={String(safety.tickIntervalSec)}
            onChange={(v) =>
              updateSafety({ tickIntervalSec: parseInt(v, 10) })
            }
          />
        </View>
        <Button
          label="안전장치 저장"
          variant="secondary"
          onPress={handleSafetySave}
          fullWidth
          style={styles.btnGap}
        />
      </Card>

      {/* 섹션 4: 알림 */}
      <SectionHeader title="알림" />
      <Card style={styles.card}>
        <ListRow
          title="체결 알림"
          subtitle="자동매매 체결 시 푸시 알림을 보냅니다"
          divider={false}
        />
      </Card>

      {/* 섹션 5: 데이터 */}
      <SectionHeader title="데이터" />
      <Card style={styles.card}>
        <ListRow
          title="시뮬레이션 초기화"
          subtitle="가상 잔고 및 모든 거래 기록 삭제"
          onPress={handleResetSim}
          chevron={false}
          divider={false}
          right={
            <Text style={[Type.label1, { color: Colors.status.danger }]}>초기화</Text>
          }
        />
      </Card>

      {/* 섹션 6: 약관·정보 */}
      <SectionHeader title="약관 · 정보" />
      <Card style={styles.card}>
        <ListRow
          title="투자 유의사항 · 면책 고지"
          onPress={() => router.push('/legal/disclaimer' as never)}
          chevron
        />
        <ListRow
          title="개인정보처리방침"
          onPress={() => router.push('/legal/privacy' as never)}
          chevron
        />
        <ListRow
          title="앱 버전"
          rightText="1.0.0"
          divider={false}
        />
      </Card>

      {/* 하단 면책 캡션 */}
      <View style={styles.disclaimer}>
        <Text style={[Type.caption1, { color: Colors.text.assistive, textAlign: 'center' }]}>
          본 앱은 투자 자문·일임 서비스가 아니며, 모든 투자 판단과 결과의{'\n'}
          책임은 사용자 본인에게 있습니다.
        </Text>
      </View>
    </Screen>
  );
}

// ── 거래 모드 선택 행 ──────────────────────────────────────────────────
interface ModeRowProps {
  label: string;
  subtitle: string;
  selected: boolean;
  onPress: () => void;
  divider: boolean;
  danger?: boolean;
}

function ModeRow({ label, subtitle, selected, onPress, divider, danger }: ModeRowProps) {
  return (
    <ListRow
      title={label}
      subtitle={subtitle}
      onPress={onPress}
      divider={divider}
      right={
        <View
          style={[
            styles.radioOuter,
            selected && {
              borderColor: danger ? Colors.status.danger : Colors.brand.primary,
            },
          ]}
        >
          {selected && (
            <View
              style={[
                styles.radioInner,
                { backgroundColor: danger ? Colors.status.danger : Colors.brand.primary },
              ]}
            />
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageHeader: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  card: {
    marginBottom: Spacing.lg,
  },
  modeCurrentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
    marginBottom: Spacing.xs,
  },
  modeChip: {
    backgroundColor: Colors.brand.tint,
    borderRadius: 999,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  kisStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border.light,
  },
  kisRegisteredDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.brand.primary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.light,
    marginVertical: Spacing.xs,
  },
  inputGap: {
    marginTop: Spacing.md,
  },
  btnGap: {
    marginTop: Spacing.lg,
  },
  btnGapSm: {
    marginTop: Spacing.sm,
  },
  disclaimer: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
});
