/**
 * Hedge 디자인 시스템 토큰
 * 출처: Behance "Hedge(햇제)" 디자인 시스템 페이지에서 추출
 * - 브랜드 그린 #0EBC80, 매수 빨강 / 매도 파랑 (한국 증시 관례)
 * - 폰트: Pretendard (Regular 400 / Medium 500 / SemiBold 600 / Bold 700)
 */
import { Platform, TextStyle } from 'react-native';

export const Colors = {
  brand: {
    bright: '#11D892',
    primary: '#0EBC80',
    dark: '#12AA79',
    tint: '#E5F8F1',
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
    navy: '#0B1220', // 온보딩/다크 히어로 배경
    navySoft: '#111827',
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

/** Hedge 타이포 스케일 (Headline1 22/SemiBold ~ Caption1 12/Regular) */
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
