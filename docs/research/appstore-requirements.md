# Apple App Store 심사 요건 — 개인 투자자용 주식 자동 매매 보조 앱

> 작성일: 2026-06-11  
> 대상: 사용자 본인 증권사 OpenAPI 키 기반 / 모의투자(시뮬레이션) 기본 모드 / iOS 앱 (Expo/EAS 빌드)  
> 이 문서는 법적 조언이 아닙니다. 최종 제출 전 법률 전문가와 Apple 심사팀에 직접 확인하시기 바랍니다.

---

## 목차

1. [Guideline 3.2.1(viii) — 금융기관 제출 요건과 개인 개발자](#1-guideline-321viii)
2. [Guideline 5.1.1(ix) / 2.3.1 / 5.6 — 관련 조항](#2-관련-가이드라인)
3. [금융 앱 필수 요소](#3-금융-앱-필수-요소)
4. [출시 체크리스트](#4-출시-체크리스트)
5. [EAS Build로 iOS 앱 제출 절차](#5-eas-build-제출-절차)
6. [한국 규제 참고 — 자본시장법](#6-한국-규제-자본시장법)
7. [심사 통과 가능성을 높이는 권고안](#7-심사-통과-권고안)

---

## 1. Guideline 3.2.1(viii)

### 조항 원문 (2026년 6월 기준)

> "Apps used for financial trading, investing, or money management should be submitted by the financial institution performing such services and must have necessary licensing and permissions in the locations where you make them available."

**번역**: 금융 거래, 투자, 또는 자금 관리에 사용되는 앱은 해당 서비스를 수행하는 금융기관이 제출해야 하며, 앱이 제공되는 지역에서 필요한 인허가 및 허가를 보유해야 한다.

> **중요 변경 사항**: 이전 버전의 가이드라인에는 "금융기관이 제공하는 공개 API를 사용하는 경우(public API exception)"라는 예외 조항이 있었으나, **2024~2025년 업데이트에서 해당 예외 조항이 삭제**되었다. 2025년 6월 개정에서는 금융 앱이 서비스를 제공하는 모든 지역에서 적절한 인허가를 보유해야 한다는 요건이 더욱 강화되었다.

---

### 1.1 개인 개발자에게 어떻게 적용되는가

| 구분 | 적용 여부 |
|------|----------|
| 직접 금융 거래 실행 (실계좌 주문) | **적용됨** — 금융기관 계정으로 제출 필요 |
| 투자일임/자문 서비스 제공 | **적용됨** — 인허가 필요 |
| 사용자 본인 API 키를 이용한 주문 보조 | **회색 지대** — 앱 성격에 따라 다름 |
| 순수 시뮬레이션/백테스트 도구 | **적용 가능성 낮음** — 포지셔닝이 핵심 |
| 거래 일지(Journal) / 포트폴리오 추적 | **적용 가능성 낮음** — 다수 승인 사례 존재 |

**핵심 해석**: 가이드라인의 표현이 "must"가 아닌 "should"이기 때문에 절대적 금지는 아니나, Apple 심사팀은 실질적인 금융 서비스 제공 여부를 기준으로 판단한다. 앱이 자금을 직접 취급하거나 투자 판단을 제공한다면 금융기관 계정 제출이 사실상 필수다.

---

### 1.2 거절 사례 (Apple Developer Forums 기반)

- **사례 A** (Forum Thread #118805): 은행 계좌를 Plaid API로 연동하고 잔액 부족 시 대출 상품을 연결해 주는 앱 → "금융 서비스를 제공하는 앱은 해당 서비스를 수행하는 금융기관이 제출해야 한다"는 이유로 거절. 공개 API 예외 조항을 근거로 항소했으나 효과 없었음.
- **사례 B** (Forum Thread #704470): 사용자가 Wells Fargo → Robinhood 계좌 간 자금 이동을 보조하는 앱 → 동일 이유로 거절. 공개 API 사용에도 불구하고 "금융 이동을 촉진"한다는 이유로 기각.
- **사례 C** (Forum Thread #108013): MRG Finance 개발자 — 개인 계정으로 금융 앱 제출 후 "개인이 아닌 회사가 제출해야 한다"는 안내를 받음.
- **사례 D** (Forum Thread #100042): 3.2.1 Business 조항으로 거절된 개발자 — Apple이 반복적으로 "법인(legal entity)" 제출을 요구함.

---

### 1.3 통과 사례 및 통과 가능 앱 유형

앱 스토어에 현재 승인된 앱 중 개인 개발자 또는 소규모 팀이 제출한 유형:

| 앱 유형 | 대표 예시 | 핵심 차별 요소 |
|---------|----------|--------------|
| 거래 일지(Trading Journal) | SuperTrader (Trade Like A Pro SRL), AccuTrader, UltraTrader | 직접 주문 실행 없음, CSV 수동 임포트 |
| 포트폴리오 추적기 | Portfolio Trader, Marketlog, StockInsider | 데이터 표시만, 주문 실행 없음 |
| AI 분석 보조 | AInvest, MAXE | 분석·추천만, 직접 거래 없음 |
| 주가 알림 | Stock Alerts & Tracker | 알림 발송만, 주문 없음 |

**공통점**: 이들 앱은 모두 **직접 주문 실행이 없으며**, 데이터 분석/기록/알림에 집중한다.

---

### 1.4 통과 확률을 높이는 포지셔닝 전략

**전략 1 — 시뮬레이션/교육 도구로 포지셔닝**  
앱 이름, 부제, 설명에서 "trading assistant" 대신 "simulation", "paper trading", "backtesting", "strategy tester"를 전면에 배치한다. 실제 거래 기능은 별도의 "고급 기능"으로 구분하고, 기본 모드를 모의투자로 설정한다.

**전략 2 — 사용자 본인 키/계좌 사용 명시**  
앱 설명과 심사 노트에 다음을 명확히 기술한다:
- "본 앱은 금융 서비스를 제공하지 않습니다."
- "사용자가 직접 발급한 증권사 OpenAPI 키를 사용합니다."
- "앱 자체는 사용자 자금에 접근하거나 보관하지 않습니다."
- "주문 실행 책임은 전적으로 사용자 본인에게 있습니다."

**전략 3 — 실제 거래 기능 분리**  
모의투자(시뮬레이션) 모드를 기본으로 설정하고, 실제 API 주문 연동은 "실험적 기능" 또는 사용자가 명시적으로 활성화해야 하는 선택 기능으로 구분한다.

**전략 4 — 조직 계정으로 제출**  
Guideline 5.1.1(ix)에 따라 고도로 규제된 분야의 앱은 개인(individual)이 아닌 **법인(legal entity) 계정**으로 제출해야 한다. 개인 계정을 조직 계정으로 전환하거나 새로운 조직 계정을 생성하면 거절 리스크가 현저히 줄어든다.

**전략 5 — 메타데이터 정확성**  
앱 설명과 실제 기능이 완전히 일치해야 한다. 심사 노트에서 모든 기능을 명시하고, "투자 손실 책임 없음" 면책 고지를 앱 내 첫 화면 또는 설정 화면에 삽입한다.

---

## 2. 관련 가이드라인

### 2.1 Guideline 5.1.1(ix) — 고도 규제 분야 법인 제출

**원문**:
> "Apps that provide services in highly regulated fields (such as banking and financial services, healthcare, gambling, legal cannabis use, air travel and crypto exchanges) or that require sensitive user information should be submitted by a legal entity that provides the services, and not by an individual developer."

**적용**: 금융 서비스 앱은 **개인 개발자가 아닌 법인**이 제출해야 한다. 이는 Guideline 3.2.1(viii)와 상호 보완 관계에 있으며, 금융 앱에서 개인 계정 제출은 이중 리스크를 만든다.

**대응**: Apple Developer Program에 조직(Organization)으로 등록하거나, 개인 계정을 조직 계정으로 전환한다.

- D-U-N-S 번호 발급 (Dun & Bradstreet, 무료) 필요
- 사업자등록증 또는 법인 서류 제출
- Apple Developer Support에 전환 요청

---

### 2.2 Guideline 2.3.1 — 숨겨진 기능 및 정확한 메타데이터

**원문 요약**:
> "Don't include any hidden, dormant, or undocumented features in your app. All new features, functionality, and product changes must be described with specificity in the Notes for Review section."

**적용 포인트**:
- API 키를 통해 실제 주문이 가능한 경우, 심사 노트에 명시적으로 기재해야 한다.
- 모의투자 모드와 실제 거래 모드의 차이를 앱 내에서 명확히 구분해야 한다.
- "투자 손실 책임 없음" 기능이 실제로 작동하는지 심사관이 확인할 수 있어야 한다.
- 범용적 설명("trading app")이 아닌 구체적 설명("사용자 본인 증권사 API 키를 입력하여 모의 주문을 실행하는 시뮬레이션 도구")을 사용해야 한다.

---

### 2.3 Guideline 5.1.1 (i~iv) — 개인정보 수집 및 보관

| 조항 | 요건 |
|------|------|
| 5.1.1(i) | 개인정보처리방침 URL 필수 (App Store Connect 메타데이터 + 앱 내 쉽게 찾을 수 있는 위치) |
| 5.1.1(ii) | 데이터 수집 시 사용자 동의 필요, 유료 기능을 데이터 동의에 연동 불가 |
| 5.1.1(iii) | 데이터 최소 수집 원칙 — 핵심 기능에 필요한 데이터만 수집 |
| 5.1.1(iv) | 사용자 권한 설정 존중, 불필요한 데이터 접근 강요 불가 |

**주식 매매 보조 앱 관련**: API 키는 매우 민감한 정보이므로, 로컬 저장(Keychain) 여부, 서버 전송 여부, 암호화 방식을 개인정보처리방침에 명시해야 한다.

---

### 2.4 Guideline 5.6 — 개발자 행동 기준

**원문 요약**: 개발자는 앱이 실제로 하는 일을 정직하게 나타내야 하며, 사기적이거나 오해를 유발하는 방식으로 앱을 마케팅해서는 안 된다. 위반 시 Apple Developer Program에서 제명될 수 있다.

**적용**: 앱 이름/설명에서 "자동 수익", "AI 투자 보장" 등의 과장된 표현은 절대 금지. 앱이 단순 보조 도구임을 명확히 표현해야 한다.

---

## 3. 금융 앱 필수 요소

### 3.1 면책 고지 (Investment Disclaimer)

앱 내 첫 실행 시 또는 설정 화면에 다음 내용을 포함한 면책 고지를 표시해야 한다:

```
[필수 면책 고지 예시]
본 앱은 투자 정보 제공 및 시뮬레이션 목적으로만 제공됩니다.
본 앱을 통한 투자 결정으로 발생하는 모든 손익의 책임은 사용자 본인에게 있으며,
개발자는 어떠한 투자 손실에 대해서도 책임을 지지 않습니다.
본 앱은 금융투자 자문 서비스가 아닙니다.
```

**권장 위치**: 
- 앱 첫 실행 시 동의 화면 (체크박스 포함)
- 실제 거래 API 연동 설정 화면
- 앱 설정 > 법적 정보 섹션

---

### 3.2 개인정보처리방침 URL

**요건**:
- App Store Connect의 "Privacy Policy URL" 필드에 실제 접근 가능한 URL 입력 (필수)
- 앱 내 설정 > 개인정보처리방침 링크 (필수)
- URL은 제출 전 실제로 접근 가능해야 함

**개인정보처리방침에 포함되어야 할 항목** (주식 자동 매매 보조 앱 기준):
- 수집 데이터: API 키 (로컬 Keychain 저장), 사용자 설정, 시뮬레이션 로그
- 미수집 데이터: 실제 자금, 거래 내역 (서버 전송 없음)
- 제3자 공유 여부
- 데이터 보존 기간 및 삭제 방법
- 사용자 권리 (GDPR, 개인정보보호법)

---

### 3.3 App Privacy 영양표시 (Privacy Nutrition Label)

App Store Connect에서 제출 전 App Privacy 섹션에 아래 데이터 유형을 정확히 신고해야 한다.

**일반적인 주식 매매 보조 앱의 데이터 신고 항목**:

| 카테고리 | 항목 | 수집 여부 | 용도 |
|---------|------|----------|------|
| Identifiers | User ID | 계정 기능이 있을 경우 Yes | App Functionality |
| Financial Info | Other Financial Info (API 키) | 로컬 저장만이면 미신고 가능 | App Functionality |
| Usage Data | Product Interaction | 앱 내 행동 분석 시 Yes | Analytics |
| Diagnostics | Crash Data | 크래시 리포트 수집 시 Yes | App Functionality |
| Contact Info | Email | 계정 가입 시 Yes | App Functionality |

**주의**: API 키를 기기의 Keychain에만 저장하고 서버로 전송하지 않는다면, "Financial Info"는 신고 불필요할 수 있다. 단, 이를 개인정보처리방침에 명시해야 한다.

---

### 3.4 수출 규정 — ITSAppUsesNonExemptEncryption

**개요**: 앱이 암호화를 사용하는 경우, `Info.plist`에 해당 키를 선언해야 한다.

**설정 기준**:

| 상황 | 설정값 | 필요 서류 |
|------|--------|----------|
| HTTPS/TLS만 사용 (Apple OS 내장 암호화) | `NO` | 없음 |
| 제3자 암호화 라이브러리 사용 (OpenSSL 등) | `YES` | 프랑스 암호화 신고서 (프랑스 배포 시) |
| 독자적 암호화 알고리즘 사용 | `YES` | US CCATS + 프랑스 신고서 |

**주식 매매 보조 앱의 일반적 설정**:  
앱이 HTTPS로 증권사 API와 통신하고, API 키를 iOS Keychain(Apple 내장 암호화)에 저장한다면:

```xml
<!-- Info.plist -->
<key>ITSAppUsesNonExemptEncryption</key>
<false/>
```

**Expo/EAS 설정** (`app.json`):
```json
{
  "ios": {
    "infoPlist": {
      "ITSAppUsesNonExemptEncryption": false
    }
  }
}
```

---

## 4. 출시 체크리스트

### 4.1 Apple Developer Program 등록

- [ ] **Apple Developer Program 가입** — 연 $99 USD (https://developer.apple.com/programs/)
- [ ] **계정 유형**: 금융 앱의 경우 **Organization(조직) 계정**으로 등록 권장 (5.1.1(ix) 대응)
  - D-U-N-S 번호 필요 (Dun & Bradstreet에서 무료 신청, 발급 약 1~2주 소요)
  - 개인 계정을 조직 계정으로 전환 가능 (Apple Developer Support에 문의)
- [ ] **기존 개인 계정 보유 시**: 조직 전환 또는 별도 법인 계정 생성

---

### 4.2 번들 ID (Bundle Identifier)

- [ ] 역 도메인 형식 사용: `com.yourcompany.stockjs`
- [ ] App Store Connect에서 앱 생성 시 영구 등록 (이후 변경 불가)
- [ ] `app.json` 또는 `app.config.js`에 설정:

```json
{
  "ios": {
    "bundleIdentifier": "com.yourcompany.stockjs"
  }
}
```

---

### 4.3 앱 아이콘

- [ ] **1024 × 1024 px** PNG 파일 (알파 채널 없음, 투명 배경 불가)
- [ ] 직각 모서리 (Apple이 자동으로 둥근 모서리 적용)
- [ ] `app.json`에 경로 지정: `"icon": "./assets/icon.png"`
- [ ] EAS Build가 자동으로 모든 크기로 변환

---

### 4.4 스크린샷 규격 (2026년 기준)

**현행 필수/권장 규격**:

| 디스플레이 | 픽셀 (세로) | 상태 |
|-----------|------------|------|
| **6.9인치** (iPhone 17 Pro Max 등) | **1260 × 2736 px** | **필수** (신규 앱 제출 시) |
| **6.5인치** (iPhone 14 Plus 등) | 1284 × 2778 px | 6.9인치 미제공 시 필수 |
| **6.3인치** (iPhone 16 Pro 등) | 1179 × 2556 px | 선택 (6.5인치에서 자동 스케일) |
| **5.5인치** (iPhone 8 Plus 등) | 1242 × 2208 px | **더 이상 필수 아님** |

> **권장 전략**: 6.9인치 (1260 × 2736 px) 스크린샷 1~10장만 제출하면 모든 기기에 자동 스케일링 적용됨.

**스크린샷 포함 권장 장면**:
1. 모의투자 메인 대시보드 (포트폴리오 현황)
2. API 키 입력 화면 (시뮬레이션 모드 강조)
3. 전략 백테스트 결과 화면
4. 면책 고지 화면
5. 거래 내역/분석 화면

---

### 4.5 심사 노트 (Notes for Review)

App Store Connect의 "Notes for Review" 필드에 아래 내용을 영문으로 기재한다:

```
[심사 노트 예시 템플릿]

App Overview:
This app is a personal investment simulation and trading assistant tool. 
It does NOT provide financial services, manage user funds, or execute trades 
on behalf of users.

How It Works:
- Users enter their own brokerage OpenAPI credentials (e.g., Korea Investment & 
  Securities Open API). The app does not store or transmit these keys to any server.
- Default mode is SIMULATION (paper trading). Real API order submission is an 
  opt-in advanced feature that users must explicitly enable.
- The app assists users in monitoring, backtesting, and simulating their own 
  personal trading strategies.

Demo Account for Review:
- Mode: Simulation Mode (no real API key required)
- To access full simulation features: tap "Start Simulation" on the main screen
- Demo credentials (if account login required): 
  Email: demo@example.com / Password: Demo1234!
  (Pre-loaded with sample portfolio data)

Encryption:
- The app uses standard HTTPS/TLS for all network communication.
- API keys are stored locally in the iOS Keychain only.
- ITSAppUsesNonExemptEncryption = false

This app is intended solely for personal use by individual investors who 
already have their own brokerage accounts and API access.
```

---

## 5. EAS Build 제출 절차

### 5.1 사전 준비

```bash
# EAS CLI 글로벌 설치
npm install -g eas-cli

# Expo 계정 로그인
eas login

# 프로젝트 EAS 설정 초기화
eas build:configure
```

---

### 5.2 app.json 필수 설정

```json
{
  "expo": {
    "name": "주식 매매 보조",
    "slug": "stock-assistant",
    "version": "1.0.0",
    "ios": {
      "bundleIdentifier": "com.yourcompany.stockassistant",
      "buildNumber": "1",
      "infoPlist": {
        "ITSAppUsesNonExemptEncryption": false,
        "NSUserTrackingUsageDescription": "광고 개인화를 위해 사용됩니다."
      }
    },
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png"
    }
  }
}
```

---

### 5.3 eas.json 설정

```json
{
  "cli": {
    "version": ">= 12.0.0"
  },
  "build": {
    "production": {
      "ios": {
        "distribution": "store"
      }
    }
  },
  "submit": {
    "production": {
      "ios": {
        "ascAppId": "YOUR_APP_STORE_CONNECT_APP_ID",
        "appleTeamId": "YOUR_TEAM_ID"
      }
    }
  }
}
```

---

### 5.4 iOS 프로덕션 빌드

```bash
# iOS 프로덕션 빌드 생성
eas build --platform ios --profile production

# 빌드 완료 후 자동으로 .ipa 파일 생성됨
# EAS 클라우드 빌드 또는 로컬 빌드 선택 가능
eas build --platform ios --profile production --local
```

---

### 5.5 App Store Connect 제출

**방법 1: EAS Submit 사용 (권장)**

```bash
# 가장 최근 빌드를 App Store Connect에 제출
eas submit --platform ios --profile production

# 또는 특정 빌드 ID로 제출
eas submit --platform ios --id YOUR_BUILD_ID
```

**방법 2: 빌드 후 자동 제출**

```bash
# 빌드 완료 즉시 자동 제출
eas build --platform ios --profile production --auto-submit
```

**제출 전 필요한 인증 정보**:
- Apple ID 또는 App Store Connect API Key
- `ascAppId`: App Store Connect에서 앱 생성 후 "Apple ID" 확인
  - App Store Connect → 앱 선택 → App Store 탭 → App Information → Apple ID

---

### 5.6 App Store Connect 제출 후 처리

1. 빌드 업로드 후 TestFlight에 약 10~15분 내 처리됨
2. App Store Connect에서 앱 버전 정보 완성:
   - 스크린샷 업로드
   - 앱 설명 (한국어/영어)
   - Privacy Policy URL 입력
   - App Privacy 데이터 신고
   - 심사 노트 작성
   - 수출 규정 준수 선언
3. "Submit for Review" 클릭
4. 심사 기간: 통상 24~48시간 (첫 제출 시 최대 7일)

---

## 6. 한국 규제: 자본시장법

### 6.1 자동매매 프로그램의 법적 분류 기준

한국 자본시장과 금융투자업에 관한 법률(자본시장법)상 자동매매 프로그램은 다음 기준으로 분류된다:

| 행위 유형 | 법적 분류 | 인허가 요건 |
|---------|---------|-----------|
| 사용자가 종목/수량/가격/시기를 직접 지정하고, 조건 충족 시 자동 주문만 실행 | 규제 대상 아님 | 불필요 |
| 불특정 다수에게 투자 판단(종목 추천 등)을 제공 | 유사투자자문업 (자본시장법 제101조) | 금융위원회 신고 |
| 특정인에게 개별 투자 판단 제공 | 투자자문업 (제6조) | 금융위원회 등록 |
| 투자 판단을 위임받아 자동으로 자산 운용 | 투자일임업 (제6조) | 금융위원회 등록 |

**핵심 판례**: 금융위원회·금융감독원 유권해석 — "고객이 직접 매매 조건을 지정하고, 해당 조건 충족 시 자동으로 주문을 실행하는 시스템 제공 행위는 투자자문업 또는 투자일임업에 해당하지 않는다."

---

### 6.2 개인 투자자용 보조 앱의 법적 지위

**본 앱(사용자 본인 API 키, 모의투자 기본)의 경우**:

- **모의투자 전용 모드**: 규제 대상이 아님
- **실제 주문 실행 보조 (사용자가 조건 직접 설정)**: 투자자문/일임업 해당 안 됨 (유권해석 기준)
- **종목 추천 기능 포함 시**: 불특정 다수 대상이면 유사투자자문업 해당 가능 → 금융위원회 신고 필요
- **타인의 계좌를 대신 운용 시**: 투자일임업 해당 → 등록 필요

**주의**: 유사투자자문업자가 자동매매 프로그램을 연동하여 영업하는 경우, **미등록 투자일임업**에 해당할 수 있어 자본시장법상 처벌 대상이 된다. 개인이 본인 계좌에만 사용하는 경우는 규제 대상에서 제외된다.

---

### 6.3 한국투자증권 Open API 사용 시 참고

- KIS Developer API (한국투자증권): https://github.com/koreainvestment/open-trading-api
- 모의투자 환경 별도 제공 (vts.hometrade.co.kr)
- 실계좌 API 키와 모의투자 API 키 분리 관리 필수

---

## 7. 심사 통과 가능성을 높이는 권고안

### [최우선] 앱 포지셔닝 재정의

**"트레이딩 앱"이 아닌 "투자 시뮬레이션 및 전략 분석 도구"로 포지셔닝**해야 한다.

- 앱 이름: "주식 전략 시뮬레이터" / "투자 전략 테스터" 등 시뮬레이션을 전면화
- 앱 부제: "모의투자 | 백테스트 | 전략 분석"
- 앱 설명 첫 문단: "본 앱은 사용자 본인의 투자 전략을 시뮬레이션하고 분석하는 도구입니다. 금융 서비스나 투자 자문을 제공하지 않습니다."

---

### [필수] 조직 계정으로 제출

개인(Individual) Apple Developer 계정으로는 Guideline 5.1.1(ix)에 의해 거절 리스크가 높다. 반드시 **Organization(조직) 계정**으로 제출해야 한다.

- 1인 개발자라도 개인사업자(프리랜서) 등록 후 D-U-N-S 번호로 조직 계정 신청 가능
- 한국 사업자등록증 기반으로 신청 가능

---

### [필수] 모의투자 모드를 기본값으로

심사 시 심사관이 앱을 직접 테스트한다. 실제 API 키 없이도 앱의 모든 핵심 기능을 체험할 수 있는 **데모/시뮬레이션 모드를 기본값**으로 설정해야 한다.

---

### [필수] 심사 노트 상세 작성

심사 노트에 다음 내용을 반드시 영문으로 기재한다:
1. 앱이 금융 서비스가 아님을 명시
2. 사용자 본인 API 키 사용 방식 설명
3. 자금 취급 없음 명시
4. 데모 계정 또는 시뮬레이션 모드 접근 방법
5. 암호화 방식 (`ITSAppUsesNonExemptEncryption = false`)

---

### [강력 권장] 기능 범위 제한 (초기 버전)

첫 버전에서는 다음 기능만 포함하고, 실제 주문 실행 기능은 **향후 업데이트로 단계적 추가**를 권장한다:

| 초기 버전 포함 (안전) | 이후 버전 추가 (신중하게) |
|--------------------|----------------------|
| 모의투자 시뮬레이션 | 실제 API 주문 연동 |
| 포트폴리오 현황 표시 | 자동 주문 스케줄링 |
| 백테스트 분석 | 실시간 자산 잔고 표시 |
| 거래 전략 기록 | 자동 손절/익절 실행 |
| 주가 알림 | — |

---

### [권장] 면책 고지 의무화

앱 첫 실행 시 사용자가 반드시 확인하고 동의해야 하는 면책 고지 화면을 구현한다. 동의 없이는 앱의 주요 기능에 접근할 수 없도록 설계한다.

---

### [권장] 개인정보처리방침 사전 배포

앱 심사 제출 전에 개인정보처리방침 페이지를 실제 URL로 공개한다 (GitHub Pages, Notion 공개 페이지, 별도 도메인 모두 가능). App Store Connect에 입력하는 URL은 제출 시점에 반드시 접근 가능해야 한다.

---

### [참고] 심사 거절 시 항소 전략

Guideline 3.2.1(viii)로 거절될 경우:
1. **Resolution Center**에서 항소
2. 앱이 "금융 서비스 제공"이 아닌 "개인 투자 시뮬레이션 도구"임을 재강조
3. 앱이 자금을 취급하지 않음, 사용자 본인 키만 사용함을 증빙
4. **App Review Board**에 정식 항소 가능

---

## 참고 자료

- [Apple App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [App Privacy Details - Apple Developer](https://developer.apple.com/app-store/app-privacy-details/)
- [ITSAppUsesNonExemptEncryption 문서](https://developer.apple.com/documentation/bundleresources/information-property-list/itsappusesnonexemptencryption)
- [Export Compliance - App Store Connect](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)
- [EAS Submit - Expo Docs](https://docs.expo.dev/submit/ios/)
- [Screenshot Specifications - App Store Connect](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/)
- [금융위원회 유사투자자문업자 자동매매 해석](https://casenote.kr/%EA%B8%88%EC%9C%B5%EC%9C%84%EC%9B%90%ED%9A%8C%C2%B7%EA%B8%88%EC%9C%B5%EA%B0%90%EB%8F%85%EC%9B%90/c83ec87490)
- [자본시장법 스마트리밸런싱 유권해석](https://casenote.kr/%EA%B8%88%EC%9C%B5%EC%9C%84%EC%9B%90%ED%9A%8C%C2%B7%EA%B8%88%EC%9C%B5%EA%B0%90%EB%8F%85%EC%9B%90/2da7fcc676)
- [한국투자증권 Open API GitHub](https://github.com/koreainvestment/open-trading-api)
- [Apple Developer Forums - 3.2.1(viii) 논의](https://developer.apple.com/forums/thread/704470)
- [Apple Developer Forums - App Rejection Discussion](https://developer.apple.com/forums/thread/118805)
