/**
 * 세타리오(Setario) 디자인 시스템 토큰 — BMB-LAB
 * 자체 팔레트: 딥 퍼플 브랜드 + 매수 빨강 / 매도 파랑 (한국 증시 관례)
 * 폰트: Pretendard (Regular 400 / Medium 500 / SemiBold 600 / Bold 700, SIL OFL)
 */
import { Platform, StyleSheet, TextStyle } from 'react-native';

export const Colors = {
  brand: {
    bright: '#8B5CF6',
    primary: '#7C3AED',
    dark: '#6D28D9',
    tint: '#F3EEFD',
    disabled: '#D1D5DB',
  },
  trade: {
    buy: '#FF4C4C', // 매수·상승 (빨강)
    sell: '#3282F5', // 매도·하락 (파랑)
    buyTint: '#FFEEEE',
    sellTint: '#EBF3FE',
  },
  text: {
    title: '#111827',
    primary: '#1F2937',
    secondary: '#4B5563',
    alternative: '#6B7280',
    assistive: '#9CA3AF',
    disabled: '#D1D5DB',
    white: '#FFFFFF',
  },
  bg: {
    base: '#FFFFFF',
    surface: '#F9FAFB',
    surfaceDeep: '#F3F4F6',
    navy: '#120B22', // 온보딩/다크 히어로 배경 (딥 퍼플 블랙)
    navySoft: '#1C1333',
  },
  border: {
    light: '#F3F4F6',
    base: '#E5E7EB',
    strong: '#D1D5DB',
  },
  status: {
    danger: '#EF4444',
    warning: '#F59E0B',
    info: '#3282F5',
  },
} as const;

export const Fonts = {
  regular: 'Pretendard-Regular',
  medium: 'Pretendard-Medium',
  semiBold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
} as const;

const t = (
  fontFamily: string,
  fontSize: number,
  lineHeight: number,
  letterSpacing = 0,
): TextStyle => ({ fontFamily, fontSize, lineHeight, letterSpacing });

/** 세타리오 타이포 스케일 (Headline1 22/SemiBold ~ Caption1 12/Regular) */
export const Type = {
  h1: t(Fonts.semiBold, 22, 30, -0.4),
  h2: t(Fonts.semiBold, 18, 26),
  body1: t(Fonts.semiBold, 17, 25),
  body2: t(Fonts.medium, 16, 24),
  body3: t(Fonts.medium, 15, 22),
  label1: t(Fonts.medium, 14, 20),
  label2: t(Fonts.regular, 13, 18),
  caption1: t(Fonts.regular, 12, 16),
  /** 금액 표시용 대형 숫자 */
  numXl: t(Fonts.bold, 28, 36, -0.6),
  numLg: t(Fonts.bold, 22, 30, -0.4),
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  page: 20,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
} as const;

export const Shadow = Platform.select({
  ios: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  default: { elevation: 2 },
});

/** 브랜드 퍼플 글로우 그림자 — 히어로 카드 등 강조 카드에 사용 */
export const GlowShadow = Platform.select({
  ios: {
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
  },
  default: { elevation: 6 },
});

/** 은은한 확산 글로우 — 글래스 카드의 부드러운 떠 있는 느낌 */
export const SoftGlow = Platform.select({
  ios: {
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 26,
  },
  default: { elevation: 3 },
});

/**
 * 글래스모피즘(라이트) 토큰 — 반투명 표면 + 브랜드 헤어라인.
 * 오로라 배경 위에 얹으면 은은한 유리 질감이 난다.
 */
export const Glass = {
  fill: 'rgba(255,255,255,0.72)',
  border: 'rgba(124,58,237,0.14)',
} as const;

/** 그라데이션 스톱 모음(react-native-svg / 배경 오로라용) */
export const Gradients = {
  brand: ['#8B5CF6', '#7C3AED'] as const,
  aurora: ['#8B5CF6', '#3282F5'] as const,
} as const;

/** 모든 카드에 공통으로 얹는 은은한 브랜드 헤어라인(라이트 글래스 느낌) */
export const HairlineBorder = {
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: Glass.border,
} as const;
