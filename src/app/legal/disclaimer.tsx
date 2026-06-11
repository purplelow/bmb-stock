/**
 * 투자 유의사항 · 면책 고지 화면
 * 소유: Sonnet #5
 */
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '@/components/ds';
import { Colors, Type, Spacing } from '@/constants/theme';

export default function DisclaimerScreen() {
  const router = useRouter();

  return (
    <Screen scroll padded bg={Colors.bg.base}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text.primary} />
        </Pressable>
        <Text style={[Type.h2, { color: Colors.text.title }]}>
          투자 유의사항 · 면책 고지
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={[Type.caption1, styles.lastUpdated]}>
        최종 업데이트: 2026년 1월 1일
      </Text>

      <Section number="제1조" title="서비스의 성격 및 목적">
        <Para>
          퀀트랩(QuantLab, 이하 &lsquo;본 앱&rsquo; 또는 &lsquo;서비스&rsquo;)은 BMB-LAB이 제공하는 서비스로서, 사용자가 주식 자동매매 전략을 학습하고 시뮬레이션할 수 있도록 설계된 소프트웨어 애플리케이션입니다. 본 앱은 투자 자문업, 투자 일임업, 금융투자업 등 어떠한 형태의 인가·등록이 필요한 금융 서비스도 제공하지 않으며, 자본시장과 금융투자업에 관한 법률에 따른 금융투자상품 매매를 직접 중개하거나 대리하지 않습니다.
        </Para>
        <Para>
          본 앱이 제공하는 전략 신호, 수익률 시뮬레이션, 종목 정보 등 모든 콘텐츠는 교육·참고 목적에 한하며, 이를 특정 종목의 매매 권유 또는 투자 조언으로 해석해서는 안 됩니다.
        </Para>
      </Section>

      <Section number="제2조" title="시뮬레이션 모드의 본질">
        <Para>
          본 앱의 기본 동작 모드는 시뮬레이션(가상 매매)입니다. 시뮬레이션 모드에서는 실제 주식 시장과 연결되지 않으며, 가상의 초기 자본(1억원)을 바탕으로 모의 거래가 이루어집니다.
        </Para>
        <Para>
          시뮬레이션에서 사용되는 가격 데이터는 앱 내장 샘플 데이터 또는 지연 시세를 기반으로 하며, 실시간 체결가와 다를 수 있습니다. 시뮬레이션 결과는 실제 투자 성과를 보장하지 않으며, 과거 시뮬레이션 수익률이 미래 실제 수익률을 예측하지 않습니다.
        </Para>
        <Para>
          시뮬레이션 모드에서 발생한 가상 수익 또는 손실은 법적·경제적 효력을 갖지 않으며, 실제 금전적 거래와 무관합니다.
        </Para>
      </Section>

      <Section number="제3조" title="KIS OpenAPI 연동 시 사용자 책임">
        <Para>
          본 앱은 사용자의 선택에 따라 한국투자증권 KIS OpenAPI와 연동하여 실제 모의투자(VTS) 또는 실전투자 주문을 전송하는 기능을 제공합니다. 이 기능을 활성화하면 실제 증권 계좌에 영향을 미치는 거래가 발생할 수 있습니다.
        </Para>
        <Para>
          KIS OpenAPI 연동 시 사용되는 앱키(App Key), 앱시크릿(App Secret), 계좌번호 등의 자격증명은 사용자가 직접 발급받아 입력하며, 본 앱은 해당 자격증명을 기기 내 보안 저장소(iOS Keychain / Android Keystore)에만 저장합니다. 자격증명의 분실, 유출, 오용으로 인한 모든 피해의 책임은 전적으로 사용자 본인에게 있습니다.
        </Para>
        <Para>
          자동매매 전략의 설정, 활성화, 예산 배분, 주문 수량 등 모든 매개변수는 사용자가 직접 설정하며, 이로 인해 발생하는 실제 투자 손실에 대하여 앱 개발자는 일체의 책임을 지지 않습니다.
        </Para>
      </Section>

      <Section number="제4조" title="투자 위험 고지">
        <Para>
          주식 투자에는 원금 손실의 위험이 있으며, 자동매매 전략을 사용하더라도 손실을 방지하거나 수익을 보장할 수 없습니다. 다음의 위험 요인을 반드시 숙지하시기 바랍니다.
        </Para>
        <BulletItem>시장 위험: 주가는 다양한 경제·정치·심리적 요인으로 예측 불가능하게 변동할 수 있습니다.</BulletItem>
        <BulletItem>시스템 위험: 앱 오류, 네트워크 장애, API 서버 점검 등으로 인해 자동매매가 의도치 않게 실행되거나 중단될 수 있습니다.</BulletItem>
        <BulletItem>전략 위험: 본 앱에서 제공하는 전략(이동평균, RSI, 목표밴드, 트레일링스톱 등)은 과거 데이터를 기반으로 하며, 시장 환경 변화에 따라 효과가 다를 수 있습니다.</BulletItem>
        <BulletItem>유동성 위험: 소형주·비인기 종목의 경우 호가 불일치로 지정가 주문이 원하는 가격에 체결되지 않을 수 있습니다.</BulletItem>
        <BulletItem>체결 가격 추정: KIS API 주문 응답에는 체결가가 포함되지 않아, 직전 시세로 추정 기록됩니다. 실제 체결 가격과 다를 수 있습니다.</BulletItem>
      </Section>

      <Section number="제5조" title="면책 조항">
        <Para>
          본 앱 및 그 개발자는 다음을 포함한 어떠한 손해에 대해서도 법적 책임을 지지 않습니다: 직접 손실, 간접 손실, 부수적 손해, 파생적 손해, 기회 비용, 데이터 손실 등. 이는 앱 사용·미사용·오작동에 기인하는 경우를 포함합니다.
        </Para>
        <Para>
          본 앱은 &lsquo;있는 그대로(AS-IS)&rsquo; 제공되며, 상품성, 특정 목적 적합성, 비침해성에 관한 명시적·묵시적 보증을 하지 않습니다.
        </Para>
        <Para>
          관련 법령이 허용하는 최대한도 내에서, 본 앱의 누적 책임은 사용자가 해당 서비스를 위해 지급한 금액(무료 서비스의 경우 0원)을 초과하지 않습니다.
        </Para>
      </Section>

      <Section number="제6조" title="관련 법령 및 준거법">
        <Para>
          본 고지는 대한민국 법령, 특히 자본시장과 금융투자업에 관한 법률, 전자상거래 등에서의 소비자보호에 관한 법률을 준거로 합니다. 본 고지와 관련한 분쟁이 발생할 경우, 대한민국 법원을 전속 관할 법원으로 합니다.
        </Para>
      </Section>

      <Section number="제7조" title="고지 내용의 변경">
        <Para>
          본 면책 고지는 서비스 변경, 법령 개정 등의 사유로 사전 통지 없이 수정될 수 있습니다. 변경 후 앱을 계속 사용하면 변경된 내용에 동의한 것으로 간주합니다.
        </Para>
      </Section>

      <View style={styles.footer}>
        <Text style={[Type.caption1, { color: Colors.text.assistive, textAlign: 'center' }]}>
          본 앱은 투자 자문·일임 서비스가 아니며,{'\n'}
          모든 투자 판단과 결과의 책임은 사용자 본인에게 있습니다.
        </Text>
      </View>
    </Screen>
  );
}

// ── 유틸 컴포넌트 ──────────────────────────────────────────────────────

interface SectionProps {
  number: string;
  title: string;
  children: React.ReactNode;
}

function Section({ number, title, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text style={[Type.body1, styles.sectionTitle]}>
        {number} {title}
      </Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Para({ children }: { children: React.ReactNode }) {
  return (
    <Text style={[Type.body3, styles.para]}>{children}</Text>
  );
}

function BulletItem({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bulletRow}>
      <Text style={[Type.body3, styles.bullet]}>•</Text>
      <Text style={[Type.body3, styles.bulletText]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  backBtn: {
    marginRight: Spacing.sm,
  },
  headerSpacer: {
    width: 34,
  },
  lastUpdated: {
    color: Colors.text.assistive,
    marginBottom: Spacing.xl,
  },
  section: {
    marginBottom: Spacing.xxl,
  },
  sectionTitle: {
    color: Colors.text.title,
    marginBottom: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.brand.tint,
  },
  sectionBody: {
    gap: Spacing.md,
  },
  para: {
    color: Colors.text.primary,
    lineHeight: 24,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bullet: {
    color: Colors.brand.primary,
    lineHeight: 24,
  },
  bulletText: {
    flex: 1,
    color: Colors.text.primary,
    lineHeight: 24,
  },
  footer: {
    paddingVertical: Spacing.xxl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.base,
    marginTop: Spacing.lg,
  },
});
