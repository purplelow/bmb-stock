/**
 * KIS OpenAPI 응답 원형 타입.
 * 실제 응답은 모든 값이 문자열이며, 필요한 필드만 선언한다(나머지는 무시).
 * 매핑은 kisBroker.ts에서 도메인 타입으로 변환한다.
 */

/** 공통 응답 포맷. */
export interface KisBaseResponse {
  rt_cd: string; // '0' 성공
  msg_cd: string;
  msg1: string;
}

/** 토큰 발급 응답 — POST /oauth2/tokenP */
export interface KisTokenResponse {
  access_token: string;
  /** 만료 일시 'YYYY-MM-DD HH:MM:SS' */
  access_token_token_expired: string;
  token_type: string;
  /** 만료까지 남은 초 (약 86400) */
  expires_in: number;
}

/** hashkey 발급 응답 — POST /uapi/hashkey */
export interface KisHashkeyResponse {
  HASH: string;
}

/** 현재가 응답 output — FHKST01010100 */
export interface KisQuoteOutput {
  stck_prpr: string; // 현재가
  prdy_vrss: string; // 전일대비
  prdy_vrss_sign: string; // 부호
  prdy_ctrt: string; // 등락률(%)
  stck_oprc: string; // 시가
  stck_hgpr: string; // 고가
  stck_lwpr: string; // 저가
  stck_sdpr: string; // 기준가(전일종가)
  acml_vol: string; // 누적거래량
}

export interface KisQuoteResponse extends KisBaseResponse {
  output: KisQuoteOutput;
}

/** 일봉 output2 한 건 — FHKST03010100 */
export interface KisDailyCandleOutput {
  stck_bsop_date: string; // YYYYMMDD
  stck_oprc: string;
  stck_hgpr: string;
  stck_lwpr: string;
  stck_clpr: string; // 종가
  acml_vol: string;
}

export interface KisDailyChartResponse extends KisBaseResponse {
  output1: Record<string, string>;
  output2: KisDailyCandleOutput[];
}

/** 잔고 output1 한 건(보유종목) — TTTC8434R/VTTC8434R */
export interface KisBalanceHoldingOutput {
  pdno: string; // 종목코드
  prdt_name: string; // 종목명
  hldg_qty: string; // 보유수량
  ord_psbl_qty: string; // 주문가능수량
  pchs_avg_pric: string; // 매입평균가
  prpr: string; // 현재가
  evlu_amt: string; // 평가금액
  evlu_pfls_amt: string; // 평가손익금액
}

/** 잔고 output2 한 건(계좌요약) */
export interface KisBalanceSummaryOutput {
  dnca_tot_amt: string; // 예수금총금액
  prvs_rcdl_excc_amt: string; // 가수도정산금액(D+2 예수금)
  tot_evlu_amt: string; // 총평가금액
  nass_amt: string; // 순자산금액
}

export interface KisBalanceResponse extends KisBaseResponse {
  output1: KisBalanceHoldingOutput[];
  output2: KisBalanceSummaryOutput[];
  /** 연속조회 키 — 다음 페이지 요청 시 CTX_AREA_FK100/NK100으로 전달 */
  ctx_area_fk100?: string;
  ctx_area_nk100?: string;
}

/** 주문 응답 output — order-cash */
export interface KisOrderOutput {
  KRX_FWDG_ORD_ORGNO: string;
  ODNO: string; // 주문번호
  ORD_TMD: string; // 주문시각
}

export interface KisOrderResponse extends KisBaseResponse {
  output: KisOrderOutput;
}
