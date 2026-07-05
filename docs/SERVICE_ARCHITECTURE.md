# 세타리오(Setario) 다중 사용자 실서비스 전환 — 기술 설계서

> 작성일: 2026-07-05
> 작성: 백엔드 아키텍처(Sonnet)
> 목적: 현재의 **온디바이스 시뮬레이터(로컬 전용 앱)** 세타리오를, **회원가입 + 사용자별 KIS 키 기반 자동매매를 서버에서 상시 실행**하는 다중 사용자 실서비스로 전환하기 위한 기술 설계
> 전제: `docs/research/appstore-requirements.md`의 규제 포지셔닝을 그대로 유지한다 — **도구형 BYOK(Bring Your Own Key) 모델**. 세타리오/BMB-LAB은 금융기관이 아니며, 사용자 자금·증권 계좌를 대신 소유·운용하지 않는다. 서버는 "사용자가 미리 설정한 조건에 따라 사용자 본인의 API 키로 사용자 본인 계좌에 주문을 대행 실행하는 도구"로만 동작해야 한다 (자본시장법상 투자일임업 미해당 유권해석의 전제조건).

---

## 0. 규제 전제 재확인 (설계 전체를 관통하는 제약)

`appstore-requirements.md` 6.1의 금융위원회·금융감독원 유권해석을 그대로 인용한다:

> "고객이 직접 매매 조건을 지정하고, 해당 조건 충족 시 자동으로 주문을 실행하는 시스템 제공 행위는 투자자문업 또는 투자일임업에 해당하지 않는다."

이 유권해석이 성립하려면 서버 아키텍처가 다음 3가지를 **기술적으로 증명 가능**해야 한다. 이후 모든 설계 결정(특히 5장 키 커스터디)은 이 3원칙에서 파생된다.

1. **조건은 사용자가 직접 설정** — 서버/엔진은 종목 추천이나 매매 타이밍을 자체 판단하지 않는다. 사용자가 만든 전략 파라미터(이동평균 기간, RSI 임계값, 손절가 등)만 기계적으로 실행한다.
2. **자금은 항상 사용자 본인 계좌에 있다** — 세타리오는 예치금을 받지 않는다(PG/에스크로 없음). 서버가 보유하는 것은 "주문을 대신 넣을 수 있는 API 키"뿐이며, 이는 위임장이 아니라 도구다.
3. **키는 사용자가 언제든 회수 가능** — 키 삭제 시 서버의 실행 권한이 즉시 소멸한다. 이는 "일임"이 아니라 "사용자가 스위치를 켜둔 자동화 도구"임을 뒷받침한다.

이 3원칙은 Apple 3.2.1(viii)/5.1.1(ix) 대응(금융기관 제출 회피)과도 동일한 논리를 공유한다 — **"세타리오는 금융서비스를 제공하지 않고, 사용자 본인 키로 사용자 본인이 설정한 자동화를 대행 실행하는 도구"**라는 하나의 포지셔닝이 App Store 심사와 자본시장법 양쪽에 대한 방어선이다. 따라서 이 설계서의 모든 컴포넌트 이름(엔진 "워커", 사용자 "전략", 키 "보관함")도 이 포지셔닝과 어긋나지 않게 잡는다.

---

## 1. 전체 아키텍처 다이어그램 (텍스트)

```
┌──────────────────────┐
│   Expo 앱 (iOS/AOS)   │  - 회원가입/로그인 UI
│  expo-router + RN     │  - 전략 설정 UI (조건 입력, 서버로 전송만, 로컬 실행 없음)
│                        │  - KIS App Key/Secret 입력 → HTTPS로 1회 전송 (평문은 절대 저장 안 함)
│                        │  - 체결/오류 알림 수신 (Expo Push)
└──────────┬────────────┘
           │ HTTPS (TLS1.3) — REST + WebSocket(선택, 실시간 체결 스트림)
           ▼
┌──────────────────────────────────────────────────────────┐
│                    API 서버 (NestJS)                       │
│  - AuthModule: 회원가입/소셜로그인 세션 발급 (JWT/세션)      │
│  - UsersModule, StrategiesModule, TradesModule             │
│  - CredentialsModule: KIS 키 "봉투암호화 → DB 저장"만 수행    │
│                        (복호화는 절대 이 프로세스에서 안 함)   │
│  - SubscriptionsModule: IAP 영수증 검증/웹훅                │
│  - 큐 프로듀서: 전략 등록/변경 시 BullMQ 잡 등록/업데이트      │
└──────────┬───────────────────────────────┬─────────────────┘
           │                                │
           ▼                                ▼
┌───────────────────────┐      ┌──────────────────────────────┐
│  Postgres (RDS/Supabase)│      │   Redis (BullMQ 큐 + Rate     │
│  users/strategies/      │      │   Limiter 상태 저장)           │
│  kis_credentials(암호문)│      └───────────┬──────────────────┘
│  trades/engine_runs/    │                  │
│  subscriptions          │                  ▼
└───────────────────────┘      ┌──────────────────────────────────────┐
                                 │      엔진 워커 풀 (NestJS Worker /      │
                                 │      Node BullMQ Worker, 수평 확장)     │
                                 │  - 잡 실행 시에만 KMS로 키 복호화        │
                                 │    (메모리에만 존재, 디스크/로그 금지)    │
                                 │  - 사용자별 Rate Limiter 인스턴스        │
                                 │    (KIS 계정별 초당 제한 준수)           │
                                 │  - 전략 파라미터 평가 → KIS 주문 API 호출│
                                 │  - 체결/오류 결과를 API 서버로 콜백       │
                                 │  - 복호화 키는 처리 직후 명시적 zeroize  │
                                 └───────────────┬───────────────────────┘
                                                 │ HTTPS (사용자 본인 App Key/Secret)
                                                 ▼
                                 ┌──────────────────────────────┐
                                 │   한국투자증권 (KIS) OpenAPI    │
                                 │   실전/모의 서버 (사용자 계좌)   │
                                 └──────────────────────────────┘

  ┌───────────────────────────┐        ┌───────────────────────────┐
  │  KMS (AWS KMS / GCP KMS)  │◄───────│  키 봉투암호화/복호화 요청    │
  │  CMK 1개 + 사용자별 DEK      │        │  (API 서버 저장 시, 워커     │
  │  감사로그(CloudTrail)       │        │   실행 시에만 호출)          │
  └───────────────────────────┘        └───────────────────────────┘

  ┌───────────────────────────┐
  │  Expo Push → FCM/APNs     │  체결/오류/일일 리포트 알림
  └───────────────────────────┘
```

**핵심 데이터 흐름 원칙**: 앱은 KIS와 절대 직접 통신하지 않는다(전략 실행이 목적일 때). API 서버도 KIS 키를 복호화하지 않는다. 오직 **엔진 워커의 실행 중 메모리**에서만 평문 키가 존재한다. 이는 5장에서 상세 설계한다.

---

## 2. 인증/회원가입

### 2.1 비교표

| 항목 | Supabase Auth | Firebase Auth | 자체 구축 (NestJS + Passport) |
|---|---|---|---|
| 소셜 로그인(Apple/Google) | 내장 지원, 설정만 하면 됨 | 내장 지원, 성숙도 최고 | Passport 전략 직접 구현/유지보수 |
| Postgres 통합 | **RLS로 DB 레벨 접근 제어 가능**, `auth.users`와 FK 직결 | 별도(Firestore/RTDB) — Postgres 쓰려면 사용자 매핑 직접 구현 | 자유도 최고, 통합 자체 구현 |
| 가격(2026년 기준) | Free / **Pro $25/월**(조직당) / Team $599/월. 5만 MAU까지 Free 범위에서 커버 가능 | Auth 자체는 **5만 MAU까지 무료**, SMS 인증은 별도 과금, Blaze 종량제 | 인프라 비용만(EC2/RDS 등), 라이선스 비용 없음 |
| 세션/JWT 관리 | JWT 발급 내장, RLS와 자동 연동 | Firebase ID Token, 커스텀 클레임 별도 설계 필요 | 직접 구현(refresh 토큰 로테이션 등 보안 이슈 직접 관리) |
| 인프라 결합도 | Postgres 자체가 곧 백엔드 DB — **이번 설계의 DB(Postgres)와 1:1로 맞음** | DB를 Postgres(RDS)로 별도 운영 시 Firebase Auth와 이중 인프라 | NestJS API 서버와 완전히 동일 스택 |
| 개발 속도 | 빠름(회원가입/소셜로그인 대부분 SDK로 해결) | 빠름 | 느림(보안 취약점 직접 검증 필요 — 비밀번호 해시, 세션 고정 공격 등) |
| 자체 리스크 | Supabase 벤더 종속(다만 Postgres라 마이그레이션 경로는 있음) | Google 생태계 종속, Postgres와는 이질적 | 전적으로 팀 책임 — 회원가입처럼 공격 표면이 큰 영역을 직접 만드는 리스크 |
| 한국 서비스 적합성 | 리전 선택 가능(ap-northeast 계열), 문서 한글화는 약함 | 국내 사례 많음, 문서/커뮤니티 풍부 | 제약 없음 |

### 2.2 추천: **Supabase Auth**

이유:
1. **DB가 이미 Postgres로 확정**(3장). Supabase Auth는 `auth.users` 테이블과 Row Level Security(RLS)로 애플리케이션 DB와 인증이 한 몸으로 붙는다 — `kis_credentials`, `strategies` 같은 민감 테이블에 "본인 행만 조회 가능" 정책을 DB 레벨에서 강제할 수 있어, API 서버 버그로 인한 크로스테넌트 유출 위험이 구조적으로 줄어든다(6장 멀티테넌트 격리와 직결).
2. 소셜 로그인(Apple/Google) 설정이 몇 줄로 끝나 M2~M3 개발 속도에 유리하다.
3. 초기 100~1,000명 규모에서는 Free/Pro($25/월) 티어로 충분해 비용 리스크가 낮다(9장).
4. 자체 구축(NestJS+Passport) 대비, "비밀번호 재설정/이메일 인증/세션 탈취 방지" 같은 인증 특유의 보안 이슈를 직접 떠안지 않아도 된다 — 금융 인접 서비스에서 인증 자체 구현은 리스크 대비 이득이 작다.

**단, KIS 키 복호화·엔진 실행 로직(핵심 IP + 최고 민감 데이터)은 Supabase Edge Function이 아니라 반드시 우리가 직접 운영하는 NestJS 엔진 워커에서 수행한다.** Supabase는 "인증 + RLS 강제" 역할로 한정하고, 자금과 직결된 실행 계층은 벤더에 위임하지 않는다.

### 2.3 소셜 로그인 요건

- **Sign in with Apple(필수)**: Apple Guideline 4.8 — 앱이 제3자/소셜 로그인(Google 등)만으로 주 계정을 만들 수 있게 한다면 Sign in with Apple을 **동등한 옵션으로 반드시 제공**해야 한다. 세타리오가 Google 로그인을 넣는 순간 Apple 로그인은 선택이 아니라 필수가 된다.
- **이메일/비밀번호 로그인**: Apple 로그인만 제공하고 자체 이메일 가입도 함께 제공하는 구성이면 4.8 예외에 해당하지 않으므로, "자체 이메일 로그인 + Apple 로그인"만 있어도 되고 "이메일 + Apple + Google" 3종 조합도 가능하다. 다만 실무적으로는 이메일/비밀번호 가입 자체는 필수 요건은 아니나, 국내 사용자 편의상 이메일 가입은 유지 권장.
- Android/웹은 Apple 로그인 의무가 없으나, 크로스플랫폼 계정 통합을 위해 동일 소셜 로그인 세트를 유지하는 편이 낫다.

---

## 3. DB 스키마 초안 (Postgres)

컬럼 수준 초안. `uuid` PK, `timestamptz` 사용, RLS는 Supabase Auth의 `auth.uid()`와 매핑 가정.

```sql
-- ────────────────────────────────────────────────
-- users: Supabase auth.users를 확장하는 프로필 테이블
-- ────────────────────────────────────────────────
create table users (
  id                uuid primary key references auth.users(id) on delete cascade,
  email             text not null,
  display_name      text,
  onboarding_done   boolean not null default false,
  disclaimer_agreed_at timestamptz,        -- 면책 고지 동의 시각 (필수, null이면 실전 모드 진입 불가)
  risk_ack_level    text not null default 'sim_only'
                      check (risk_ack_level in ('sim_only','vts_enabled','real_enabled')),
  locale            text not null default 'ko-KR',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz             -- soft delete (탈퇴 처리)
);

-- ────────────────────────────────────────────────
-- kis_credentials: 봉투암호화된 KIS API 키 보관
-- ────────────────────────────────────────────────
create table kis_credentials (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users(id) on delete cascade,
  label             text not null default 'default',   -- 계좌 여러개 대비
  environment       text not null check (environment in ('vts','real')), -- 모의/실전
  account_no_masked text not null,                      -- 표시용 마스킹 계좌번호 (예: 123-**-****56)

  -- 봉투 암호화 컬럼 (5장 참조) — 평문 App Key/Secret은 절대 컬럼으로 존재하지 않음
  encrypted_dek     bytea not null,   -- KMS CMK로 감싼 Data Encryption Key(DEK) 암호문
  kms_key_id        text not null,    -- 어떤 CMK로 감쌌는지 (키 로테이션 추적용)
  ciphertext_app_key    bytea not null,  -- DEK(AES-256-GCM)로 암호화된 App Key
  ciphertext_app_secret bytea not null,  -- DEK로 암호화된 App Secret
  cipher_iv_app_key     bytea not null,
  cipher_iv_app_secret  bytea not null,
  cipher_tag_app_key    bytea not null,  -- GCM 인증 태그
  cipher_tag_app_secret bytea not null,

  status            text not null default 'active'
                      check (status in ('active','revoked','expired','error')),
  last_validated_at timestamptz,        -- 마지막으로 KIS 토큰 발급 성공한 시각
  last_error        text,
  created_at        timestamptz not null default now(),
  revoked_at        timestamptz,        -- 사용자가 키 삭제(회수)한 시각 → 즉시 워커 접근 차단
  unique (user_id, environment, label)
);

-- ────────────────────────────────────────────────
-- strategies: 사용자가 정의한 자동매매 전략(조건)
-- ────────────────────────────────────────────────
create table strategies (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users(id) on delete cascade,
  credential_id     uuid not null references kis_credentials(id),
  name              text not null,
  strategy_type     text not null
                      check (strategy_type in ('golden_cross','rsi','target_band','trailing_stop')),
  params            jsonb not null,     -- 전략별 파라미터 (예: {"shortMa":12,"longMa":26})
  symbol_universe   jsonb not null,     -- 대상 종목 코드 목록 (사용자가 직접 지정, 추천 없음)
  max_position_krw  numeric(14,0) not null,  -- 종목당 최대 투입 금액 (리스크 상한, 필수)
  is_active         boolean not null default false,  -- 사용자가 명시적으로 켜야 실행됨
  schedule_cron     text,               -- 실행 주기 (예: 장중 1분마다) — null이면 실시간 이벤트 기반
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  paused_reason     text                -- 워커가 자동 정지시킨 사유 (에러 누적, 키 만료 등)
);

-- ────────────────────────────────────────────────
-- trades: 체결/주문 내역
-- ────────────────────────────────────────────────
create table trades (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users(id) on delete cascade,
  strategy_id       uuid references strategies(id) on delete set null,
  credential_id     uuid not null references kis_credentials(id),
  symbol            text not null,
  side              text not null check (side in ('buy','sell')),
  order_type        text not null default 'market' check (order_type in ('market','limit')),
  qty               numeric(14,0) not null,
  price             numeric(14,2),
  kis_order_no      text,               -- KIS 응답 주문번호
  status            text not null default 'pending'
                      check (status in ('pending','submitted','filled','partial','rejected','cancelled','error')),
  reject_reason     text,
  submitted_at      timestamptz,
  filled_at         timestamptz,
  pnl_krw           numeric(14,2),      -- 실현 손익 (매도 체결 시 계산)
  created_at        timestamptz not null default now()
);

-- ────────────────────────────────────────────────
-- engine_runs: 워커 실행 로그 (전략 1회 평가 사이클 단위)
-- ────────────────────────────────────────────────
create table engine_runs (
  id                uuid primary key default gen_random_uuid(),
  strategy_id       uuid not null references strategies(id) on delete cascade,
  worker_id         text not null,      -- 실행한 워커 인스턴스 식별자 (장애 추적용)
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  result            text check (result in ('no_signal','order_placed','error','skipped_rate_limit')),
  error_message     text,
  kis_calls_count   integer default 0,  -- rate limit 모니터링용
  duration_ms       integer
);

-- ────────────────────────────────────────────────
-- subscriptions: 구독/과금 상태
-- ────────────────────────────────────────────────
create table subscriptions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references users(id) on delete cascade,
  plan              text not null check (plan in ('free','pro_monthly','pro_yearly')),
  provider          text not null check (provider in ('apple_iap','google_play','stripe_web')),
  provider_txn_id   text,               -- IAP 원본 트랜잭션 ID / Stripe subscription ID
  status            text not null check (status in ('active','trialing','past_due','cancelled','expired')),
  current_period_end timestamptz,
  auto_renew        boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, provider, provider_txn_id)
);

-- ────────────────────────────────────────────────
-- audit_logs: 키 접근/실행 감사 로그 (4장 참조, 별도 테이블로 분리 — 불변/추가전용)
-- ────────────────────────────────────────────────
create table audit_logs (
  id                bigserial primary key,
  user_id           uuid not null,
  credential_id     uuid,
  actor             text not null,      -- 'engine_worker:<id>' | 'api_server' | 'user'
  action            text not null,      -- 'decrypt_key' | 'revoke_key' | 'order_submit' | 'login' ...
  metadata          jsonb,
  ip_address        inet,
  created_at        timestamptz not null default now()
);
```

**RLS 정책 방향(요지)**: `users`, `kis_credentials`, `strategies`, `trades`, `subscriptions`는 전부 `user_id = auth.uid()` 행만 SELECT/UPDATE 가능하도록 RLS를 건다. `kis_credentials`의 암호화 컬럼은 애초에 API 서버/사용자 어느 쪽도 복호화 권한이 없으므로 RLS는 "존재 여부·메타데이터 조회"만 허용하면 된다. 엔진 워커는 RLS를 우회하는 **서비스 롤(service_role) 커넥션**을 쓰되, 이 커넥션 자체를 VPC 내부 + IP 화이트리스트로 제한한다.

---

## 4. 키 커스터디 설계 (가장 중요)

이 장이 전체 설계의 핵심이다. 목표는 "KIS App Key/Secret이 평문으로 존재하는 시간과 장소를 최소화"하는 것.

### 4.1 봉투 암호화(Envelope Encryption) 구조

```
[사용자가 앱에서 App Key/Secret 입력]
        │ HTTPS(TLS1.3), 이 요청 자체는 저장되지 않고 즉시 처리
        ▼
[API 서버 CredentialsModule]
  1. KMS.GenerateDataKey(CMK) 호출
     → 평문 DEK(256bit) + 암호화된 DEK(encrypted_dek) 반환받음
  2. 평문 DEK로 AES-256-GCM 로컬 암호화:
       ciphertext_app_key    = AES_GCM_Encrypt(DEK, app_key, iv1)
       ciphertext_app_secret = AES_GCM_Encrypt(DEK, app_secret, iv2)
  3. 평문 DEK를 즉시 메모리에서 폐기 (변수 재할당 + GC 유도, Node라 완전한 zeroize는
     불가하나 참조를 최대한 빨리 끊고 buffer.fill(0) 적용)
  4. DB에는 encrypted_dek, ciphertext_*, iv, tag만 저장 — 평문은 DB에 존재하지 않음
        │
        ▼
[DB: kis_credentials 테이블] — 이 시점부터 API 서버 프로세스도 평문을 모른다
```

**복호화는 오직 엔진 워커의 실행 시점에만, 실행 중 메모리에서만 일어난다:**

```
[엔진 워커: 전략 실행 사이클 시작]
  1. DB에서 kis_credentials 행(암호문 전체) 조회
  2. KMS.Decrypt(encrypted_dek) 호출 → 평문 DEK 획득 (KMS가 이 호출 자체를 CloudTrail에 기록)
  3. 평문 DEK로 ciphertext_app_key/secret을 AES_GCM_Decrypt → 평문 App Key/Secret
  4. 이 평문은 프로세스 메모리 내 지역 변수로만 존재, KIS API 호출 헤더에 즉시 사용
  5. 전략 평가 사이클 종료 시:
     - 평문 변수를 buffer.fill(0) 후 참조 해제
     - 절대 파일/stdout/로그/에러 스택트레이스에 노출 금지 (아래 4.4 참조)
  6. 다음 사이클(예: 1분 후)에는 2번부터 다시 반복 — 워커 프로세스가 재시작되거나
     길게 살아있어도 평문을 캐시하지 않는다(캐시 시 유출 반경이 커짐)
```

**설계 근거**: DEK를 매 사이클 KMS에서 새로 복호화하면 KMS 호출 비용이 늘지만(9장 비용 추산에 반영), 그 대가로 "워커 메모리 덤프 1회 = 그 순간 처리 중이던 사용자 키 1개만 노출"로 피해 반경을 최소화한다. 사용자가 몰리는 장 시작 직후(9시) 트래픽이 몰릴 경우, 사이클 간격(예: 30~60초)만큼은 워커 프로세스 내 **암호화된 인메모리 캐시**(예: 30초 TTL, 프로세스 재시작 시 소멸, 별도 디스크 스왑 방지를 위해 `mlock` 고려)를 허용하는 절충안도 검토 가능 — 단, 이 경우도 DEK는 캐시하지 않고 KMS Decrypt는 캐시하지 않는다(평문 App Key/Secret만 짧게 캐시).

### 4.2 KMS 선택: AWS KMS vs GCP KMS

| 항목 | AWS KMS | GCP KMS |
|---|---|---|
| 가격(2026) | CMK $1/월 + API 요청 $0.03/1만건(대칭키, 2만건/월 무료) | 유사한 구조, 리전별 상이 |
| DB 인프라 궁합 | RDS Postgres를 쓸 경우 IAM 역할 기반 접근 통제가 자연스러움 | Supabase(자체가 GCP 기반 리전 선택 가능)와 궁합 |
| 감사 로그 | CloudTrail 자동 통합 — `Decrypt` 호출마다 호출자 IAM Role, 시각, 대상 키 ID 기록 | Cloud Audit Logs로 동등 기능 |
| 국내 리전 | ap-northeast-2(서울) CMK 생성 가능 | asia-northeast3(서울) 가능 |
| 추천 | **엔진 워커를 AWS(ECS/EKS)에 둘 경우 채택** | Supabase를 메인 DB로 쓰고 워커도 GCP에 둘 경우 채택 |

**추천**: DB를 Supabase(내부는 AWS 기반, 리전 선택형)로 결정했으므로, **AWS KMS**를 기본으로 채택한다. 엔진 워커도 AWS(ECS Fargate 또는 EKS)에 배치해 KMS와 동일 VPC 내에서 통신, 네트워크 홉을 최소화한다. CMK는 사용자당이 아니라 **서비스 전체 1개(또는 환경별 2개: prod/staging)**로 두고, 사용자별 격리는 DEK(Data Key) 단위로 수행한다 — CMK는 KMS 콘솔에서 직접 관리(로테이션, 접근 정책)하는 최상위 루트이므로 사용자 수만큼 늘리지 않는다.

### 4.3 접근 통제 (IAM 설계)

| 주체 | KMS `Encrypt`/`GenerateDataKey` | KMS `Decrypt` | DB `kis_credentials` 조회 |
|---|---|---|---|
| API 서버(웹 요청 처리) | 허용(키 등록 시) | **거부** | 암호문 컬럼 쓰기만, 평문 컬럼 없음 |
| 엔진 워커(전용 IAM Role) | 거부 | **허용**(실행 중에만 호출) | 서비스 롤로 조회 허용 |
| 개발자/운영자(사람 계정) | 거부 | **거부** — 운영자는 어떤 경로로도 평문 키를 볼 수 없음 | 콘솔 접근 시 암호문만 보임 |
| CI/CD 파이프라인 | 거부 | 거부 | 거부 |

핵심 원칙: **사람 계정(개발자 포함)은 어떤 IAM 정책으로도 `kms:Decrypt`를 가질 수 없다.** 이는 "우리도 사용자 키를 볼 수 없다"는 마케팅 문구가 아니라 IAM 정책 파일에 명시된 기술적 사실이어야 한다 — 개인정보처리방침(`docs/PRIVACY_POLICY.md`) 갱신 시 이 사실을 그대로 기술한다.

### 4.4 로그/감사 설계

- **금지 사항(코드 리뷰 체크리스트화)**: 평문 App Key/Secret이 `console.log`, Sentry/에러 트래커의 스택트레이스, HTTP 액세스 로그, KIS 응답 로그(요청 헤더 포함 로깅 금지)에 절대 나타나지 않도록 하는 lint 규칙 + 로깅 미들웨어에서 필드 마스킹(`app_secret: '***'`) 강제.
- **`audit_logs` 테이블(3장)**: 애플리케이션 레벨 감사 — 어떤 워커가 언제 어떤 `credential_id`에 대해 `decrypt_key`를 수행했는지 기록. KMS의 CloudTrail(인프라 레벨 감사)과 이중화하여, "DB 감사로그가 조작되어도 KMS 쪽 로그는 별도로 남는다"는 방어선을 만든다.
- **이상 탐지**: 동일 `credential_id`에 대해 짧은 시간 내 비정상적으로 많은 `decrypt_key` 호출이 발생하면(예: 워커 버그로 무한 루프) 알람 → 자동으로 해당 전략 `paused_reason` 설정.

### 4.5 사용자의 키 삭제권 (Right to Revoke)

- 사용자가 앱에서 "API 키 삭제"를 누르면: ① `kis_credentials.status = 'revoked'`, `revoked_at = now()` 즉시 반영 ② 워커는 매 실행 사이클 시작 시 `status` 확인 후 `active`가 아니면 스킵·해당 `strategies.is_active = false`로 강제 전환 ③ 일정 유예 기간(예: 24~72시간, 재활성화 문의 대응용) 후 배치 잡이 `ciphertext_*`, `encrypted_dek` 컬럼을 실제로 NULL/삭제 ④ 이 삭제는 복구 불가능해야 하며(DEK 자체가 KMS에서 별도로 삭제되지는 않지만 암호문이 없으면 복호화 대상이 없음), 필요 시 KMS 측 CMK 자체 로테이션으로 과거 DEK를 무력화하는 것은 전체 사용자에게 영향을 주므로 신중히 별도 운영.
- 이는 개인정보보호법상 "삭제권" 대응이자, 자본시장법 유권해석의 "사용자가 통제권을 유지한다"는 전제를 기술적으로 뒷받침하는 장치다.

---

## 5. 멀티테넌트 엔진 설계

### 5.1 큐 아키텍처: BullMQ(Redis 기반) 채택

| 방식 | 장점 | 단점 |
|---|---|---|
| 단순 스케줄러(cron on 단일 프로세스) | 구현 단순, M1 단일 사용자 단계에 적합 | 사용자 수 증가 시 단일 장애점, 수평 확장 불가, 실패 재시도/우선순위 제어 없음 |
| **BullMQ(Redis 큐)** | 워커 수평 확장 용이, 잡별 재시도/백오프 내장, 사용자별/전략별 잡 분리, 지연잡(장 시작 대기)·반복잡(cron-like repeat) 지원, 실패 격리(한 사용자 잡 실패가 다른 잡에 영향 없음) | Redis 운영 부담 추가, 러닝커브 |

**추천**: M1(현재 단일 사용자 로컬 실행)에서는 단순 스케줄러로 충분하지만, M3(멀티테넌트 전환) 시점부터는 **BullMQ로 전환**한다. 사용자·전략 단위로 반복 잡(repeatable job)을 등록하고, 워커 프로세스 여러 대가 Redis 큐에서 잡을 나눠 가져가는 구조로 수평 확장한다.

```
strategies 테이블에 is_active=true 로 전환
  → API 서버가 BullMQ에 repeatable job 등록
     (jobId = strategy.id, repeat: { every: N초, 장중에만 })
  → Redis에 큐잉
  → 여러 엔진 워커 인스턴스가 폴링/구독하여 잡을 가져감
  → 워커: 4장의 복호화 절차 실행 → 전략 평가 → (신호 발생 시) KIS 주문
  → 결과를 trades/engine_runs에 기록, API 서버로 콜백(웹소켓/이벤트) → 푸시 알림 트리거
```

### 5.2 KIS Rate Limit — 계정(키)별 독립 제어

`docs/research` 조사에 따르면 KIS는 **실전투자 초당 20건, 모의투자 초당 5건**의 호출 제한을 두며, 이는 **App Key(계정)별로 독립적**이다. 즉 사용자 A의 폭주가 사용자 B의 요청을 막지 않는다 — 이는 멀티테넌트 설계에 유리한 특성이다.

- 엔진 워커는 **사용자(정확히는 `credential_id`)별로 독립된 Rate Limiter 인스턴스**를 둔다(Redis 기반 토큰버킷, key = `credential_id`).
- 한 사용자가 여러 전략을 운용해도 동일 `credential_id`를 공유하므로, 그 사용자의 모든 전략 잡이 하나의 버킷을 나눠 쓰도록 설계 — 안 그러면 전략을 여러 개 켠 사용자가 스스로 자기 계정을 레이트리밋 초과(`EGW00201`)로 빠뜨릴 수 있다.
- 전역(서비스 전체) 레이트리밋은 사용자별이 독립이므로 원칙적으로 불필요하지만, KIS 서버 자체의 IP 단위 이상탐지를 피하기 위해 워커 풀 전체의 총 초당 호출량도 소프트 상한으로 모니터링한다.

### 5.3 장애 격리

- **잡 단위 격리**: BullMQ는 잡이 예외를 던져도 다른 잡(다른 사용자 전략)에 영향이 없다. 재시도 정책(예: 3회, 지수 백오프)을 잡별로 설정.
- **키 오류 격리**: 특정 `credential_id`의 KIS 토큰 발급이 반복 실패하면(만료/폐기 등) 해당 전략만 `paused_reason='credential_error'`로 자동 정지, 다른 사용자는 영향 없음.
- **워커 프로세스 격리**: 워커는 stateless로 설계, 특정 워커 인스턴스가 크래시해도 Redis에 남은 잡은 다른 워커가 이어받는다(BullMQ의 lock/stalled job 재할당 기능).
- **KIS 장애(증권사 API 자체 다운)**: 서킷 브레이커 패턴 — 연속 실패율이 임계치를 넘으면 해당 환경(vts/real) 전체 호출을 일시 중단하고 사용자에게 "증권사 서버 점검/장애로 자동매매가 일시 중지되었습니다" 알림 발송.
- **자금 보호 장치**: `strategies.max_position_krw` 상한을 워커가 주문 직전 재검증(전략 저장 시점 값이 아니라 실행 시점 DB 값을 재조회) — 사용자가 값을 낮췄는데 워커가 캐시된 옛 값으로 더 큰 주문을 내는 사고 방지.

---

## 6. 알림 (Expo Push)

- **채널**: Expo Push → 내부적으로 iOS는 APNs, Android는 FCM으로 라우팅. Expo Push 토큰을 `users` 테이블 확장 또는 별도 `push_tokens` 테이블(디바이스 다중 등록 대비)에 저장.
- **알림 유형**:
  | 유형 | 트리거 | 우선순위 |
  |---|---|---|
  | 체결 알림 | `trades.status`가 `filled`로 전환될 때 | 높음(즉시) |
  | 주문 오류 | `engine_runs.result='error'` 또는 KIS 거부 | 높음(즉시) |
  | 키 만료/오류 | 토큰 발급 반복 실패, 전략 자동 정지 | 높음(즉시) |
  | 일일 리포트 | 장 마감 후 배치(cron)로 당일 손익 요약 | 낮음(예약 발송, 예: 16:00) |
  | 구독 관련 | 결제 실패, 갱신 임박 | 중간 |
- 알림 발송은 API 서버의 별도 `NotificationsModule`이 담당하며, 엔진 워커는 이벤트만 발행(Redis pub/sub 또는 BullMQ 이벤트)하고 직접 Expo Push를 호출하지 않는다(관심사 분리, 재시도/속도제한을 한 곳에서 관리).

---

## 7. 과금 설계

### 7.1 Apple IAP 의무 여부

Apple Guideline 3.1.1: **"앱 내에서 잠금 해제되는 디지털 콘텐츠·서비스·기능"은 반드시 Apple IAP로 판매해야 한다.** 세타리오의 월 구독(전략 슬롯 확장, 실전 모드, 워커 실행 등 앱 내 디지털 기능 잠금 해제)은 이 정의에 정확히 해당하므로 **iOS 앱 내 결제는 IAP 필수**다. 외부 결제 링크(엔타이틀먼트 없이)는 원칙적으로 허용되지 않으며, 최근(2025) 미국 법원 명령으로 미국 스토어프론트 한정 외부 링크 허용이 생겼으나 이는 미국 한정 예외이고 한국 앱스토어에는 기본 적용되지 않는다 — 안전하게 **한국 출시 기준으로는 IAP를 기본 결제 수단으로 설계**한다.

- **Android(Google Play)**: 유사하게 Play Billing 정책이 디지털 구독에 적용되나, Google은 대체 결제 시스템(사용자 선택형) 파일럿을 일부 지역에서 허용 — 우선순위는 낮게 두고 IAP와 동등하게 Play Billing으로 시작.
- **웹 결제(Stripe 등)**: 앱 밖(랜딩 페이지/웹 대시보드)에서 가입한 사용자에게는 Stripe 웹 결제를 열어둘 수 있다. 단, **iOS 앱 안에서 "웹에서 결제하세요" 링크나 유도 문구를 노출하면 안 된다**(anti-steering 조항, 국가별 예외 있으나 한국은 기본 정책 적용). 웹 전용 가입 채널을 별도로 운영하는 것은 가능하다.

### 7.2 스토어 수수료

- Apple/Google 표준 수수료 30%, **Small Business Program(연 매출 100만 달러 미만)** 가입 시 15%로 인하 — 세타리오 초기 단계는 이 프로그램 신청 대상이 된다. 구독 1년 이상 유지 고객은 15%로 자동 인하되는 기존 정책도 유지.
- 웹 결제(Stripe)는 카드사/PG 수수료(약 2.9%+α)만 부담 — 마진 관점에서 웹 채널 확보 유인이 있으나, 위 anti-steering 제약으로 유도 자체는 제한적이다.

### 7.3 요금제 설계 제안

| 플랜 | 가격(예시) | 포함 |
|---|---|---|
| Free | 0원 | 시뮬레이션 모드 무제한, 전략 1개, VTS(모의투자) 연동 |
| Pro | 월 9,900~14,900원 | 실전 모드(REAL) 연동, 전략 다중 실행, 일일 리포트, 우선 알림 |

가격은 최종 확정 전 시장 조사 별도 필요 — 본 설계서는 과금 흐름/인프라 설계에 한정.

---

## 8. 보안/컴플라이언스 로드맵

| 항목 | 내용 | 시점 |
|---|---|---|
| 개인정보처리방침 갱신 | 회원가입(이메일/소셜 계정정보), 서버 저장 데이터(암호화된 키, 거래내역) 추가로 반영 — 현재 `docs/PRIVACY_POLICY.md`는 "서버 전송 없음" 전제라 전면 재작성 필요 | M2 착수 시 즉시 |
| 이용약관 신설 | BYOK 모델 면책 조항, 서비스 중단 시 처리, 자동매매 결과 책임 소재 명시 | M2 |
| ISMS-P 인증 | 정보통신망법상 일정 매출/이용자 규모(전년도 매출 100억 이상 또는 일평균 이용자 100만 이상 등 요건) 도달 전에는 법정 의무 대상이 아닐 가능성이 높으나, 금융 인접 서비스 신뢰도 확보 및 향후 대형 증권사/핀테크 제휴 대비 **임의 인증으로 조기 준비 권장**. 실제 의무 대상 여부는 요건 확정 시 법무 검토 필요 | M4 이후, 사용자 규모 확인 후 판단 |
| 개인정보 영향평가(PIA) | 민감정보(금융 API 키) 대량 처리 전 내부 점검 | M3 착수 전 |
| 침해사고 대응 체계 | (1) KMS/DB 접근 이상탐지 알람 (2) 사고 발생 시 전체 키 재발급 유도 프로세스(사용자에게 "키를 재발급받아 재입력하세요" 강제 안내) (3) 개인정보보호위원회 72시간 신고 의무 대응 절차 문서화 | M3~M4 |
| 클라우드 보안 기본 | VPC 격리, 워커/DB 네트워크 분리, WAF, DDoS 방어(Cloudflare 등), 정기 취약점 스캔 | M3 |
| 전자금융거래법 검토 | 세타리오가 "전자적 장치를 통한 자금이체 매개"에 해당하지 않음(자금을 보관·이체하지 않음)을 재확인 — BYOK 모델 유지가 핵심 방어 | 지속 |

---

## 9. 인프라 비용 추산 (월, USD 기준 개략치)

가정: 워커는 AWS ECS Fargate, DB는 Supabase Pro, 큐는 ElastiCache(Redis) 소형 인스턴스, 사용자당 평균 전략 1.5개, 장중(하루 6시간) 1분 주기 실행 가정.

### 9.1 100명 시나리오

| 항목 | 사양 | 월 비용(개략) |
|---|---|---|
| Supabase Auth+DB | Pro 플랜 | $25 |
| API 서버 (NestJS) | ECS Fargate 소형 1~2 task | $30~50 |
| 엔진 워커 풀 | ECS Fargate 소형 2 task(상시) | $40~60 |
| Redis(BullMQ 큐) | ElastiCache cache.t4g.micro | $15~25 |
| AWS KMS | CMK 1개 $1 + Decrypt 호출(100명×1.5전략×360사이클/일×22일 ≈ 95만 건/월) → 약 95만/1만×$0.03 ≈ $2.9 | $4 |
| Expo Push | 무료(Expo 자체), FCM/APNs 무료 | $0 |
| 모니터링/로그(Datadog/CloudWatch 등) | 소형 | $20~30 |
| **합계** | | **약 $135~195/월** |

### 9.2 1,000명 시나리오

| 항목 | 사양 | 월 비용(개략) |
|---|---|---|
| Supabase | Pro 플랜(사용량 증가분 종량 과금 포함) | $25~100 |
| API 서버 | ECS Fargate 중형, 오토스케일 2~4 task | $100~200 |
| 엔진 워커 풀 | ECS Fargate 4~8 task(장중 스케일아웃) | $250~500 |
| Redis | cache.m6g.large급 | $80~120 |
| KMS | Decrypt 호출 약 950만 건/월 → 950만/1만×$0.03 ≈ $28.5 + CMK $1 | $30~40 |
| Expo Push | 무료 | $0 |
| 모니터링/로그 | 중형 | $80~150 |
| **합계** | | **약 $565~1,110/월** |

**참고**: 위 수치는 러프한 개략치이며, 실제 트래픽 패턴(장중 집중, 사용자당 전략 실행 빈도)에 따라 ±50% 변동 가능. KMS 비용은 4.1에서 언급한 "매 사이클 재복호화" 전략을 그대로 반영한 것으로, 만약 30초 TTL 인메모리 캐시를 도입하면 KMS 호출량이 대폭 줄어든다(비용보다 리스크 트레이드오프로 결정할 사안).

---

## 10. 마일스톤

| 단계 | 범위 | 산출물 | 기간 추정 |
|---|---|---|---|
| **M1. 서버 엔진, 단일 사용자** | 현재 온디바이스 시뮬레이터 로직을 서버(NestJS)로 이식, 개발자 본인 KIS 키로만 상시 실행 검증. DB 없이 `.env` 키 사용 가능(다중 사용자 이전 단계) | 서버 레포(`server/`) 초기 구조, 전략 엔진 이식, 로컬/스테이징에서 실전 운용 검증 | **3~4주** |
| **M2. 계정/DB** | Supabase Auth 연동, `users`/`strategies`/`trades` 스키마 구축, 앱에 회원가입/로그인 UI 추가, RLS 정책 적용 | 회원가입 가능한 앱 베타, DB 마이그레이션 스크립트 | **4~6주** |
| **M3. 키 커스터디 + 멀티테넌트 워커** | AWS KMS 봉투암호화 구현, `kis_credentials` 테이블 연동, BullMQ 워커 풀 전환, 사용자별 rate limiter, 감사로그, 장애 격리 | 다중 사용자 동시 자동매매 가능한 스테이징 환경, 침투 테스트 1회 | **6~8주** (전체 프로젝트에서 가장 리스크 높은 구간) |
| **M4. 결제 + 출시** | Apple/Google IAP 연동, 구독 상태 동기화, 개인정보처리방침/약관 갱신, 심사 노트 재작성(계정 기능 추가 반영), Organization 계정 전환 확인, 프로덕션 배포 | App Store/Play Store 제출, 정식 출시 | **4~6주** |

**전체 예상 기간**: 약 **17~24주(4.5~6개월)**, M3가 병목이자 최고 리스크 구간이므로 보안 검토(외부 감사 또는 침투 테스트)를 M3 종료 시점에 반드시 배치한다.

---

## 부록: 이번 설계에서 의도적으로 보수적으로 잡은 것들

- **KMS 호출을 아끼기 위한 캐싱을 기본값으로 넣지 않았다** — 비용보다 "평문 키가 메모리에 머무는 시간"을 줄이는 쪽을 기본 원칙으로 삼았다. 비용이 실제로 문제가 되면 그때 TTL 캐시를 신중히 도입한다.
- **CMK를 사용자별로 만들지 않았다** — 사용자 수천~수만 단위에서는 관리 오버헤드가 커지므로 DEK(사용자별) + CMK(서비스 전역 소수) 구조를 표준 관행대로 채택했다.
- **웹 결제 채널을 1급 시나리오로 넣지 않았다** — anti-steering 정책 리스크가 있어 iOS 앱 심사 통과를 최우선으로 두고 IAP를 기본 결제로 설계했다.
- **ISMS-P를 M4에 "의무"로 못박지 않았다** — 실제 법적 의무 대상 요건(매출/이용자 규모)은 사업 성장 속도에 달려있어, 정확한 시점 판단은 그때 법무 검토가 필요하다고 명시했다.
