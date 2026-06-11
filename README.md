# 세타리오(Setario) — 주식 자동매매 시뮬레이터

> **투자 전략을 검증하고, 실전에 자신감을 더하다.** — by BMB-LAB

세타리오는 **BMB-LAB**이 만든 개인 투자자용 **주식 자동매매 시뮬레이션 및 백테스트 도구**입니다. 실제 자금 없이 안전하게 거래 전략을 테스트하고 최적화할 수 있습니다.

**⚠️ 중요**: 본 앱은 금융 서비스가 아니며, 투자 자문을 제공하지 않습니다. 모든 투자 결정의 책임은 사용자 본인에게 있습니다.

---

## 디자인 시스템

세타리오는 자체 디자인 시스템을 사용합니다 (`src/constants/theme.ts` 토큰이 단일 소스):
- **브랜드 딥 퍼플**: #7C3AED (주요 액션·활성 상태)
- **매수/상승**: #FF4C4C (한국 증시 관례)
- **매도/하락**: #3282F5 (한국 증시 관례)
- **폰트**: Pretendard (SIL OFL 오픈소스 한글 폰트)
- 라이트 테마 + 라운드 카드/칩, 온보딩은 딥 퍼플 블랙(#120B22) 다크 히어로

---

## 주요 기능

### 1. 모의투자 시뮬레이션 (기본 모드)
- **가상 자산 1억원**으로 시작
- 실제 자금 없이 안전하게 거래 실습
- 언제든지 초기화하고 다시 시작 가능
- 실시간 시장 조건 반영 (한국투자증권 OpenAPI 선택)

### 2. 자동매매 전략 백테스트
다양한 기술적 분석 전략 지원:

| 전략 | 설명 | 활용 |
|------|------|------|
| **Golden Cross** | 단기 이동평균(12일)과 장기 이동평균(26일)의 교차점 | 추세 변화 감지 |
| **RSI** | Relative Strength Index (과매도 30% / 과매수 70%) | 반전 신호 포착 |
| **Target Band** | 목표가 설정 + 손절가 설정 + 하한 매수 | 수익 관리 및 손실 제어 |
| **Trailing Stop** | 고점 대비 일정 % 하락 시 자동 매도 | 수익 보호 |

### 3. 성과 분석
- 월간/누적 수익률 추적
- 거래 기록 전체 열람 (매수, 매도, 실현 손익)
- 전략별 성과 비교
- 언제든지 최적화 가능

### 4. 한국투자증권 OpenAPI 연동 (선택)
- **기본**: 시뮬레이션 모드만 사용 가능
- **고급**: 본인 OpenAPI 키를 입력하여
  - 실시간 시세 조회 (VTS 모의투자 또는 실계좌)
  - 모의 주문 실행
  - 실제 주문은 **별도 설정 필수** (기본값: 비활성)

---

## 설치 및 실행

### 사전 요구사항
- Node.js 18+ (또는 20+)
- npm 또는 yarn
- iOS 14.0 이상 (또는 iOS Simulator)
- Expo CLI (선택)

### 설치

```bash
# 1. 저장소 클론
git clone https://github.com/bmb-lab/setario.git
cd setario

# 2. 의존성 설치
npm install

# 3. 개발 서버 시작
npx expo start
```

### 개발 모드에서 실행

```bash
# iOS Simulator에서 실행
npm run ios

# Android Emulator에서 실행
npm run android

# 웹 브라우저에서 실행 (제한적)
npm run web

# Expo Go 앱에서 스캔하여 열기
npx expo start
# → 터미널에 QR 코드 표시 → Expo Go에서 스캔
```

### 프로덕션 빌드 및 App Store 제출

상세한 가이드는 [docs/APP_STORE_SUBMISSION.md](./docs/APP_STORE_SUBMISSION.md) 참고:

```bash
# 1. EAS Build 설정
eas build:configure

# 2. iOS 프로덕션 빌드
eas build --platform ios --profile production

# 3. App Store Connect에 제출
eas submit --platform ios --profile production
```

---

## 프로젝트 구조

```
stock_js/
├── src/
│   ├── app/                          # Expo Router (파일 기반 라우팅)
│   │   ├── index.tsx                 # 메인 화면
│   │   ├── simulation/               # 시뮬레이션 모드
│   │   ├── strategies/               # 자동매매 전략
│   │   ├── analytics/                # 성과 분석
│   │   └── settings/                 # 앱 설정 및 API 연동
│   │
│   ├── components/                   # 재사용 가능한 UI 컴포넌트
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Chart.tsx
│   │   └── ...
│   │
│   ├── core/                         # 도메인 로직 (변경 금지)
│   │   ├── types.ts                  # 타입 계약 (zustand 스토어 정의)
│   │   ├── broker/                   # 증권사 연동 (SIM, VTS, REAL)
│   │   ├── strategy/                 # 자동매매 엔진
│   │   └── store.ts                  # Zustand 전역 상태
│   │
│   ├── constants/
│   │   └── theme.ts                  # 디자인 토큰 (Colors, Fonts, Type, Spacing)
│   │
│   ├── data/                         # 로컬 데이터 관리
│   │   ├── storage.ts                # AsyncStorage 헬퍼
│   │   └── sample-quotes.ts          # 샘플 주가 데이터
│   │
│   └── hooks/                        # 커스텀 React Hooks
│       └── ...
│
├── assets/
│   ├── images/                       # 아이콘, 스플래시 이미지
│   ├── fonts/                        # Pretendard 폰트
│   └── ...
│
├── docs/
│   ├── PRIVACY_POLICY.md             # 개인정보처리방침 (웹 게시용)
│   ├── APP_STORE_SUBMISSION.md       # App Store 제출 가이드
│   ├── STORE_LISTING.md              # 상점 등록 문구
│   └── research/
│       ├── appstore-requirements.md  # Apple 심사 요건 분석
│       ├── kis-api-spec.md           # 한국투자증권 API 문서
│       └── assets-fonts.md           # 폰트 및 에셋 가이드
│
├── app.json                          # Expo 설정
├── eas.json                          # EAS Build 설정
├── package.json                      # 의존성
├── tsconfig.json                     # TypeScript 설정
├── README.md                         # 이 파일
└── .gitignore
```

---

## 기술 스택

| 계층 | 기술 |
|------|------|
| **Frontend** | React Native (0.85) + Expo (56) + Expo Router |
| **UI 라이브러리** | React Native 기본 + React Native SVG |
| **상태 관리** | Zustand |
| **언어** | TypeScript (strict mode) |
| **저장소** | AsyncStorage (일반) + Keychain/SecureStore (민감 정보) |
| **애니메이션** | React Native Reanimated |
| **아이콘** | Expo Vector Icons (Ionicons) |
| **폰트** | Pretendard (웹 폰트) |

---

## 모드별 사용 시나리오

### 1. Simulation Mode (SIM) — 기본

```typescript
// 설정 > 모드 전환
MarketMode: 'sim'

특징:
- 로컬에서만 구동 (서버 필요 없음)
- 가상 주가 데이터로 백테스트
- 실제 API 연동 불필요
- 완전히 오프라인 가능

용도: 앱 테스트, 전략 개발, 초보 학습
```

### 2. Korea Investment & Securities Mock Trading (VTS)

```typescript
MarketMode: 'vts'

사전 준비:
1. 한국투자증권 개인 계정 생성
2. OpenAPI 신청 (https://www.kis.com/openapi)
3. VTS(모의투자) 계정 발급 (vts.hometrade.co.kr)
4. 앱 설정 > API 키 입력

특징:
- 한국투자증권의 실시간 시세 데이터
- 모의투자 환경 (실제 자금 없음)
- 백테스트 + 실시간 모의 주문 가능

용도: 실제 거래 전 검증, 전략 미세조정
```

### 3. Real Trading (REAL) — 주의

```typescript
MarketMode: 'real'

사전 준비:
1. 한국투자증권 실계좌 보유
2. OpenAPI 신청 (실전)
3. 실계좌 API 키 발급
4. 앱 설정 > API 키 입력 + "실전 모드" 활성화

경고:
⚠️ 실제 자금이 거래됩니다.
⚠️ 앱 오류 또는 실수로 인한 손실은 사용자 책임입니다.
⚠️ 소액으로 시작하여 점진적 확대 권장

용도: 실제 거래 자동화 (신중하게 사용)
```

---

## 한국투자증권 OpenAPI 연동

### API 키 발급 절차

1. **한국투자증권 회원가입**
   - https://www.kis.com (공식 홈페이지)
   - MTS 앱 또는 홈트레이드 접속

2. **OpenAPI 신청**
   - 한국투자증권 웹사이트 > 개발자 센터
   - OpenAPI 신청 및 승인 대기 (약 1~2일)

3. **API 키 확인**
   - 승인 후 대시보드에서 **App Key** 및 **Secret Key** 확인
   - 절대 공개하지 말 것 (GitHub, 메일 등)

4. **세타리오 앱에 입력**
   - 앱 설정 > API 키 입력
   - iOS Keychain에 자동 암호화되어 저장

### VTS (모의투자) vs REAL (실계좌)

| 구분 | VTS | REAL |
|------|-----|------|
| **엔드포인트** | vts.hometrade.co.kr | API 실서버 |
| **데이터** | 모의 시세 (약간 지연) | 실시간 시세 |
| **주문** | 모의 주문 (실행되지 않음) | 실제 주문 (즉시 체결) |
| **자금** | 가상 자산 | 실제 자금 |
| **위험** | 없음 | 손실 가능 |
| **추천** | 전략 검증, 테스트 | 확신 있는 자동화 |

### API 키 보안

```typescript
// ✅ 올바른 사용
import * as SecureStore from 'expo-secure-store';

// 저장 (처음 1회)
await SecureStore.setItemAsync('KIS_KEY', userInput);

// 조회 (필요할 때)
const key = await SecureStore.getItemAsync('KIS_KEY');

// ❌ 잘못된 사용
// - GitHub에 하드코딩
// - 일반 AsyncStorage에 저장
// - 로그에 출력
// - 서버로 전송
```

**앱이 서버로 API 키를 전송하지 않으며, 기기 내에만 저장됩니다.**

---

## 개인정보 및 보안

### 수집하는 정보 (모두 기기 내 저장)

- **API 키**: iOS Keychain (AES-256 동급 암호화)
- **거래 기록**: AsyncStorage (기기 암호화)
- **사용자 설정**: AsyncStorage

### 서버로 전송되지 않는 정보

- API 키 (기기 내만)
- 거래 내역 (기기 내만)
- 개인 정보 (수집 안 함)

### 통신 보안

- **HTTPS/TLS 1.3**: 한국투자증권 API 통신
- **인증서 검증**: 증권사 서버 신원 확인
- **로컬 암호화**: Keychain, 기기 암호화

자세한 내용은 [docs/PRIVACY_POLICY.md](./docs/PRIVACY_POLICY.md) 참고.

---

## 개발 가이드

### TypeScript Strict Mode

```typescript
// ✅ 권장
interface TradeResult {
  pnl: number;
  quantity: number;
}

const result: TradeResult = { pnl: 1000, quantity: 100 };

// ❌ 금지 (strict mode)
const result: any = { pnl: 1000 };
```

### 경로 별칭 (Path Aliases)

```typescript
// ✅ 권장
import { Colors, Type } from '@/constants/theme';
import { useSimulation } from '@/core/store';

// ❌ 피하기
import { Colors } from '../../constants/theme';
```

### 타입 계약 (src/core/types.ts)

이 파일의 시그니처 변경은 양쪽(코어/UI) 영향 범위를 함께 수정해야 합니다.

```typescript
// 예: Trade 인터페이스 추가/수정 시
export interface Trade {
  id: string;
  code: string;
  side: Side; // 'buy' | 'sell'
  qty: number;
  price: number;
  executedAt: number;
  // ... 추가 필드
}

// → UI에서 거래 표시하는 모든 컴포넌트 영향
```

### 디자인 토큰 사용

```typescript
// ✅ 올바른 사용
import { Colors, Type, Spacing, Radius } from '@/constants/theme';

<View style={{ backgroundColor: Colors.bg.surface, borderRadius: Radius.lg }}>
  <Text style={[Type.h2, { color: Colors.text.title }]}>제목</Text>
</View>

// ❌ 하드코딩 금지
<View style={{ backgroundColor: '#F9FAFB', borderRadius: 16 }}>
  <Text style={{ fontSize: 18, fontWeight: '600' }}>제목</Text>
</View>
```

### 리린트 체크

```bash
# TypeScript 컴파일 확인 (본인 파일만 에러 0이어야 함)
npx tsc --noEmit

# ESLint 검사 (권장)
npm run lint
```

---

## 빌드 및 배포

### EAS Build 프로필

```json
// eas.json
{
  "build": {
    "development": {
      "distribution": "internal",
      "ios": { "simulator": true }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "distribution": "store",
      "ios": { "autoIncrement": true }
    }
  }
}
```

### 버전 관리

- **버전 소스**: `remote` (App Store에서 자동 관리)
- **Production 빌드**: `autoIncrement: true` (자동 증가)
- **수동 제어**: `eas.json`의 `cli.appVersionSource: 'local'`로 변경 가능

### 배포 체크리스트

- [ ] 모든 테스트 통과
- [ ] 스크린샷 준비 (6개, 1260×2736)
- [ ] 심사 노트 작성 (영문)
- [ ] 개인정보처리방침 URL 확인
- [ ] App Store Connect 메타데이터 완성
- [ ] 빌드 생성: `eas build --platform ios --profile production`
- [ ] App Store 제출: `eas submit --platform ios --profile production`

상세 가이드: [docs/APP_STORE_SUBMISSION.md](./docs/APP_STORE_SUBMISSION.md)

---

## 자주 묻는 질문 (FAQ)

### Q. 실제 돈을 잃을 수 있나요?
**A.** 
- 시뮬레이션 모드(기본): **아니오**, 가상 자산만 사용
- VTS 모드: **아니오**, 한국투자증권의 모의투자 환경 (실제 자금 없음)
- REAL 모드: **예**, 본인 실계좌 연동 시 실제 자금이 거래됩니다 (신중하게 사용)

### Q. API 키가 안전한가요?
**A.** 네, iOS Keychain에 암호화되어 저장되며, 서버로 전송되지 않습니다. 개발자도 키에 접근할 수 없습니다.

### Q. 실제 주문을 실행하려면?
**A.**
1. 한국투자증권 OpenAPI 실계좌 키 발급
2. 앱 설정 > API 키 입력
3. 모드를 "REAL"로 전환
4. 전략 설정 > "자동 주문 활성화" 체크

### Q. 전략이 손실을 낼 수도 있나요?
**A.** 네, 백테스트 결과가 좋아도 실제 거래는 시장 조건, 슬리피지, 유동성 등의 요인으로 다를 수 있습니다. **항상 소액으로 시작하세요.**

### Q. 지원하는 종목은?
**A.** KOSPI 및 KOSDAQ 전 종목 (한국투자증권 API 기준). 개별 종목 추가/제외는 앱 설정에서 가능합니다.

### Q. 수익이 나면 세금을 내야 하나요?
**A.** **예**, 한국 세법상 주식 거래 수익은 양도소득세 대상입니다. 정확한 세무 상담은 세무사에게 문의하세요.

---

## 문제 해결 (Troubleshooting)

### 앱이 시작되지 않음

```bash
# 1. 캐시 삭제
rm -rf node_modules package-lock.json
npm install

# 2. Expo 캐시 삭제
npx expo start --clear

# 3. iOS Simulator 재시작
killall "Simulator"
open -a Simulator
```

### API 키 인식 안 됨

```bash
# 1. Keychain 접근 권한 확인 (iOS 설정 > 세타리오 > 기타 항목)
# 2. 키 형식 확인 (공백, 특수문자 제거)
# 3. 앱 재시작
```

### TypeScript 에러

```bash
# strict mode에서 컴파일 확인
npx tsc --noEmit

# 타입 정의 확인 (src/core/types.ts)
```

---

## 라이센스 및 면책

### MIT License

```
MIT License

Copyright (c) 2026 Junseong

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software...
```

### 투자 면책 고지

**본 앱은 다음을 하지 않습니다:**
- ❌ 투자 자문 제공
- ❌ 수익 보장
- ❌ 손실 책임

**사용자는 다음을 동의합니다:**
- ✅ 모든 투자 결정의 책임 본인
- ✅ 앱의 시뮬레이션 결과는 참고용
- ✅ 실제 거래는 신중하게

---

## 기여 (Contributing)

버그 리포트, 기능 제안, 개선 사항은 GitHub Issues로 등록해주세요:
https://github.com/bmb-lab/setario/issues

---

## 연락처

- **이메일**: purplelow1@gmail.com
- **GitHub**: https://github.com/bmb-lab/setario
- **버그 리포트**: GitHub Issues

---

## 참고 자료

### 세타리오 앱 관련 문서
- [개인정보처리방침](./docs/PRIVACY_POLICY.md)
- [App Store 제출 가이드](./docs/APP_STORE_SUBMISSION.md)
- [상점 등록 문구](./docs/STORE_LISTING.md)

### 기술 문서
- [Expo Documentation](https://docs.expo.dev)
- [React Native Documentation](https://reactnative.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [Zustand Documentation](https://github.com/pmndrs/zustand)

### 한국투자증권 API
- [KIS OpenAPI GitHub](https://github.com/koreainvestment/open-trading-api)
- [VTS 모의투자](https://vts.hometrade.co.kr)
- [공식 API 문서](https://www.kis.com/openapi)

### Apple App Store
- [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [App Store Connect Help](https://help.apple.com/app-store-connect)

---

**Happy trading! 🚀**

*세타리오 — 당신의 투자 전략을 검증하는 가장 안전한 방법*

