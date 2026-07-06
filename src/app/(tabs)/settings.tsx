/**
 * 설정 탭 화면
 * 소유: Sonnet #5
 */
import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { loadKisCredentials } from '@/core/storage';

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
import { Colors, Type, Spacing, Radius } from '@/constants/theme';
import { resetSimulation } from '@/core/broker/sim/simBroker';
import { showAlert, showConfirm } from '@/core/utils/dialog';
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
  // 등록된 상태에서 '키 재등록'을 눌러 폼을 다시 여는 편집 모드
  const [kisEditing, setKisEditing] = useState(false);
  // 연동 완료 카드에 보여줄 마스킹 요약 (원문은 표시하지 않음)
  const [maskedKis, setMaskedKis] = useState<{ appKey: string; account: string } | null>(null);

  useEffect(() => {
    // 미등록 상태에서는 카드가 렌더되지 않으므로 클리어 불필요(동기 setState 금지 규칙).
    if (!kisConfigured) return;
    let cancelled = false;
    loadKisCredentials().then((c) => {
      if (cancelled || !c) return;
      setMaskedKis({
        appKey: `${c.appKey.slice(0, 4)}••••••••`,
        account: `${c.accountNo.slice(0, 4)}****-${c.accountProductCode}`,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [kisConfigured, kisEditing]);

  // 안전장치 입력 상태 (원 단위 문자열).
  // RootLayout이 hydrateAll() 완료 전에는 화면을 렌더하지 않으므로
  // 마운트 시점의 safety는 이미 영속 값이다 — 동기화 effect 불필요.
  const [dailyLossInput, setDailyLossInput] = useState(() =>
    String(safety.dailyLossLimit),
  );
  const [maxOrderInput, setMaxOrderInput] = useState(() =>
    String(safety.maxOrderAmount),
  );

  // 소액 실전 추천 설정용 — 실전 투자 원금 입력
  const [capitalInput, setCapitalInput] = useState('');

  const handleModeSelect = useCallback(
    async (next: MarketMode) => {
      if (next === mode) return;

      // KIS 모드(모의/실전)는 자격증명 선등록이 전제 — 실패할 확인창 대신 즉시 안내.
      if (next !== 'sim' && !kisConfigured) {
        showAlert('KIS 연동 필요', 'KIS OpenAPI 자격증명을 먼저 저장하세요.');
        return;
      }

      if (next === 'real') {
        const ok = await showConfirm({
          title: 'KIS 실전투자 전환',
          message: '실제 주문이 전송됩니다. 모든 책임은 사용자에게 있습니다.',
          confirmText: '전환',
          destructive: true,
        });
        if (!ok) return;
      }

      try {
        await setMode(next);
      } catch {
        showAlert('KIS 연동 필요', 'KIS OpenAPI 자격증명을 먼저 저장하세요.');
      }
    },
    [mode, kisConfigured, setMode],
  );

  const handleSaveKis = useCallback(async () => {
    if (!appKey.trim() || !appSecret.trim() || !accountNo.trim()) {
      showAlert('입력 오류', '앱키, 앱시크릿, 계좌번호를 모두 입력하세요.');
      return;
    }
    if (accountNo.replace(/-/g, '').length < 8) {
      showAlert('입력 오류', '계좌번호를 8자리 이상 입력하세요.');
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
      showAlert('저장 완료', 'KIS OpenAPI 자격증명이 저장되었습니다.');
      setAppKey('');
      setAppSecret('');
      setAccountNo('');
      setAccountProductCode('01');
      setKisEditing(false); // 저장 성공 → 연동 완료 카드로 전환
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
      showAlert('저장 실패', e instanceof Error ? e.message : '오류가 발생했습니다.');
    } finally {
      setKisLoading(false);
    }
  }, [appKey, appSecret, accountNo, accountProductCode, saveKisCredentials, clearKisCredentials]);

  const handleClearKis = useCallback(async () => {
    const ok = await showConfirm({
      title: 'KIS 연동 해제',
      message: 'KIS OpenAPI 자격증명을 삭제합니다. 계속하시겠습니까?',
      confirmText: '해제',
      destructive: true,
    });
    if (!ok) return;
    await clearKisCredentials();
    showAlert('해제 완료', 'KIS 연동이 해제되었습니다. 시뮬레이션 모드로 전환됩니다.');
  }, [clearKisCredentials]);

  // 소액 실전 추천: 원금 비례로 일일 손실 한도(10%)·1회 최대 주문(50%) 산정.
  // 원금 10만원에 일일 손실 한도가 50만원이면 안전장치가 무의미하므로,
  // 실전 사용 전 원금에 맞춘 보수적 기본값을 한 번에 잡아준다.
  const applySmallCapPreset = useCallback(() => {
    const capital = parseInt(capitalInput.replace(/,/g, ''), 10);
    if (isNaN(capital) || capital < 10000) {
      showAlert('입력 오류', '실전 투자 원금을 10,000원 이상으로 입력하세요.');
      return;
    }
    const round1k = (n: number) => Math.max(1000, Math.round(n / 1000) * 1000);
    const daily = round1k(capital * 0.1);
    const maxOrder = round1k(capital * 0.5);
    setDailyLossInput(String(daily));
    setMaxOrderInput(String(maxOrder));
    updateSafety({ dailyLossLimit: daily, maxOrderAmount: maxOrder });
    showAlert(
      '소액 실전 추천 적용',
      `원금 ${capital.toLocaleString('ko-KR')}원 기준\n` +
        `· 일일 손실 한도: ${daily.toLocaleString('ko-KR')}원 (10%)\n` +
        `· 1회 최대 주문: ${maxOrder.toLocaleString('ko-KR')}원 (50%)\n\n` +
        '저장되었습니다. 필요하면 아래에서 직접 조정하세요.',
    );
  }, [capitalInput, updateSafety]);

  const handleSafetySave = useCallback(() => {
    const daily = parseInt(dailyLossInput.replace(/,/g, ''), 10);
    const maxOrder = parseInt(maxOrderInput.replace(/,/g, ''), 10);
    if (isNaN(daily) || daily < 0) {
      showAlert('입력 오류', '일일 손실 한도를 올바르게 입력하세요.');
      return;
    }
    if (isNaN(maxOrder) || maxOrder < 0) {
      showAlert('입력 오류', '1회 최대 주문금액을 올바르게 입력하세요.');
      return;
    }
    updateSafety({ dailyLossLimit: daily, maxOrderAmount: maxOrder });
    showAlert('저장 완료', '안전장치 설정이 저장되었습니다.');
  }, [dailyLossInput, maxOrderInput, updateSafety]);

  const handleResetSim = useCallback(async () => {
    const ok = await showConfirm({
      title: '시뮬레이션 초기화',
      message: '가상 잔고와 모든 거래 기록이 삭제됩니다. 계속하시겠습니까?',
      confirmText: '초기화',
      destructive: true,
    });
    if (!ok) return;
    try {
      // 가상 잔고(현금 1억)·보유종목 리셋 — 거래기록 삭제와 별개 단계.
      await resetSimulation();
      await clearTrades();
      await refreshPortfolio();
      showAlert('초기화 완료', '시뮬레이션이 초기화되었습니다.');
    } catch {
      showAlert('오류', '초기화 중 오류가 발생했습니다.');
    }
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

      {/* 섹션 2: KIS OpenAPI 연동 — 등록 여부에 따라 요약 카드 ↔ 입력 폼 전환 */}
      <SectionHeader title="KIS OpenAPI 연동" />
      {kisConfigured && !kisEditing ? (
        <Card style={styles.card}>
          <View style={styles.kisDoneHeader}>
            <View style={styles.kisDoneBadge}>
              <Ionicons
                name="shield-checkmark"
                size={22}
                color={Colors.brand.primary}
              />
            </View>
            <View style={styles.kisDoneTitleWrap}>
              <Text style={[Type.body1, { color: Colors.text.title }]}>
                연동 완료
              </Text>
              <Text
                style={[Type.caption1, { color: Colors.text.alternative }]}
              >
                자격증명이 기기에 안전하게 저장되어 있어요
              </Text>
            </View>
          </View>

          <View style={styles.kisInfoBox}>
            <View style={styles.kisInfoRow}>
              <Text style={styles.kisInfoLabel}>앱키</Text>
              <Text style={styles.kisInfoValue}>
                {maskedKis?.appKey ?? '••••••••'}
              </Text>
            </View>
            <View style={styles.kisInfoDivider} />
            <View style={styles.kisInfoRow}>
              <Text style={styles.kisInfoLabel}>계좌번호</Text>
              <Text style={styles.kisInfoValue}>
                {maskedKis?.account ?? '****'}
              </Text>
            </View>
          </View>

          <View style={styles.kisBtnRow}>
            <Button
              label="키 재등록"
              variant="secondary"
              size="md"
              onPress={() => setKisEditing(true)}
              style={styles.kisBtnHalf}
            />
            <Button
              label="연동 해제"
              variant="ghost"
              size="md"
              onPress={handleClearKis}
              style={styles.kisBtnHalf}
            />
          </View>
        </Card>
      ) : (
        <Card style={styles.card}>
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
          {kisEditing && (
            <Button
              label="취소"
              variant="ghost"
              onPress={() => setKisEditing(false)}
              fullWidth
              style={styles.btnGapSm}
            />
          )}
        </Card>
      )}

      {/* 섹션 3: 안전장치 */}
      <SectionHeader title="안전장치" />
      <Card style={styles.card}>
        {/* 소액 실전 추천 — 원금 비례 안전장치 자동 설정 */}
        <View style={styles.presetBox}>
          <Text style={[Type.label1, { color: Colors.text.title }]}>
            소액 실전 추천 설정
          </Text>
          <Text
            style={[
              Type.caption1,
              { color: Colors.text.alternative, marginTop: 2 },
            ]}
          >
            실전 투자 원금을 입력하면 원금에 맞춰 안전장치를 추천합니다 (손실
            한도 10% · 1회 주문 50%).
          </Text>
          <Input
            label="실전 투자 원금"
            value={capitalInput}
            onChangeText={setCapitalInput}
            placeholder="예: 100000"
            keyboardType="number-pad"
            suffix="원"
            style={styles.inputGap}
          />
          <Button
            label="추천값 적용"
            variant="secondary"
            onPress={applySmallCapPreset}
            fullWidth
            style={styles.btnGap}
          />
        </View>
        <View style={styles.separator} />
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
  kisDoneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  kisDoneBadge: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kisDoneTitleWrap: {
    flex: 1,
    gap: 2,
  },
  kisInfoBox: {
    backgroundColor: Colors.bg.surface,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
  },
  kisInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
  },
  kisInfoLabel: {
    ...Type.label2,
    color: Colors.text.alternative,
  },
  kisInfoValue: {
    ...Type.label1,
    color: Colors.text.title,
    fontVariant: ['tabular-nums'],
  },
  kisInfoDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border.base,
  },
  kisBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
  },
  kisBtnHalf: {
    flex: 1,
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
  presetBox: {
    backgroundColor: Colors.brand.tint,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  btnGapSm: {
    marginTop: Spacing.sm,
  },
  disclaimer: {
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
});
