# 한국투자증권 KIS Developers OpenAPI REST 스펙 정리

> 대상: stock_js v1 백엔드 (국내주식, REST 폴링 기반)
> 조사일: 2026-06-11
> 1차 출처(권위): 공식 GitHub `koreainvestment/open-trading-api` (`examples_llm/` 최신 샘플, 2025-06 갱신 기준)
> 교차검증: KIS Developers 포털(apiportal.koreainvestment.com), 위키독스(파이썬으로 배우는 오픈API 트레이딩), 서드파티 라이브러리/블로그

> ⚠️ 중요 변경사항: 2025년 개편으로 **주문/체결 tr_id가 변경**되었습니다.
> - 매수/매도 주문: 구(舊) `TTTC0802U`/`TTTC0801U` → 신(新) **`TTTC0012U`(매수)/`TTTC0011U`(매도)**
> - 체결조회: 구 `TTTC8001R` → 신 **`TTTC0081R`**(3개월 이내) / `CTSC9215R`(3개월 이전)
> 본 문서는 **신규 tr_id를 기준**으로 하되, 구 tr_id도 호환 참고용으로 병기합니다. 운영 전 포털 최신 문서로 재확인 권장.

---

## 1. 인증 (Authentication)

### 1.1 접근토큰 발급 — POST `/oauth2/tokenP`

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/oauth2/tokenP` |
| HTTP 메서드 | `POST` |
| Content-Type | `application/json` |
| 인증 헤더 | 불필요 (바디로 appkey/appsecret 전달) |

요청 바디(JSON):

| 필드 | 필수 | 설명 | 예시 |
|---|---|---|---|
| `grant_type` | Y | 고정값 | `client_credentials` |
| `appkey` | Y | 포털 발급 앱키 | (실전/모의 각각 별도) |
| `appsecret` | Y | 포털 발급 앱시크릿 | (실전/모의 각각 별도) |

응답 바디(JSON):

| 필드 | 설명 | 비고 |
|---|---|---|
| `access_token` | 접근토큰 (Bearer) | 이후 모든 요청 `authorization: Bearer {token}` |
| `access_token_token_expired` | 만료 일시 (`YYYY-MM-DD HH:MM:SS`) | |
| `token_type` | `Bearer` | |
| `expires_in` | 만료까지 남은 초 | 약 86400 (24시간) |

토큰 정책 (공식 README/legacy 코드 확인):
- **유효기간: 1일 (24시간, expires_in ≈ 86400초)**
- **재발급 제한: 1분당 1회** (`# 토큰 재발급 - 1분당 1회 발급됩니다.` — 공식 README)
- **6시간 이내 재발급 신청 시 기존 토큰값과 동일하게 반환** (legacy `kis_auth.py` 주석: "6시간 이내 발급시 기존 token값 유지"). 따라서 토큰은 로컬에 캐싱·재사용해야 하며, 매 호출마다 신규 발급 금지.
- 발급 시 알림톡 발송됨.
- 과도 호출 시 거래건수 초과 에러 `EGW00201` 발생.
- 실무 권장: 발급 후 파일/메모리에 저장, 만료 전(예: 50분~6시간 단위) 갱신.

> 출처: 공식 GitHub `examples_llm/auth/auth_token/auth_token.py`, `legacy/rest/kis_auth.py`, 공식 README.

### 1.2 hashkey 발급 — POST `/uapi/hashkey`

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/hashkey` |
| HTTP 메서드 | `POST` |
| 용도 | 주문/정정/취소 등 **POST(body) 요청 위변조 방지용 서명** (조회 API에는 불필요) |
| 요청 헤더 | `content-type: application/json`, `appkey`, `appsecret` |
| 요청 바디 | 실제 주문 요청 바디 JSON 그대로 전달 |
| 응답 필드 | `HASH` (이 값을 주문 요청 헤더의 `hashkey`에 세팅) |

공식 `kis_auth.py` 발췌:
```python
def set_order_hash_key(h, p):
    url = f"{getTREnv().my_url}/uapi/hashkey"   # hashkey 발급 API URL
    res = requests.post(url, data=json.dumps(p), headers=h)
    if res.status_code == 200:
        h["hashkey"] = res.json()["HASH"]
```
> 참고: 실무적으로 주문 API는 hashkey 없이도 동작하는 경우가 많으나, 공식 가이드는 주문 시 hashkey 포함을 권장.

### 1.3 (참고) 웹소켓 접속키 발급 — POST `/oauth2/Approval`

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/oauth2/Approval` |
| HTTP 메서드 | `POST` |
| 요청 바디 | `grant_type=client_credentials`, `appkey`, **`secretkey`** (주의: 키 이름이 `appsecret`이 아니라 `secretkey`) |
| 응답 필드 | `approval_key` (웹소켓 실시간 시세 구독 시 사용) |

> v1은 REST 폴링 사용 예정이므로 참고용. 상세는 §9 참조.

---

## 2. 도메인 (실전 vs 모의)

공식 `kis_devlp.yaml` 확인값:

| 구분 | REST Base URL (포트) | 웹소켓 URL (포트) |
|---|---|---|
| 실전투자 (prod) | `https://openapi.koreainvestment.com:9443` | `ws://ops.koreainvestment.com:21000` |
| 모의투자 (VTS, vps) | `https://openapivts.koreainvestment.com:29443` | `ws://ops.koreainvestment.com:31000` |

핵심 차이:
- REST 포트: 실전 **9443**, 모의 **29443** (vts → vps/VTS)
- 웹소켓 포트: 실전 **21000**, 모의 **31000**
- 앱키/앱시크릿: 실전·모의 **각각 별도 발급** (혼용 불가)
- 동일 엔드포인트 경로, **tr_id 접두어로 환경 구분**: 실전 `TTTC...`/`FH...`, 모의 `VTTC...` (조회성 `FH...`는 실전·모의 동일한 경우 많음)

> 출처: 공식 GitHub `kis_devlp.yaml`, `examples_llm/kis_auth.py`.

---

## 3. 국내주식 현재가 시세 조회 (FHKST01010100)

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/domestic-stock/v1/quotations/inquire-price` |
| HTTP 메서드 | `GET` |
| tr_id | **`FHKST01010100`** (실전·모의 동일) |
| 카테고리 | [국내주식] 기본시세 > 주식현재가 시세 (v1_국내주식-008) |

필수 헤더:

| 헤더 | 값 |
|---|---|
| `content-type` | `application/json; charset=utf-8` |
| `authorization` | `Bearer {access_token}` |
| `appkey` | 앱키 |
| `appsecret` | 앱시크릿 |
| `tr_id` | `FHKST01010100` |
| `custtype` | `P`(개인) / `B`(법인) — 선택 |

요청 쿼리 파라미터:

| 파라미터 | 필수 | 설명 | 예시 |
|---|---|---|---|
| `FID_COND_MRKT_DIV_CODE` | Y | 시장 분류 코드 | `J`:KRX, `NX`:NXT, `UN`:통합 |
| `FID_INPUT_ISCD` | Y | 종목코드(6자리). ETN은 앞에 `Q` | `005930` (삼성전자) |

주요 응답 필드 (`output` 객체, 단일):

| 필드 | 한글명 | 이동평균/지표 활용 |
|---|---|---|
| `stck_prpr` | 주식 현재가 | ★ 핵심 |
| `prdy_vrss` | 전일 대비 | |
| `prdy_vrss_sign` | 전일 대비 부호 (1상한,2상승,3보합,4하한,5하락) | |
| `prdy_ctrt` | 전일 대비율(등락률 %) | ★ |
| `stck_oprc` | 주식 시가 | OHLC |
| `stck_hgpr` | 주식 최고가(고가) | OHLC |
| `stck_lwpr` | 주식 최저가(저가) | OHLC |
| `stck_sdpr` | 주식 기준가(전일종가) | |
| `acml_vol` | 누적 거래량 | V |
| `acml_tr_pbmn` | 누적 거래 대금 | |
| `prdy_vrss_vol_rate` | 전일 대비 거래량 비율 | |
| `stck_mxpr` / `stck_llam` | 상한가 / 하한가 | |
| `w52_hgpr` / `w52_lwpr` | 52주 최고/최저가 | |
| `per` / `pbr` / `eps` / `bps` | PER/PBR/EPS/BPS | 펀더멘털 |
| `hts_avls` | HTS 시가총액 | |
| `lstn_stcn` | 상장 주수 | |
| `vol_tnrt` | 거래량 회전율 | |
| `mrkt_warn_cls_code` | 시장경고코드 | 리스크 필터 |
| `ssts_yn` | 공매도가능여부 | |

> 출처: 공식 GitHub `examples_llm/domestic_stock/inquire_price/{inquire_price.py, chk_inquire_price.py}` (전체 컬럼 매핑 포함).

---

## 4. 국내주식 기간별(일/주/월/년) 시세 (FHKST03010100)

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice` |
| HTTP 메서드 | `GET` |
| tr_id | **`FHKST03010100`** (실전·모의 동일) |
| 카테고리 | [국내주식] 기본시세 > 국내주식기간별시세(일/주/월/년) (v1_국내주식-016) |
| 1회 최대 건수 | **100건** (시작일~종료일 범위 내) |

요청 쿼리 파라미터:

| 파라미터 | 필수 | 설명 | 예시 |
|---|---|---|---|
| `FID_COND_MRKT_DIV_CODE` | Y | 시장 분류 | `J`:KRX, `NX`:NXT, `UN`:통합 |
| `FID_INPUT_ISCD` | Y | 종목코드 6자리 | `005930` |
| `FID_INPUT_DATE_1` | Y | 조회 시작일자 | `20220101` |
| `FID_INPUT_DATE_2` | Y | 조회 종료일자(최대 100개) | `20220809` |
| `FID_PERIOD_DIV_CODE` | Y | 기간분류 | `D`:일봉, `W`:주봉, `M`:월봉, `Y`:년봉 |
| `FID_ORG_ADJ_PRC` | Y | 수정주가 여부 | `0`:수정주가, `1`:원주가 |

응답 구조: `output1`(종목 요약, object) + `output2`(기간별 OHLCV 배열, array).

`output2` — 이동평균·RSI 계산용 핵심 OHLCV 필드:

| 필드 | 한글명 | 지표 활용 |
|---|---|---|
| `stck_bsop_date` | 주식 영업 일자 | X축(날짜) |
| `stck_oprc` | 주식 시가 | **O** |
| `stck_hgpr` | 주식 최고가 | **H** |
| `stck_lwpr` | 주식 최저가 | **L** |
| `stck_clpr` | 주식 종가 | **C** ★ (MA/RSI 입력값) |
| `acml_vol` | 누적 거래량 | **V** |
| `acml_tr_pbmn` | 누적 거래 대금 | |
| `prdy_vrss` | 전일 대비 | |
| `prdy_vrss_sign` | 전일 대비 부호 | |
| `flng_cls_code` | 락 구분 코드(권리락 등) | |
| `prtt_rate` | 분할 비율 | |
| `mod_yn` | 변경 여부 | |
| `revl_issu_reas` | 재평가사유코드 | |

`output1` 주요 필드: `hts_kor_isnm`(종목명), `stck_prpr`(현재가), `prdy_vol`(전일거래량), `stck_prdy_clpr`(전일종가), `per`/`pbr`/`eps`, `hts_avls`(시총), `lstn_stcn`(상장주수) 등.

> RSI/이동평균 계산 시: `output2`의 `stck_clpr`(종가)를 시계열로 정렬(보통 최신→과거 순 반환이므로 역정렬 필요)하여 사용. 100건 초과 구간은 `FID_INPUT_DATE_1/2`를 슬라이딩하여 반복 호출.
> 출처: 공식 GitHub `examples_llm/domestic_stock/inquire_daily_itemchartprice/{inquire_daily_itemchartprice.py, chk_...py}`.

---

## 5. 주식 현금 주문 (order-cash)

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/domestic-stock/v1/trading/order-cash` |
| HTTP 메서드 | `POST` |
| 카테고리 | [국내주식] 주문/계좌 > 주식주문(현금) (v1_국내주식-001) |
| 헤더 | `authorization: Bearer ...`, `appkey`, `appsecret`, `tr_id`, `content-type: application/json`, (권장)`hashkey` |

### 5.1 tr_id 매핑 (★ 2025 개편 반영)

| 구분 | 실전 (신규) | 실전 (구) | 모의 (신규) | 모의 (구) |
|---|---|---|---|---|
| 매수 | **`TTTC0012U`** | `TTTC0802U` | **`VTTC0012U`** | `VTTC0802U` |
| 매도 | **`TTTC0011U`** | `TTTC0801U` | **`VTTC0011U`** | `VTTC0801U` |

> 공식 최신 샘플(`order_cash.py`, 2025-06)은 신규 tr_id(`TTTC0012U`/`TTTC0011U`, `VTTC0012U`/`VTTC0011U`)를 사용. 과제 명세 및 다수 블로그/위키독스는 구 tr_id(`TTTC0802U`/`TTTC0801U`) 표기. **둘 다 서버에서 매핑될 수 있으나, 신규 사용 권장** — 운영 전 포털 최신 문서로 최종 확인.

### 5.2 요청 바디 필드 (★ POST이므로 key 대문자 필수)

| 필드 | 필수 | 설명 | 예시 |
|---|---|---|---|
| `CANO` | Y | 종합계좌번호 (계좌 8-2 체계의 앞 8자리) | `12345678` |
| `ACNT_PRDT_CD` | Y | 계좌상품코드 (뒤 2자리) | `01` |
| `PDNO` | Y | 상품번호(종목코드 6자리, ETN 7자리) | `005930` |
| `ORD_DVSN` | Y | 주문구분 코드 | `00`:지정가, `01`:시장가 등 |
| `ORD_QTY` | Y | 주문수량 (**문자열**) | `"10"` |
| `ORD_UNPR` | Y | 주문단가 (**문자열**, 시장가는 `"0"`) | `"70000"` |
| `EXCG_ID_DVSN_CD` | Y(신규) | 거래소ID구분코드 | `KRX` (NXT/통합 등) |
| `SLL_TYPE` | N | 매도유형(매도시) | `01`:일반,`02`:임의,`05`:대차 |
| `CNDT_PRIC` | N | 조건가격(스탑지정가) | |

> ⚠️ `EXCG_ID_DVSN_CD`는 2025 개편으로 추가된 필수 필드. 구 스펙에는 없었음.

### 5.3 주문구분 코드 (`ORD_DVSN`) 주요값

| 코드 | 의미 |
|---|---|
| `00` | 지정가 |
| `01` | 시장가 |
| `02` | 조건부지정가 |
| `03` | 최유리지정가 |
| `04` | 최우선지정가 |
| `05` | 장전 시간외 |
| `06` | 장후 시간외 |
| `07` | 시간외 단일가 |
| `11`~ | IOC/FOK 계열 등 (미확인 — 포털 표 참조) |

> v1은 `00`(지정가), `01`(시장가)만 사용 권장.

응답 주요 필드 (`output`):

| 필드 | 설명 |
|---|---|
| `KRX_FWDG_ORD_ORGNO` | 한국거래소 전송 주문조직번호 |
| `ODNO` | 주문번호 (체결조회/취소 시 사용) |
| `ORD_TMD` | 주문시각 |

응답 공통: `rt_cd`(`0`:성공), `msg_cd`, `msg1`.

> 출처: 공식 GitHub `examples_llm/domestic_stock/order_cash/order_cash.py`.

---

## 6. 주식 잔고 조회 (inquire-balance)

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/domestic-stock/v1/trading/inquire-balance` |
| HTTP 메서드 | `GET` |
| tr_id | 실전 **`TTTC8434R`** / 모의 **`VTTC8434R`** |
| 카테고리 | [국내주식] 주문/계좌 > 주식잔고조회 (v1_국내주식-006) |
| 1회 최대 | 실전 50건 / 모의 20건 (이후 연속조회) |

요청 쿼리 파라미터:

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `CANO` | Y | 종합계좌번호(앞 8자리) |
| `ACNT_PRDT_CD` | Y | 계좌상품코드(뒤 2자리) |
| `AFHR_FLPR_YN` | Y | 시간외단일가·거래소여부 (`N`기본,`Y`시간외,`X`NXT) |
| `OFL_YN` | N | 오프라인여부 (공백) |
| `INQR_DVSN` | Y | 조회구분 (`01`대출일별,`02`종목별) |
| `UNPR_DVSN` | Y | 단가구분 (`01`) |
| `FUND_STTL_ICLD_YN` | Y | 펀드결제분포함여부 (`N`/`Y`) |
| `FNCG_AMT_AUTO_RDPT_YN` | Y | 융자금자동상환여부 (`N`) |
| `PRCS_DVSN` | Y | 처리구분 (`00`전일매매포함,`01`미포함) |
| `CTX_AREA_FK100` | N | 연속조회검색조건100 |
| `CTX_AREA_NK100` | N | 연속조회키100 |

응답 구조: `output1`(보유종목 배열) + `output2`(계좌 요약 배열). 연속조회는 응답 헤더 `tr_cont`(`M`/`F`이면 다음 페이지) 및 `ctx_area_fk100`/`ctx_area_nk100` 사용.

`output1` — 보유종목별 필드:

| 필드 | 한글명 |
|---|---|
| `pdno` | 상품번호(종목코드) |
| `prdt_name` | 상품명(종목명) |
| `hldg_qty` | 보유수량 ★ |
| `ord_psbl_qty` | 주문가능수량 ★ |
| `pchs_avg_pric` | 매입평균가격 ★ |
| `pchs_amt` | 매입금액 |
| `prpr` | 현재가 ★ |
| `evlu_amt` | 평가금액 ★ |
| `evlu_pfls_amt` | 평가손익금액 ★ |
| `evlu_pfls_rt` | 평가손익율(%) ★ |
| `evlu_erng_rt` | 평가수익율 |
| `fltt_rt` | 등락율 |
| `bfdy_cprs_icdc` | 전일대비증감 |
| `trad_dvsn_name` | 매매구분명 |
| `thdt_buyqty`/`thdt_sll_qty` | 금일매수/매도수량 |

`output2` — 계좌 요약 필드:

| 필드 | 한글명 |
|---|---|
| `dnca_tot_amt` | 예수금총금액 ★ |
| `nxdy_excc_amt` | 익일정산금액 |
| `prvs_rcdl_excc_amt` | 가수도정산금액(D+2 예수금) ★ |
| `tot_evlu_amt` | 총평가금액 ★ |
| `nass_amt` | 순자산금액 ★ |
| `scts_evlu_amt` | 유가평가금액 |
| `pchs_amt_smtl_amt` | 매입금액합계 |
| `evlu_amt_smtl_amt` | 평가금액합계 ★ |
| `evlu_pfls_smtl_amt` | 평가손익합계 ★ |
| `bfdy_tot_asst_evlu_amt` | 전일총자산평가금액 |
| `asst_icdc_amt` | 자산증감액 |
| `asst_icdc_erng_rt` | 자산증감수익율 |
| `cma_evlu_amt` | CMA평가금액 |

> 출처: 공식 GitHub `examples_llm/domestic_stock/inquire_balance/{inquire_balance.py, chk_...py}`.

---

## 7. 주문 체결 내역 조회 (주식일별주문체결조회)

| 항목 | 값 |
|---|---|
| 엔드포인트 | `/uapi/domestic-stock/v1/trading/inquire-daily-ccld` |
| HTTP 메서드 | `GET` |
| 카테고리 | [국내주식] 주문/계좌 > 주식일별주문체결조회 (v1_국내주식-005) |

tr_id 매핑 (★ 2025 개편 반영):

| 조회 기간 | 실전 | 모의 |
|---|---|---|
| 3개월 이내 | **`TTTC0081R`** (구 `TTTC8001R`) | **`VTTC0081R`** (구 `VTTC8001R`) |
| 3개월 이전 | **`CTSC9215R`** (구 `CTSC9115R`) | **`VTSC9215R`** |

요청 쿼리 파라미터:

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `CANO` | Y | 종합계좌번호 |
| `ACNT_PRDT_CD` | Y | 계좌상품코드 |
| `INQR_STRT_DT` | Y | 조회시작일자 (`YYYYMMDD`) |
| `INQR_END_DT` | Y | 조회종료일자 |
| `SLL_BUY_DVSN_CD` | Y | 매도매수구분 (`00`전체,`01`매도,`02`매수) |
| `CCLD_DVSN` | Y | 체결구분 (`00`전체,`01`체결,`02`미체결) |
| `PDNO` | N | 상품번호(종목) |
| `ORD_GNO_BRNO` | N | 주문채번지점번호 |
| `ODNO` | N | 주문번호 (특정 주문 추적) |
| `INQR_DVSN`/`INQR_DVSN_1`/`INQR_DVSN_3` | N | 정렬·조회구분 |
| `CTX_AREA_FK100`/`CTX_AREA_NK100` | N | 연속조회키 |

응답 구조: `output1`(주문/체결 내역 배열) + `output2`(합계 요약).

`output1` 주요 필드:

| 필드 | 한글명 |
|---|---|
| `ord_dt` | 주문일자 |
| `odno` | 주문번호 ★ |
| `orgn_odno` | 원주문번호 |
| `pdno` | 상품번호(종목코드) |
| `prdt_name` | 상품명 |
| `sll_buy_dvsn_cd` / `_name` | 매도매수구분코드/명 |
| `ord_dvsn_name` | 주문구분명(지정가/시장가 등) |
| `ord_qty` | 주문수량 |
| `ord_unpr` | 주문단가 |
| `ord_tmd` | 주문시각 |
| `tot_ccld_qty` | 총체결수량 ★ |
| `avg_prvs` | 평균가(체결평균가) ★ |
| `tot_ccld_amt` | 총체결금액 ★ |
| `rmn_qty` | 잔여수량 |
| `cncl_yn` | 취소여부 |
| `rjct_qty` | 거부수량 |
| `ccld_cndt_name` | 체결조건명 |

`output2`(합계): `tot_ord_qty`(총주문수량), `tot_ccld_qty`(총체결수량), `tot_ccld_amt`(총체결금액), `pchs_avg_pric`(매입평균가), `prsm_tlex_smtl`(추정제비용합계).

> 미체결만 조회: `CCLD_DVSN=02`. 특정 주문 추적: `ODNO`로 필터.
> 출처: 공식 GitHub `examples_llm/domestic_stock/inquire_daily_ccld/{inquire_daily_ccld.py, chk_...py}`.

---

## 8. API 호출 제한 (Rate Limit)

| 항목 | 실전투자 | 모의투자 |
|---|---|---|
| REST 초당 호출 | **20건/초** (확인: 서드파티/공식 README 정책) | **낮음** — 약 2건/초 수준 (미확인, 공식은 "낮다"고만 명시) |
| 초과 시 에러코드 | `EGW00201` (초당 거래건수 초과) | 동일 |
| 토큰 발급 빈도 | **1분당 1회**, 6시간 내 재신청 시 기존 토큰 반환 | 동일 |

확인 근거:
- 실전 **초당 20건**: 다수 서드파티 라이브러리/블로그(쓰로틀링 글)에서 "초당 20개로 제한" 명시. KIS도 공식적으로 throttling 정책 운영.
- 모의 **초당 2건**: 위젯/블로그에서 통용되나 공식 수치 페이지 직접 확인 안 됨 → **(미확인, 약 2~5건/초로 추정)**. 공식 README는 "모의투자 계좌는 REST API 호출 제한이 낮다. 연속 호출이 많으면 실전 계좌 권장"이라고만 기술.
- 토큰 **1분당 1회**: 공식 README 주석 `# 토큰 재발급 - 1분당 1회 발급됩니다.` + legacy `kis_auth.py` "6시간 이내 발급시 기존 token값 유지".

대응 권장 (v1):
- 토큰: 발급 후 파일/DB 캐싱, 만료 6시간 전 갱신, 절대 매 호출마다 재발급 금지.
- 호출: 클라이언트 측 쓰로틀링(실전 ≤20 req/s, 모의 ≤2 req/s). 공식 샘플도 연속조회 사이 `smart_sleep()`(실전 0.05초 ≈ 20/s) 삽입.
- 폴링 주기: 종목 수 × 호출 종류를 초당 한도 내로 설계.

> 출처: 공식 README, `examples_llm/kis_auth.py`(`_smartSleep = 0.05`), 쓰로틀링 블로그(hky035.github.io).

---

## 9. 웹소켓 실시간 시세 (v1: 미사용, 참고)

v1은 **REST 폴링** 방식 채택. 웹소켓은 향후 확장용 참고만.

| 항목 | 값 |
|---|---|
| 접속키 발급 | POST `/oauth2/Approval` → 응답 `approval_key` (바디 키: `grant_type`, `appkey`, **`secretkey`**) |
| 웹소켓 URL(실전) | `ws://ops.koreainvestment.com:21000` |
| 웹소켓 URL(모의) | `ws://ops.koreainvestment.com:31000` |
| 실시간 체결가 tr_id | `H0STCNT0` (국내주식 실시간체결가) |
| 실시간 호가 tr_id | `H0STASP0` (국내주식 실시간호가) |
| 동시 구독 제한 | 약 41건(세션당) — (미확인, 포털 확인 권장) |

특징:
- 실시간 구독 시 `approval_key`로 핸드셰이크 후 tr_id+종목코드 등록 메시지 전송.
- REST 토큰(`access_token`)과 웹소켓 키(`approval_key`)는 **별개**.

> v1 결정: REST 폴링(현재가 `inquire-price`, 일봉 `inquire-daily-itemchartprice`)으로 충분. 웹소켓은 v2 이후.
> 출처: 공식 GitHub `examples_llm/auth/auth_ws_token/auth_ws_token.py`, `kis_devlp.yaml`.

---

## 부록 A. 공통 요청 헤더 요약

| 헤더 | 토큰발급 | 조회(GET) | 주문(POST) |
|---|---|---|---|
| `content-type` | `application/json` | `application/json; charset=utf-8` | `application/json; charset=utf-8` |
| `authorization` | — | `Bearer {token}` | `Bearer {token}` |
| `appkey` | (바디) | Y | Y |
| `appsecret` | (바디) | Y | Y |
| `tr_id` | — | Y | Y |
| `tr_cont` | — | 연속조회 시(`N`/공백) | — |
| `custtype` | — | `P`/`B`(선택) | `P`/`B`(선택) |
| `hashkey` | — | — | 권장(`/uapi/hashkey` 산출) |

## 부록 B. 공통 응답 필드

| 필드 | 설명 |
|---|---|
| `rt_cd` | 응답코드 (`0`:성공, 그 외 실패) |
| `msg_cd` | 메시지코드 (예: `EGW00201` 초당한도초과) |
| `msg1` | 응답메시지 |
| `output` / `output1` / `output2` | 결과 데이터 |
| (헤더) `tr_cont` | 연속조회 구분 (`F`/`M`:다음존재, `D`/`E`:마지막) |

## 부록 C. tr_id 빠른 참조표

| 기능 | 실전 | 모의 | 메서드 | 경로 |
|---|---|---|---|---|
| 토큰발급 | — | — | POST | `/oauth2/tokenP` |
| hashkey | — | — | POST | `/uapi/hashkey` |
| 웹소켓키 | — | — | POST | `/oauth2/Approval` |
| 현재가 | `FHKST01010100` | `FHKST01010100` | GET | `/uapi/domestic-stock/v1/quotations/inquire-price` |
| 기간별시세 | `FHKST03010100` | `FHKST03010100` | GET | `/uapi/domestic-stock/v1/quotations/inquire-daily-itemchartprice` |
| 매수주문 | `TTTC0012U`(구 `TTTC0802U`) | `VTTC0012U`(구 `VTTC0802U`) | POST | `/uapi/domestic-stock/v1/trading/order-cash` |
| 매도주문 | `TTTC0011U`(구 `TTTC0801U`) | `VTTC0011U`(구 `VTTC0801U`) | POST | `/uapi/domestic-stock/v1/trading/order-cash` |
| 잔고조회 | `TTTC8434R` | `VTTC8434R` | GET | `/uapi/domestic-stock/v1/trading/inquire-balance` |
| 체결조회(3개월내) | `TTTC0081R`(구 `TTTC8001R`) | `VTTC0081R` | GET | `/uapi/domestic-stock/v1/trading/inquire-daily-ccld` |

---

## 출처 (Sources)

- 공식 GitHub: https://github.com/koreainvestment/open-trading-api
  - `examples_llm/auth/auth_token/auth_token.py` (토큰발급)
  - `examples_llm/auth/auth_ws_token/auth_ws_token.py` (웹소켓키, `/oauth2/Approval`)
  - `examples_llm/kis_auth.py` (도메인/헤더/hashkey `/uapi/hashkey`/smart_sleep 0.05)
  - `examples_llm/domestic_stock/inquire_price/` (FHKST01010100 + 전체 컬럼)
  - `examples_llm/domestic_stock/inquire_daily_itemchartprice/` (FHKST03010100 + OHLCV)
  - `examples_llm/domestic_stock/order_cash/` (TTTC0012U/TTTC0011U, VTTC..., EXCG_ID_DVSN_CD)
  - `examples_llm/domestic_stock/inquire_balance/` (TTTC8434R/VTTC8434R + 필드)
  - `examples_llm/domestic_stock/inquire_daily_ccld/` (TTTC0081R/CTSC9215R + 필드)
  - `kis_devlp.yaml` (실전/모의 URL·포트)
  - `legacy/rest/kis_auth.py` (토큰 24시간/6시간 재사용/1분당 1회)
  - 공식 README (1분당 1회 발급, EGW00201 초당한도)
- KIS Developers 포털: https://apiportal.koreainvestment.com/apiservice
- 위키독스(파이썬으로 배우는 오픈API 트레이딩): https://wikidocs.net/159296 , https://wikidocs.net/239581
- 쓰로틀링 정책 블로그(실전 초당 20): https://hky035.github.io/web/kis-api-throttling/

## 미확인/주의 항목 (운영 전 포털 재확인 필요)
1. 모의투자 정확한 초당 호출 한도 (약 2~5건/초 추정).
2. `ORD_DVSN` 11번대 이후(IOC/FOK) 코드 상세값.
3. 주문/체결 tr_id의 구·신 동시 동작 여부 (신규 `TTTC0012U` 등 사용 권장).
4. `EXCG_ID_DVSN_CD` 필수 여부가 계정/시점에 따라 다를 수 있음.
5. 웹소켓 동시 구독 종목 수 제한(약 41건 통용, 공식 미확인).
