/**
 * 온보딩 화면 — 다크 네이비 풀스크린 3스텝
 * 소유: Sonnet #5
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Button } from '@/components/ds';
import { Colors, Type, Spacing, Radius } from '@/constants/theme';
import { useSettingsStore } from '@/core/store/useSettingsStore';

const { width: SCREEN_W } = Dimensions.get('window');

type Step = 0 | 1 | 2;

export default function OnboardingScreen() {
  const router = useRouter();
  const completeOnboarding = useSettingsStore((s) => s.completeOnboarding);

  const [step, setStep] = useState<Step>(0);
  const [check1, setCheck1] = useState(false);
  const [check2, setCheck2] = useState(false);

  const canProceedStep1 = check1 && check2;

  const handleNext = () => {
    if (step === 0) {
      setStep(1);
    } else if (step === 1 && canProceedStep1) {
      setStep(2);
    }
  };

  const handleStart = () => {
    completeOnboarding();
    router.replace('/(tabs)' as never);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* 스텝 인디케이터 */}
      <View style={styles.stepIndicator}>
        {([0, 1, 2] as Step[]).map((s) => (
          <View
            key={s}
            style={[styles.dot, step === s && styles.dotActive]}
          />
        ))}
      </View>

      {/* 콘텐츠 영역 */}
      <View style={styles.content}>
        {step === 0 && <StepHero />}
        {step === 1 && (
          <StepConsent
            check1={check1}
            check2={check2}
            onCheck1={() => setCheck1((v) => !v)}
            onCheck2={() => setCheck2((v) => !v)}
          />
        )}
        {step === 2 && <StepMode />}
      </View>

      {/* 하단 CTA */}
      <View style={styles.footer}>
        {step < 2 ? (
          <Button
            label={step === 0 ? '다음' : '동의하고 계속'}
            onPress={handleNext}
            disabled={step === 1 && !canProceedStep1}
            fullWidth
          />
        ) : (
          <Button
            label="시작하기"
            onPress={handleStart}
            fullWidth
          />
        )}

        {step > 0 && (
          <Pressable
            onPress={() => setStep((prev) => (prev - 1) as Step)}
            style={styles.backBtn}
            hitSlop={12}
          >
            <Text style={[Type.label1, { color: Colors.text.assistive }]}>이전</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  );
}

// ── 스텝 0: 히어로 ──────────────────────────────────────────────────────
function StepHero() {
  return (
    <View style={styles.heroWrap}>
      {/* 브랜드 마크 */}
      <View style={styles.hexWrap}>
        <View style={styles.hexOuter}>
          <View style={styles.hexInner}>
            <Ionicons name="stats-chart" size={40} color={Colors.brand.primary} />
          </View>
        </View>
        {/* 장식 원 */}
        <View style={[styles.orbSm, { top: -8, right: -8 }]} />
        <View style={[styles.orbXs, { bottom: -4, left: 4 }]} />
      </View>

      <Text style={[Type.h1, styles.heroTitle]}>Setario</Text>
      <Text style={[Type.body2, styles.heroSubtitle]}>
        전략을 세팅하면, 시장이 답한다.{'\n'}BMB-LAB 주식 자동매매 시뮬레이터
      </Text>

      {/* 기능 뱃지 */}
      <View style={styles.badgeRow}>
        {['가상 시뮬레이션', '전략 자동매매', 'KIS 연동'].map((label) => (
          <View key={label} style={styles.badge}>
            <Text style={[Type.caption1, { color: Colors.brand.primary }]}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── 스텝 1: 유의사항 동의 ───────────────────────────────────────────────
interface StepConsentProps {
  check1: boolean;
  check2: boolean;
  onCheck1: () => void;
  onCheck2: () => void;
}

function StepConsent({ check1, check2, onCheck1, onCheck2 }: StepConsentProps) {
  return (
    <View style={styles.consentWrap}>
      <Text style={[Type.h2, styles.stepTitle]}>이용 전 확인사항</Text>
      <Text style={[Type.body3, styles.stepDesc]}>
        서비스를 이용하기 전에 아래 내용을 반드시 확인하고 동의해 주세요.
      </Text>

      <CheckItem
        checked={check1}
        onPress={onCheck1}
        label="투자 손실의 책임은 본인에게 있음을 이해했습니다"
      />
      <CheckItem
        checked={check2}
        onPress={onCheck2}
        label="본 앱은 기본적으로 가상 자산 시뮬레이션으로 동작함을 확인했습니다"
      />

      <View style={styles.consentNote}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={Colors.text.assistive}
        />
        <Text style={[Type.caption1, { color: Colors.text.assistive, flex: 1 }]}>
          두 항목 모두 동의해야 다음 단계로 진행할 수 있습니다.
        </Text>
      </View>
    </View>
  );
}

interface CheckItemProps {
  checked: boolean;
  onPress: () => void;
  label: string;
}

function CheckItem({ checked, onPress, label }: CheckItemProps) {
  return (
    <Pressable onPress={onPress} style={styles.checkItem}>
      <View style={[styles.checkBox, checked && styles.checkBoxActive]}>
        {checked && <Ionicons name="checkmark" size={14} color={Colors.text.white} />}
      </View>
      <Text style={[Type.body3, { color: Colors.text.white, flex: 1, lineHeight: 22 }]}>
        {label}
      </Text>
    </Pressable>
  );
}

// ── 스텝 2: 시작 모드 선택 ─────────────────────────────────────────────
function StepMode() {
  return (
    <View style={styles.modeWrap}>
      <Text style={[Type.h2, styles.stepTitle]}>시작 방법 선택</Text>
      <Text style={[Type.body3, styles.stepDesc]}>
        언제든지 설정에서 KIS 연동으로 전환할 수 있습니다.
      </Text>

      {/* 추천 카드: 시뮬레이션 */}
      <View style={[styles.modeCard, styles.modeCardHighlight]}>
        <View style={styles.modeCardHeader}>
          <View style={styles.modeIconBg}>
            <Ionicons name="shield-checkmark" size={22} color={Colors.brand.primary} />
          </View>
          <View style={styles.recommendBadge}>
            <Text style={[Type.caption1, { color: Colors.brand.primary }]}>추천</Text>
          </View>
        </View>
        <Text style={[Type.body1, { color: Colors.text.white, marginTop: Spacing.sm }]}>
          시뮬레이션으로 시작
        </Text>
        <Text style={[Type.label2, { color: Colors.text.assistive, marginTop: 4 }]}>
          가상 자산 1억원 · 실제 손실 없음{'\n'}언제든 실제 연동 전환 가능
        </Text>
      </View>

      {/* 안내 카드: KIS 연동 */}
      <View style={styles.modeCard}>
        <View style={styles.modeCardHeader}>
          <View style={[styles.modeIconBg, { backgroundColor: Colors.bg.navySoft }]}>
            <Ionicons name="link" size={22} color={Colors.text.assistive} />
          </View>
        </View>
        <Text style={[Type.body1, { color: Colors.text.white, marginTop: Spacing.sm }]}>
          KIS 연동은 나중에 설정에서
        </Text>
        <Text style={[Type.label2, { color: Colors.text.assistive, marginTop: 4 }]}>
          KIS OpenAPI 앱키를 발급받은 후{'\n'}설정 탭에서 언제든지 등록할 수 있습니다.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bg.navy,
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.bg.navySoft,
  },
  dotActive: {
    width: 20,
    backgroundColor: Colors.brand.primary,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.page,
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.page,
    paddingBottom: Spacing.xxl,
    gap: Spacing.sm,
  },
  backBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },

  // 스텝 0 히어로
  heroWrap: {
    alignItems: 'center',
    gap: Spacing.lg,
  },
  hexWrap: {
    position: 'relative',
    width: 100,
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hexOuter: {
    width: 88,
    height: 88,
    borderRadius: Radius.xl,
    backgroundColor: Colors.bg.navySoft,
    borderWidth: 1.5,
    borderColor: Colors.brand.dark,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '15deg' }],
  },
  hexInner: {
    transform: [{ rotate: '-15deg' }],
  },
  orbSm: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 16 / 2,
    backgroundColor: Colors.brand.primary,
    opacity: 0.6,
  },
  orbXs: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 8 / 2,
    backgroundColor: Colors.brand.bright,
    opacity: 0.4,
  },
  heroTitle: {
    color: Colors.text.white,
    letterSpacing: 1,
  },
  heroSubtitle: {
    color: Colors.text.assistive,
    textAlign: 'center',
    lineHeight: 26,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  badge: {
    backgroundColor: Colors.bg.navySoft,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.brand.dark,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },

  // 스텝 1 동의
  consentWrap: {
    gap: Spacing.lg,
  },
  stepTitle: {
    color: Colors.text.white,
  },
  stepDesc: {
    color: Colors.text.assistive,
    lineHeight: 22,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: Colors.bg.navySoft,
    borderRadius: Radius.md,
    padding: Spacing.lg,
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: Colors.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkBoxActive: {
    backgroundColor: Colors.brand.primary,
    borderColor: Colors.brand.primary,
  },
  consentNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },

  // 스텝 2 모드 선택
  modeWrap: {
    gap: Spacing.lg,
  },
  modeCard: {
    backgroundColor: Colors.bg.navySoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border.base,
  },
  modeCardHighlight: {
    borderColor: Colors.brand.primary,
    borderWidth: 1.5,
  },
  modeCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modeIconBg: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.brand.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendBadge: {
    backgroundColor: Colors.brand.tint,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
});
