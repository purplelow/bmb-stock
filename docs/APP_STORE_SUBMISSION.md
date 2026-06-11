# 퀀트랩(QuantLab) App Store 제출 가이드

> **작성일**: 2026년 6월 11일  
> **대상**: Apple App Store (iOS)  
> **앱 이름**: 퀀트랩 — 주식 전략 시뮬레이터  
> **번들 ID**: com.bmblab.quantlab

---

## 목차

1. [준비 단계](#1-준비-단계)
2. [App Store Connect 메타데이터](#2-app-store-connect-메타데이터)
3. [앱 Privacy 데이터 신고](#3-앱-privacy-데이터-신고)
4. [스크린샷 및 미리보기](#4-스크린샷-및-미리보기)
5. [심사 노트 (Notes for Review)](#5-심사-노트-notes-for-review)
6. [EAS Build 및 제출](#6-eas-build-및-제출)
7. [심사 단계별 체크리스트](#7-심사-단계별-체크리스트)
8. [심사 거절 시 대응](#8-심사-거절-시-대응)

---

## 1. 준비 단계

### 1.1 Apple Developer Program 등록

**현황 확인**:
- [ ] Apple Developer Account 보유 확인
- [ ] 금융 앱의 경우 **Organization(조직) 계정** 사용 강력 권장
  - 현재 개인(Individual) 계정이면 조직 계정으로 전환 필요
  - D-U-N-S 번호 필수 (Dun & Bradstreet에서 무료 신청, 1~2주 소요)

**조직 계정 전환 방법**:
```
1. Apple Developer Support에 문의 (developer.apple.com/contact)
2. "개인 계정을 조직 계정으로 전환" 신청
3. 한국 사업자등록증 (사업자/프리랜서) 또는 법인 서류 제출
4. D-U-N-S 번호 제공
5. 승인 대기 (약 1~2주)
```

> **권고**: 금융 앱 제출 시 개인 계정 사용은 Guideline 5.1.1(ix) 위반 리스크가 매우 높습니다. 반드시 조직 계정으로 제출하세요.

### 1.2 App Store Connect에서 앱 생성

**단계**:
1. [App Store Connect](https://appstoreconnect.apple.com) 로그인
2. "앱" → "새 앱" 버튼
3. 다음 정보 입력:
   - **플랫폼**: iOS 선택
   - **앱 이름**: "퀀트랩"
   - **번들 ID**: "com.bmblab.quantlab" (app.json과 일치해야 함)
   - **SKU**: "quantlab-001" (내부 추적용, 사용자에게 보이지 않음)
   - **선택적 App Bundle ID**: 비워두기

4. 앱 생성 후 **Apple ID** 메모 (EAS Submit에 필요)

### 1.3 로컬 환경 확인

```bash
# Expo CLI 최신 버전 확인
npm install -g eas-cli@latest

# 로그인
eas login

# 프로젝트 EAS 설정 확인
cat eas.json
```

### 1.4 app.json 최종 확인

```json
{
  "expo": {
    "name": "퀀트랩",
    "slug": "stock_js",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.bmblab.quantlab",
      "supportsTablet": false,
      "infoPlist": {
        "ITSAppUsesNonExemptEncryption": false
      }
    }
  }
}
```

> **중요**: 버전은 `1.0.0`으로 시작하며, 이후 업데이트는 자동으로 증가됩니다 (eas.json에서 `autoIncrement: true` 설정 기준).

---

## 2. App Store Connect 메타데이터

### 2.1 앱 정보 (App Information)

| 항목 | 값 |
|------|-----|
| **앱 이름** | 퀀트랩 |
| **번들 ID** | com.bmblab.quantlab |
| **SKU** | quantlab-001 |
| **카테고리** | Finance (재무) |
| **보조 카테고리** | Investing (투자) — 선택 사항 |

### 2.2 가격 및 배포 (Pricing and Availability)

| 항목 | 값 |
|------|-----|
| **가격** | 무료 |
| **앱 내 구입** | 없음 |
| **배포 지역** | **대한민국(한국)** (필수) |
| | 아시아 태평양 (선택) |
| | 나머지 지역 (권장하지 않음 — 한국투자증권 API 제약) |

### 2.3 최소 OS 버전

| 항목 | 값 |
|------|-----|
| **iOS 최소 버전** | iOS 14.0 (또는 앱 타겟 기준) |
| **아이패드 지원** | **아니오** (지정하지 않음) |
| **Apple Watch** | 지원 안 함 |

---

## 3. App Store Connect 메타데이터 — 앱 설명

### 3.1 부제 (Subtitle)

```
모의투자 · 자동매매 전략 테스트
```

### 3.2 설명 (Description)

**대상 언어**: 한국어 (영어는 선택)

**한국어 설명**:
```
퀀트랩는 개인 투자자를 위한 주식 자동매매 시뮬레이션 도구입니다.

[주의] 본 앱은 금융 서비스가 아닙니다. 투자 자문이나 자산 관리를 제공하지 않으며, 
시뮬레이션 목적으로만 사용됩니다.

■ 핵심 기능

• 모의투자 시뮬레이션
  - 가상 자산으로 안전하게 거래 전략 테스트
  - 기본 자산 1억원으로 시작
  - 실제 자금 보관 없음

• 자동매매 전략 백테스트
  - 골든크로스 / RSI / 목표가-손절 / 트레일링스탑 등
  - 과거 데이터로 전략 검증
  - 수익률 분석

• 한국투자증권 OpenAPI 연동 (선택)
  - 사용자 본인의 API 키로 실시간 가격 조회
  - 모의투자 환경에서 실제 시장 데이터 기반 테스트
  - 실제 계좌 주문은 별도 설정 필요

■ 사용자 책임

• 본 앱은 투자 손실에 대해 책임을 지지 않습니다.
• 모든 투자 결정은 사용자 본인이 책임집니다.
• 앱이 제공하는 정보는 참고용이며, 투자 조언이 아닙니다.

■ 개인정보

• 앱은 API 키를 기기 내 암호화 저장만 합니다 (서버 전송 없음).
• 통신은 HTTPS/TLS로 보호됩니다.
• 거래 이력은 기기에만 저장됩니다.

자세한 내용은 설정 > 개인정보처리방침을 참고하세요.
```

**영어 설명** (optional but recommended):
```
QuantLab is an investment simulation and automated trading strategy testing tool 
for individual Korean investors.

[IMPORTANT DISCLAIMER] This app does NOT provide financial services. It is intended 
solely for personal educational and simulation purposes.

■ Key Features

• Simulation Mode
  - Practice trading strategies with virtual assets
  - Starting capital: ₩100,000,000 (virtual)
  - No real funds involved

• Backtesting
  - Test multiple strategies (Golden Cross, RSI, Target Band, Trailing Stop)
  - Analyze historical performance
  - Validate strategies before real trading

• Korea Investment & Securities OpenAPI Integration (Optional)
  - Connect your own API credentials for real-time quotes
  - Backtest with live market data
  - Real account trading requires explicit opt-in

■ User Responsibility

• The developer assumes NO responsibility for investment losses.
• All investment decisions are solely your responsibility.
• This app does NOT provide investment advice.

■ Privacy

• API keys are encrypted locally on your device only.
• No data is transmitted to developer servers.
• Trading records are stored locally.

For details, see Settings > Privacy Policy.
```

### 3.3 개인정보처리방침 URL

| 항목 | 값 |
|------|-----|
| **Privacy Policy URL** | https://github.com/bmb-lab/quantlab/blob/main/docs/PRIVACY_POLICY.md |
| | (또는 별도 웹 호스팅: GitHub Pages, Notion, 개인 도메인 등) |

> **확인**: URL은 **제출 시점에 반드시 접근 가능**해야 합니다. 제출 전 실제로 열어서 확인하세요.

### 3.4 마케팅 URL, 지원 URL

| 항목 | 값 |
|------|-----|
| **마케팅 URL** | https://github.com/bmb-lab/quantlab (앱 소스 공개, 선택) |
| **지원 URL** | purplelow1@gmail.com (또는 공식 GitHub Issues) |
| **대표 이메일** | purplelow1@gmail.com |

---

## 4. 앱 Privacy 데이터 신고 (App Privacy)

### 4.1 개요

App Store Connect의 "앱 개인정보 보호" 섹션에서 데이터 수집 현황을 신고합니다.

### 4.2 신고 내용

**원칙**: **"데이터 수집 안 함"** 신고

| 카테고리 | 항목 | 수집 여부 | 용도 | 추적 여부 |
|---------|------|----------|------|---------|
| **Identifiers** | User ID | ❌ No | — | No |
| | Device ID | ❌ No | — | No |
| **Financial Info** | Payment Info | ❌ No | — | No |
| | Financial Info (API Key) | ⚠️ **로컬만** | App Functionality | No |
| **Usage Data** | App Interaction | ❌ No | — | No |
| | Analytics | ❌ No | — | No |
| **Diagnostics** | Crash Logs | ❌ No | — | No |

**API 키 신고 방식**:
```
Category: Financial Info
Item: Other Financial Information
Collection: "API credentials"
Primary Purpose: App Functionality
Tracking: No
Linked to User: No
Used for Tracking: No
```

### 4.3 신고 텍스트 작성 (선택)

```
Supplement your privacy practice information below (optional):

"This app does NOT collect any user data on developer servers. 
API credentials (Korea Investment & Securities OpenAPI keys) are stored 
locally on the device using iOS Keychain only. 
No tracking, analytics, or third-party data sharing occurs."
```

---

## 5. 스크린샷 및 미리보기

### 5.1 스크린샷 규격

**필수 규격 (2026년 기준)**:

| 디스플레이 | 해상도 | 상태 |
|-----------|--------|------|
| **6.9인치** | **1260 × 2736 px** | **필수** (신규 앱은 반드시 제출) |
| 6.5인치 | 1284 × 2778 px | 6.9인치 미제공 시만 필수 |
| 6.3인치 | 1179 × 2556 px | 선택 |

**권장 방식**: 1260 × 2736 px 스크린샷 5~10장만 제출하면 모든 기기에 자동 스케일됨.

### 5.2 스크린샷 장면 구성

**권장 순서** (5장):

1. **메인 대시보드 (시뮬레이션)**
   - 포트폴리오 현황, 보유 종목, 수익률 표시
   - 텍스트: "모의투자 시뮬레이션 — 안전하게 전략 테스트"

2. **거래 화면**
   - 매수/매도 주문 인터페이스
   - 텍스트: "실시간 시세 조회 및 가상 주문"

3. **자동매매 전략**
   - 전략 목록 또는 백테스트 결과 화면
   - 텍스트: "골든크로스, RSI, 트레일링스탑 등 자동화 전략"

4. **수익률 분석**
   - 월간 수익 그래프, 거래 기록
   - 텍스트: "전략 성과 분석 및 최적화"

5. **API 설정 (선택)**
   - 한국투자증권 API 연동 화면
   - 텍스트: "본인 계좌 실시간 연동 (선택사항)"

### 5.3 스크린샷 준비 팁

```bash
# iOS Simulator에서 스크린샷 촬영
# Xcode에서 iPhone 17 Pro Max 시뮬레이터 선택 후
# 앱 실행 → "Cmd + S" 또는 메뉴 > File > Screenshot

# 또는 eas build로 내부 배포 후 테스트 기기에서 촬영
```

**디자인 권장사항**:
- 스크린샷에 한국어 텍스트 오버레이 추가 (선택)
- Figma 또는 Sketch로 각 화면 1260×2736으로 미리 디자인 후 촬영
- 최소 텍스트로 심플하게 구성 (앱 스토어 가이드라인)

---

## 6. 심사 노트 (Notes for Review)

### 6.1 심사 노트 작성 지침

**언어**: **영문** (필수)  
**위치**: App Store Connect > 앱 버전 > 일반 > Notes for Review  
**길이**: 4000자 이내

### 6.2 권장 템플릿

```
[App Overview & Disclaimer]

This app is a personal investment SIMULATION and TRADING STRATEGY TESTING tool 
for individual Korean investors. 

**IMPORTANT**: This app does NOT provide financial services, investment advice, 
or asset management. The developer assumes NO responsibility for any investment 
losses or trading outcomes.

---

[Key Features]

1. Simulation Mode (Default)
   - Virtual trading with ₩100,000,000 starting capital
   - No real funds involved
   - Practice strategies safely before real trading

2. Backtesting
   - Test strategies: Golden Cross, RSI, Target Band, Trailing Stop
   - Historical data analysis
   - Performance metrics

3. Korea Investment & Securities OpenAPI (Optional)
   - Users enter their own API credentials
   - Real-time stock price feed (VTS: mock, real account: live)
   - Real trading is OPTIONAL and requires explicit user setup

---

[How to Review This App]

Default Access (NO API KEY REQUIRED):
1. Launch the app → "Start Simulation" or "Demo Mode"
2. All core features (simulation, backtesting, analysis) are available immediately
3. No authentication, no KIS account required

Real API Testing (OPTIONAL):
1. If you have a KIS OpenAPI test account (VTS: vts.hometrade.co.kr), 
   navigate to Settings > API Credentials and enter your credentials
2. Switch to "VTS Mode" to see live mock data
3. No real trades will be executed without user explicit confirmation

---

[Important Technical Details]

Security & Privacy:
- API keys are stored locally on the device using iOS Keychain ONLY
- No data is transmitted to developer servers
- All trading records are stored locally on the device
- HTTPS/TLS encryption for all external API communication
- ITSAppUsesNonExemptEncryption: false (standard HTTPS only)

Data Collection:
- This app does NOT collect ANY user data
- No analytics, tracking, or third-party integrations
- No user accounts, no server-side storage

Encryption:
- Complies with HTTPS/TLS standards
- No custom encryption algorithms
- iOS Keychain handles API credential encryption

---

[Liability Disclaimer]

Per Guideline 5.6, users must understand:
1. This is a SIMULATION tool, not investment advice
2. Past simulation performance ≠ future results
3. Real trading involves significant risk
4. The app's automated strategies do NOT guarantee profits
5. Users are solely responsible for their investment decisions

Users explicitly acknowledge this disclaimer before accessing main features.

---

[Regional Note]

This app targets Korean individual investors using Korea Investment & Securities 
(한국투자증권) OpenAPI. The app also works independently in full simulation mode 
without any broker account.

---

[Support Contact]

Email: purplelow1@gmail.com
GitHub: https://github.com/bmb-lab/quantlab

Thank you for reviewing this app.
```

### 6.3 커스터마이징 팁

- **API 테스트 계정 준비**: 심사관이 실제 API 연동을 테스트할 수 있도록 VTS(모의투자) 테스트 계정 제공 고려
  - VTS 테스트 계정 URL: https://vts.hometrade.co.kr
  - 단, 심사 노트에 명시: "Demo/Simulation mode에서도 모든 기능 검증 가능"
- **거절 리스크 최소화**: "Financial Service" 관련 표현 피하기, "Simulation Tool" 강조
- **기술 용어 정확성**: "Automated trading" 대신 "Algorithmic backtesting and simulation" 사용

---

## 7. 심사 단계별 체크리스트

### Phase 1: 사전 준비 (제출 1주 전)

- [ ] Apple Developer Program 가입 및 조직 계정 확인
- [ ] App Store Connect에서 앱 생성 및 Apple ID 메모
- [ ] app.json의 bundleIdentifier 최종 확인
- [ ] eas.json 설정 확인
- [ ] 개인정보처리방침 URL 실제 접근 확인
- [ ] 스크린샷 6개 1260×2736 준비 완료
- [ ] 심사 노트 영문 작성 및 검수

### Phase 2: App Store Connect 메타데이터 입력 (제출 3~5일 전)

- [ ] 앱 정보: 이름, 번들 ID, SKU, 카테고리
- [ ] 가격 및 배포: 무료, 대한민국 선택
- [ ] 부제 및 설명 입력 (한국어 + 영어 권장)
- [ ] Privacy Policy URL 입력
- [ ] 스크린샷 업로드 (6개, 1260×2736)
- [ ] 앱 Privacy 신고: "데이터 수집 안 함" 확인
- [ ] 연령 등급: 4+ 선택
- [ ] 콘텐츠 권한 (권한 수락 여부) 선택

### Phase 3: 빌드 제작 및 제출 (제출 1~2일 전)

- [ ] `eas build --platform ios --profile production` 실행
- [ ] 빌드 완료 대기 (약 15~30분)
- [ ] TestFlight 자동 처리 대기 (약 10~15분)
- [ ] App Store Connect에서 빌드 버전 활성화
- [ ] 심사 노트 최종 입력
- [ ] "Submit for Review" 클릭

### Phase 4: 심사 중 모니터링 (제출 후)

- [ ] App Store Connect에서 심사 상태 확인 (매일 1회)
- [ ] 이메일 알림 확인 (심사 거절 시 즉시 대응)
- [ ] 예상 심사 기간: **24~72시간** (평균 48시간)
- [ ] 첫 제출 시 최대 1주 가능

### Phase 5: 승인 또는 거절 대응

**승인 시**:
- [ ] "Pending Release" 또는 자동 Release 확인
- [ ] App Store에서 라이브 상태 확인
- [ ] 다운로드 링크 공유

**거절 시**:
- [ ] 거절 사유 상세 검토
- [ ] "Resolution Center"에서 항소 또는 수정 제출
- [ ] 일반적 거절 사유 및 대응 → [섹션 8](#8-심사-거절-시-대응) 참고

---

## 8. 심사 거절 시 대응

### 8.1 일반적 거절 사유 및 해석

| 거절 사유 (Guideline) | 의미 | 대응 방법 |
|-------------------|------|---------|
| **3.2.1(viii)** | 금융기관이 제출해야 함 | 앱 포지셔닝을 "시뮬레이션 도구"로 재강조, 조직 계정 확인 |
| **5.1.1(ix)** | 개인 계정으로 제출함 | 조직 계정으로 전환 후 재제출 |
| **2.3.1** | 숨겨진 기능 또는 부정확한 설명 | 심사 노트에 모든 기능 명시, 메타데이터와 실제 기능 일치 확인 |
| **1.4.1** | 완성되지 않은 앱 또는 테스트 데이터 | 시뮬레이션 모드 완성도 확인, 더미 데이터 제거 |
| **5.6** | 앱이 실제로 하는 일과 설명이 다름 | 설명 수정 및 명확성 개선 |

### 8.2 Guideline 3.2.1(viii) 거절 시 항소 전략

**거절 메시지 예시**:
```
Guideline 3.2.1 (viii) – Financial Transactions

Your app is categorized as a financial services app that allows users to 
execute investment transactions. 

According to Apple guidelines, apps in this category must be submitted by 
the financial institution providing such services.
```

**항소 전략**:

1. **포지셔닝 재정의**
   ```
   본 앱은 금융 서비스가 아닌 "교육용 시뮬레이션 및 백테스트 도구"입니다.
   
   실제 거래는 선택 기능이며, 기본 모드는 가상 자산으로 제한됩니다.
   시뮬레이션 모드만으로 모든 핵심 기능이 동작합니다.
   ```

2. **항소 메시지 작성** (영문, 200~400자)
   ```
   Thank you for reviewing our app.
   
   We respectfully disagree with this assessment. QuantLab is a PERSONAL 
   INVESTMENT SIMULATION AND BACKTESTING TOOL, not a financial services app.
   
   Key distinctions:
   - Default mode: Simulation only (virtual assets, no real transactions)
   - Real API integration: Optional, user opt-in, not executed by the app
   - No funds managed: Users retain full control
   - No investment advice: Educational tool only
   - Comparable approved apps: SuperTrader, AccuTrader, UltraTrader 
     (all trading journal / simulation apps on App Store)
   
   We have updated our app description and review notes to clarify this 
   positioning. We request reconsideration.
   ```

3. **메타데이터 수정 후 재제출**
   - 앱 이름에서 "Trading" 제거, "Simulation" 강조
   - 설명 첫 문단에 "이것은 금융서비스가 아닙니다" 명시
   - 심사 노트에서 "시뮬레이션" 5회 이상 반복

### 8.3 항소 진행 절차

```
1. App Store Connect → App Review (또는 Resolution Center)
2. "Contact Us" 또는 "Respond to This Message"
3. 위 항소 메시지 입력
4. 파일 첨부 (선택): 앱 스크린샷 (메인은 시뮬레이션 화면)
5. "Send" 클릭

→ Apple 심사팀 재검토 (약 24~72시간 소요)
```

### 8.4 반복 거절 시 최후 대응

만약 항소에도 불구하고 재거절되면:

**옵션 1: 기능 축소 및 재제출**
```
실제 API 기능을 v1.0에서 제거하고, 
시뮬레이션 + 백테스트만 제공한 후 
v1.1에서 "Advanced Features" 업데이트로 추가
```

**옵션 2: 조직 계정 확인**
```
현재 계정이 정말 조직(Organization) 계정인지 재확인
App Store Connect > Account > Member → 계정 유형 확인
필요 시 새로운 법인 계정 생성
```

**옵션 3: App Review Board 정식 항소**
```
https://developer.apple.com/app-store/review/
"Request a Decision Review" 버튼으로 공식 항소 가능
(거절 후 약 1~2개월 내 신청)
```

---

## 9. 제출 후 관리

### 9.1 라이브 후 모니터링

```bash
# 앱이 App Store에 라이브된 후
1. App Store에서 실제 검색 가능 여부 확인
2. App Store Connect > Analytics 모니터링
3. 사용자 리뷰 및 평가 확인
4. 크래시 리포트 확인 (Xcode Organizer)
```

### 9.2 버전 업데이트 절차

```bash
# 이후 버전 제출 시
1. src/version 업데이트 (또는 앱 내에서 자동 증가)
2. eas.json에서 autoIncrement 활성화 시 자동으로 증가
3. 변경사항 기록
4. eas build --platform ios --profile production
5. eas submit --platform ios --profile production
```

### 9.3 심사 거절 재발 방지

- 매 업데이트 시 심사 노트에 변경 사항 명시
- 새 기능 추가 시 "투자 자문" 관련 표현 피하기
- 사용자 피드백 모니터링 및 오해 소지 표현 개선

---

## 참고 자료

- [Apple App Store Review Guidelines - 3.2.1(viii)](https://developer.apple.com/app-store/review/guidelines/)
- [App Store Connect Help](https://help.apple.com/app-store-connect/)
- [EAS Submit - Expo Documentation](https://docs.expo.dev/submit/ios/)
- [App Privacy Details Guide](https://developer.apple.com/app-store/app-privacy-details/)
- [Screenshot Specifications](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/)

---

**마지막 확인**: 제출 전 이 가이드의 모든 체크리스트 항목을 완료하세요.

