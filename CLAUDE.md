@AGENTS.md

# Setario (세타리오) — BMB-LAB 주식 자동매매 시뮬레이터

한국 개인 투자자용 iOS 앱 + 24시간 트레이딩 데몬. 기본은 시뮬레이션(가상 1억),
보조로 한국투자증권(KIS) OpenAPI 모의(VTS)/실전 연동. 응답·UI 문구는 한국어.

## 스택 / 구조
- Expo SDK 56 + expo-router + TypeScript strict, zustand, react-native-svg, expo-blur
- `src/core/types.ts` = 도메인·스토어 계약(단일 소스). `src/constants/theme.ts` = 디자인 토큰
- `src/core/broker/` sim(결정적 가격엔진) + kis(REST 클라이언트). `src/core/engine/` 지표·전략·autoTrader
- `src/app/(tabs)/` 5탭(홈/종목/전략/기록/설정) + 온보딩·법적고지. `src/components/ds/` 디자인 키트
- `server/` = 맥미니용 Node 트레이딩 데몬(setario-trader). 앱과 전략 엔진(`@/core/*`) 공유
- 문서: `docs/REAL_TRADING_SETUP.md`, `docs/SERVICE_ARCHITECTURE.md`, `docs/research/*`

## 핵심 규칙 (지키지 않으면 회귀 발생)
- 색: 매수·상승 = 빨강 `#FF4C4C`, 매도·하락 = 파랑 `#3282F5`(한국 관례). 브랜드 = 퍼플 `#7C3AED`
- 배경 오로라(그라데이션)는 **대시보드 화면(홈·전략)만** `<Screen aurora>`. 리스트 화면(종목·기록·설정)은 흰 배경 유지
- 탭바 높이 84/라벨 lineHeight 16 건드리지 말 것 — 줄이면 한글 라벨 받침이 잘림
- 웹은 애니메이션에 `useNativeDriver:false` 필요(react-native-web 미지원). 토스트/인트로가 이 규칙 사용
- 웹에서 KIS 호출은 CORS로 막힘 → `metro.config.js`의 `/kis-proxy/*` 경유(네이티브는 직접 호출)
- 시세 폴링은 `usePortfolioStore`의 중앙 스케줄러만 사용(화면별 산발 호출 금지 — 폭주 원인)
- KIS 주문 tr_id는 2025 개편판(매수 TTTC0012U/매도 TTTC0011U, 모의 VTTC…). 상세 `docs/research/kis-api-spec.md`
- 종목 아바타는 토스 CDN 로고(비공식) + 이니셜 폴백 — 정식 출시 시 로고 라이선스 필요

## 실행
```bash
npm install
npm run ios          # 시뮬레이터(Xcode 필요) — 앱 확인 정석
npx expo start --web # 웹 미리보기(디자인 빠른 확인용, 네이티브 모듈 일부 제약)
npx tsc --noEmit     # 타입체크(커밋 전 필수)
```
데몬:
```bash
cd server && npm install
npm run check        # .env/전략 설정 검증
npm run smoke vts    # 모의 KIS 인증·시세·잔고 읽기 테스트
npm run dev          # 데몬 기동(장중이면 전략 평가 시작)
```

## ▶ 다른 기기(맥미니)에서 이어서 작업하기
1. `git clone https://github.com/purplelow/bmb-stock.git && cd bmb-stock`
2. `npm install` (루트) + `cd server && npm install` (데몬)
3. **git에 없는 비밀 파일을 맥북에서 수동 복사** (gitignore로 제외됨 — 이게 핵심):
   - `server/.env` — KIS 앱키/시크릿(모의·실전), 텔레그램 토큰/chat_id
   - `server/config/strategies.json` — 전략 설정
   - (선택) `server/data/` — 데몬 상태·체결기록(없으면 새로 시작)
   전송: AirDrop 또는 `scp server/.env 맥미니:경로/server/.env`
4. 앱에서 KIS 실시세 보려면 설정 탭에서 모의 키 재입력(SecureStore는 기기별 저장이라 안 따라옴)
5. 데몬 상시 가동: `server/README.md`의 launchd 등록(plist 경로를 맥미니 경로로 수정)

## 현재 상태 / 다음
- 완료: 앱 5탭 + 온보딩, sim/KIS 브로커, 전략 4종, 데몬(장시간·안전장치·텔레그램 알림), 로고 아바타, 오로라/글래스 디자인
- 미완: 앱 거래'기록' 탭은 앱 로컬 기록만(데몬 체결은 텔레그램/로그로 확인). 데몬↔앱 데이터 연동은 서비스화(M2+) 과제
- 검증 순서 권장: VTS(모의)로 1~2주 → 소액 실전. 실전은 `.env` `CONFIRM_REAL=I-UNDERSTAND-REAL-MONEY` 필요
