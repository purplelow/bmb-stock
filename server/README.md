# setario-trader — 24시간 무인 한국주식 자동매매 데몬

맥미니에서 launchd로 상주하며 KIS OpenAPI(모의/실전)로 국내주식을 자동매매하는
Node 데몬입니다. 전략 판단 로직은 앱과 **동일한 순수 모듈**(`../src/core`)을
tsconfig `@/*` 별칭으로 그대로 재사용합니다(복제 없음).

> ⚠️ **먼저 반드시 `KIS_MODE=vts`(모의투자)로 충분히 검증하세요.**
> 실전(real)은 실계좌에 실제 주문을 냅니다. 소액부터 시작하세요.

---

## 요구 사항

- Node 20+ (개발/검증은 Node 24 기준). 내장 `fetch` 사용.
- KIS Developers 포털 앱키/앱시크릿 (실전·모의 **각각 별도 발급**, 혼용 불가)
- macOS(맥미니) — launchd 상주 및 알림센터 알림 사용

---

## 설치 & 셋업 (단계별)

모든 명령은 `server/` 디렉토리에서 실행합니다.

### 1) 의존성 설치

```bash
cd server
npm install
```

### 2) 환경변수 작성 — **vts부터!**

```bash
cp .env.example .env
```

`.env`를 열어 채웁니다(금액은 전부 정수 원):

| 변수 | 설명 |
|---|---|
| `KIS_MODE` | `vts`(모의) 또는 `real`(실전). **반드시 vts로 시작** |
| `KIS_APP_KEY` / `KIS_APP_SECRET` | 포털 발급 키 (모드별 별도) |
| `KIS_ACCOUNT_NO` | 계좌번호 앞 8자리 |
| `KIS_ACCOUNT_PRODUCT_CODE` | 계좌상품코드 뒤 2자리(보통 `01`) |
| `TICK_INTERVAL_SEC` | 자동매매 주기(초). 기본 60 |
| `DAILY_LOSS_LIMIT` | 일일 실현손실 한도(원). 초과 시 당일 정지 |
| `MAX_ORDER_AMOUNT` | 종목당 1회 최대 주문 금액(원) |
| `CONFIRM_REAL` | real 전환 시에만 필요(아래 참조). vts는 비워둠 |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | 텔레그램 알림(선택) |
| `NOTIFY_MACOS` | macOS 알림센터 알림 on/off |

### 3) 전략 작성

```bash
cp config/strategies.example.json config/strategies.json
```

`config/strategies.json`은 `StrategyConfig` 배열입니다. 예시 2건(골든크로스,
목표밴드)이 들어 있으니 참고해 편집하세요. 지원 전략 타입:

- `golden_cross` — `{ shortPeriod, longPeriod }`
- `rsi` — `{ period, buyBelow, sellAbove }`
- `target_band` — `{ buyBelowPrice, targetPrice, stopLossPrice }`
- `trailing_stop` — `{ trailPct, activateAbovePct }`

각 전략은 `budget`(취득원가 예산, 원), `orderQty`(1회 주문 수량),
`enabled`(활성 여부)를 가집니다.

(선택) 휴장일 수동 관리:

```bash
cp config/holidays.example.json config/holidays.json
```

`["2026-01-01", ...]` 형식으로 KRX 휴장일을 직접 관리합니다. 없어도 됩니다.

### 4) 설정 검증

```bash
npm run check
```

`.env`/전략을 검증만 하고 종료합니다. 문제가 있으면 **한국어**로 안내 후 종료(1).
성공하면 모드·계좌·전략 수 요약을 출력하고 종료(0)합니다.

### 5) 개발 실행(동작 확인)

```bash
npm run dev
```

`tsx watch`로 즉시 실행합니다. KST 평일 09:00~15:20에만 tick하며, 그 외 시간에는
다음 개장까지 대기한다는 로그를 남깁니다. 로그와 알림을 눈으로 확인하세요.

### 6) 빌드

```bash
npm run build     # tsc → dist/
npm run typecheck # 타입만 검사(에러 0 확인)
```

### 7) launchd 상주 등록

`launchd/com.bmblab.setario-trader.plist`의 `WorkingDirectory`와
`StandardOutPath`/`StandardErrorPath`를 **이 맥미니의 절대경로**로 수정한 뒤:

```bash
# plist를 LaunchAgents로 복사(또는 심볼릭 링크)
cp launchd/com.bmblab.setario-trader.plist ~/Library/LaunchAgents/

# 부트스트랩(로그인 세션)
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.bmblab.setario-trader.plist

# 즉시 시작
launchctl kickstart -k gui/$(id -u)/com.bmblab.setario-trader

# 상태 확인
launchctl print gui/$(id -u)/com.bmblab.setario-trader | grep state

# 중지/해제
launchctl bootout gui/$(id -u)/com.bmblab.setario-trader
```

`RunAtLoad`+`KeepAlive`로 로그인 시 자동 시작되고, 죽으면 재시작됩니다.
plist는 로그인 셸(`bash -lc`)로 감싸 nvm/PATH를 로드하고 `npm start`를 실행합니다.

---

## 킬스위치 (긴급 정지)

자동 주문을 즉시 멈추려면 KILL 파일을 만드세요:

```bash
touch data/KILL
```

다음 tick부터 모든 전략 집행이 중단되고 1회 알림이 갑니다. 재개하려면 삭제:

```bash
rm data/KILL
```

데몬을 완전히 종료하려면 launchd에서 bootout 하거나, 개발 실행 중이면 `Ctrl+C`
(진행 중 tick 완료 후 상태 저장하고 종료).

---

## 로그 & 상태 파일

| 경로 | 내용 |
|---|---|
| `logs/trader-YYYY-MM-DD.log` | 일자별 애플리케이션 로그(항상 기록) |
| `logs/launchd.out.log` / `logs/launchd.err.log` | launchd stdout/stderr |
| `data/state.json` | 전략별 실투입·trailing 고점·당일 실현손익·기준 날짜 |
| `data/trades.jsonl` | 체결 1건당 1줄(JSON Lines) |
| `data/token.vts.json` / `data/token.real.json` | KIS 토큰 캐시(권한 0600) |
| `data/KILL` | (존재 시) 킬스위치 |

`.env`, `data/`, `logs/`, `dist/`, `config/strategies.json`, `config/holidays.json`은
`.gitignore`로 제외됩니다.

---

## 안전장치

- **킬스위치**: `data/KILL` 존재 시 전량 스킵.
- **일일 손실 한도**: 당일 실현손실이 `DAILY_LOSS_LIMIT` 초과 시 당일 정지.
- **1회 최대 주문 금액**: `MAX_ORDER_AMOUNT`로 매수/매도 수량 상한(매도는 위험
  축소 주문이므로 최소 1주는 허용, 초과분은 다음 tick 분할).
- **전략 예산 추적**: `budget`(취득원가 예산)을 실투입 현금으로 차감 관리.
- **개장 게이팅**: KST 평일 09:00~15:20 + 휴장일 스킵.
- 매 전략 사이 안전장치를 재검사합니다(앞선 매도로 손익/킬스위치 변화 즉시 반영).

---

## 실전(real) 전환 절차

1. 모의(vts)로 충분히 검증합니다(며칠 이상 권장).
2. 실전용 앱키/앱시크릿을 **별도 발급**받아 `.env`에 교체합니다.
3. `.env`에서 `KIS_MODE=real`로 바꾸고, 오발사 방지 확인 문자열을 정확히 설정:

   ```
   KIS_MODE=real
   CONFIRM_REAL=I-UNDERSTAND-REAL-MONEY
   ```

   이 문자열이 정확히 일치하지 않으면 데몬은 **기동을 거부**합니다.
4. `npm run check`로 `모드: real (실전 — 실계좌 주문)` 표기를 확인합니다.
5. **소액·소수 종목**부터 시작하고, `MAX_ORDER_AMOUNT`/`DAILY_LOSS_LIMIT`를
   보수적으로 설정한 뒤 로그·알림으로 며칠간 관찰합니다.

> ⚠️ 자동매매는 손실 위험이 있습니다. 이 소프트웨어는 어떠한 수익도 보장하지
> 않습니다. 반드시 잃어도 되는 소액으로 시작하세요.

---

## 참고 — 아키텍처

- `src/config.ts` — dotenv 없이 `.env` 직접 파싱 + 전략/휴장일 검증. real 확인 문자열 강제.
- `src/kis.ts` — `KisClient`(토큰 파일 캐시·hashkey·직렬 쓰로틀·연속조회) + `KisBroker`(Broker 구현).
- `src/store.ts` — `state.json`/`trades.jsonl` 원자적 영속.
- `src/notify.ts` — 콘솔+파일 로그, Telegram, macOS 알림(각 채널 실패 독립 무시).
- `src/engine.ts` — 개장 게이팅·안전장치·전략 순회·주문·자정 롤오버 메인 루프.
- `src/index.ts` — 엔트리(`--check-config`, graceful shutdown, 기동 알림).
- `paths-hook.mjs` — 빌드 실행 시 `@/*` 별칭을 `dist/src`로 매핑(런타임 해석 훅).
