/**
 * 개인정보처리방침 화면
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

export default function PrivacyScreen() {
  const router = useRouter();

  return (
    <Screen scroll padded bg={Colors.bg.base}>
      {/* 헤더 */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={Colors.text.primary} />
        </Pressable>
        <Text style={[Type.h2, { color: Colors.text.title }]}>개인정보처리방침</Text>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={[Type.caption1, styles.lastUpdated]}>
        최종 업데이트: 2026년 1월 1일 · 시행일: 2026년 1월 1일
      </Text>

      <Para>
        세타리오(Setario, 이하 &lsquo;본 앱&rsquo; 또는 &lsquo;서비스&rsquo;)은 사용자의 개인정보를 매우 중요하게 생각합니다. 본 개인정보처리방침은 본 앱이 어떤 정보를 수집하고, 어떻게 사용하며, 어떻게 보호하는지에 대하여 설명합니다. 서비스를 이용함으로써 본 방침에 동의한 것으로 간주합니다.
      </Para>

      <Section number="제1조" title="수집하는 개인정보 항목">
        <Para>
          본 앱은 원칙적으로 사용자의 개인정보를 수집하지 않습니다. 앱의 모든 핵심 데이터(투자 전략, 거래 기록, 잔고 시뮬레이션 결과, 설정값 등)는 사용자의 기기 내부(로컬 스토리지)에만 저장되며, 외부 서버로 전송되지 않습니다.
        </Para>
        <Para>
          다만, KIS OpenAPI 연동 기능을 선택한 경우 다음 정보가 기기 내 보안 저장소에 저장됩니다. 이 정보는 앱 외부로 전송되지 않으며, 사용자가 직접 입력하고 관리합니다.
        </Para>
        <BulletItem>한국투자증권 KIS OpenAPI 앱키(App Key)</BulletItem>
        <BulletItem>한국투자증권 KIS OpenAPI 앱시크릿(App Secret)</BulletItem>
        <BulletItem>증권 계좌번호(앞 8자리) 및 계좌상품코드</BulletItem>
      </Section>

      <Section number="제2조" title="개인정보 수집 방법">
        <Para>
          본 앱은 다음의 방법으로만 정보를 취급합니다.
        </Para>
        <BulletItem>
          사용자가 설정 화면에서 직접 입력한 KIS OpenAPI 자격증명을 기기의 보안 저장소(iOS Keychain / Android Keystore)에 암호화하여 저장합니다.
        </BulletItem>
        <BulletItem>
          투자 전략, 거래 기록, 앱 설정 등은 기기 내 AsyncStorage에 저장됩니다.
        </BulletItem>
        <BulletItem>
          앱은 사용자 계정 생성, 로그인, 회원가입 등의 절차를 요구하지 않으며, 사용자를 식별하는 어떠한 정보도 수집하지 않습니다.
        </BulletItem>
      </Section>

      <Section number="제3조" title="개인정보의 이용 목적">
        <Para>
          본 앱이 취급하는 정보의 이용 목적은 다음과 같습니다.
        </Para>
        <BulletItem>KIS OpenAPI 자격증명: 사용자가 선택한 경우에 한하여 한국투자증권 API에 인증 요청을 전송하기 위한 용도로만 사용됩니다.</BulletItem>
        <BulletItem>거래 기록 및 전략 데이터: 사용자에게 자신의 투자 시뮬레이션 내역 및 자동매매 성과를 표시하기 위한 용도로만 사용됩니다.</BulletItem>
        <BulletItem>앱 설정값: 사용자 선호 설정(안전장치, 거래 모드 등)을 앱 재실행 시 복원하기 위한 용도로만 사용됩니다.</BulletItem>
      </Section>

      <Section number="제4조" title="개인정보의 제3자 제공">
        <Para>
          본 앱은 사용자의 정보를 어떠한 제3자에게도 판매, 임대, 공유, 또는 이전하지 않습니다.
        </Para>
        <Para>
          단, 다음의 경우는 제3자 제공이 아닌 서비스 이용의 일환으로 간주됩니다.
        </Para>
        <BulletItem>
          KIS OpenAPI 직접 통신: 사용자가 KIS 연동을 활성화한 경우, 기기에서 한국투자증권 API 서버로 직접 인증 및 주문 요청이 전송됩니다. 이는 중개 서버 없이 기기와 한국투자증권 서버 간 직접 통신이며, 본 앱 개발자는 해당 통신에 접근하거나 이를 저장하지 않습니다.
        </BulletItem>
      </Section>

      <Section number="제5조" title="개인정보의 보유 및 파기">
        <Para>
          본 앱에 저장된 모든 데이터는 사용자의 기기에만 존재하며, 다음의 경우 삭제됩니다.
        </Para>
        <BulletItem>사용자가 앱을 기기에서 삭제(제거)하는 경우</BulletItem>
        <BulletItem>사용자가 설정 화면에서 &lsquo;KIS 연동 해제&rsquo;를 선택하는 경우 (KIS 자격증명 즉시 삭제)</BulletItem>
        <BulletItem>사용자가 설정 화면에서 &lsquo;시뮬레이션 초기화&rsquo;를 선택하는 경우 (거래 기록 및 시뮬레이션 데이터 삭제)</BulletItem>
        <BulletItem>기기 초기화 또는 앱 데이터 삭제를 수행하는 경우</BulletItem>
      </Section>

      <Section number="제6조" title="개인정보의 안전성 확보 조치">
        <Para>
          본 앱은 사용자 정보 보호를 위해 다음과 같은 기술적 조치를 취합니다.
        </Para>
        <BulletItem>
          KIS OpenAPI 자격증명(앱키, 앱시크릿, 계좌번호)은 운영체제가 제공하는 보안 저장소(iOS Keychain / Android Keystore)에 암호화하여 저장됩니다. 루팅·탈옥된 기기에서는 보안이 저하될 수 있으며, 해당 환경에서의 사용은 사용자 본인의 책임입니다.
        </BulletItem>
        <BulletItem>
          앱 자체 서버 또는 클라우드 데이터베이스가 없으므로, 서버 해킹·데이터 유출 위험이 없습니다.
        </BulletItem>
        <BulletItem>
          네트워크 통신(KIS API 호출)은 HTTPS를 통해 암호화됩니다.
        </BulletItem>
      </Section>

      <Section number="제7조" title="미성년자 이용">
        <Para>
          본 서비스는 주식 투자 시뮬레이션을 목적으로 하며, 만 19세 미만의 미성년자를 대상으로 하지 않습니다. 미성년자가 서비스를 이용하는 경우 법정대리인의 동의를 받아야 하며, 미성년자의 실제 KIS 연동 주문 발생에 대한 책임은 사용자 본인 및 법정대리인에게 있습니다.
        </Para>
      </Section>

      <Section number="제8조" title="개인정보처리방침의 변경">
        <Para>
          본 방침은 법령 개정, 서비스 변경 등의 이유로 수정될 수 있습니다. 변경 사항은 앱 내 공지 또는 본 화면을 통해 고지되며, 변경 후 앱을 계속 사용할 경우 변경된 방침에 동의한 것으로 간주합니다.
        </Para>
      </Section>

      <Section number="제9조" title="문의">
        <Para>
          개인정보처리방침에 관한 문의 또는 데이터 삭제 요청은 아래 연락처로 보내주시기 바랍니다.
        </Para>
        <View style={styles.contactCard}>
          <View style={styles.contactRow}>
            <Ionicons name="mail-outline" size={16} color={Colors.brand.primary} />
            <Text style={[Type.label1, { color: Colors.text.primary }]}>
              purplelow1@gmail.com
            </Text>
          </View>
          <Text style={[Type.caption1, { color: Colors.text.alternative, marginTop: 4, marginLeft: 24 }]}>
            영업일 기준 3일 이내 회신 드립니다.
          </Text>
        </View>
      </Section>

      <View style={styles.footer}>
        <Text style={[Type.caption1, { color: Colors.text.assistive, textAlign: 'center' }]}>
          세타리오는 사용자의 모든 데이터를 기기 내에만 보관하며,{'\n'}
          외부 서버로 전송하지 않습니다.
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
  contactCard: {
    backgroundColor: Colors.bg.surface,
    borderRadius: 12,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border.base,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  footer: {
    paddingVertical: Spacing.xxl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border.base,
    marginTop: Spacing.lg,
  },
});
