// dashboard.json 의 모양 — Project_1 의 src/web_export/dashboard.py 가 만든다 (schema 1).

import type { DsFile } from "./dataStatus";

export type Timeframe = "1H" | "4H" | "Daily" | "Weekly" | "Monthly";

export const TIMEFRAMES: Timeframe[] = ["1H", "4H", "Daily", "Weekly", "Monthly"];

export type Health = {
  score: number | null;
  grade: string | null;
  detail: string | null;
};

/** yfinance 값 그대로 — 성장률·마진·ROE·비중은 0.165 = 16.5%, 부채비율은 % (32 = 0.32배), 현금흐름·시총은 달러. */
export type Fundamentals = {
  revenue_growth: number | null;
  earnings_growth: number | null;
  gross_margin: number | null;
  profit_margin: number | null;
  roe: number | null;
  debt_to_equity: number | null;
  current_ratio: number | null;
  free_cashflow: number | null;
  operating_cashflow: number | null;
  market_cap: number | null;
  // 배당 둘은 지금 받는 배당 — 일봉 배당 기록의 최근 정기 배당 × 1년 횟수 (0 = 정기 배당 없음, 특별배당만이어도 0)
  dividend_yield: number | null; // 1년 배당 ÷ 지금 가격 (0.064 = 6.4%)
  annual_dividend?: number | null; // 1주당 1년 배당 (달러) — 2026-10-29 실행부터
  short_pct_float: number | null;
  institutional_pct: number | null;
  // 통화 코드 (2026-11-18 부터, Project_1 fundamentals — 예전 파일엔 없다). 현금흐름 · 분기 매출은 회사 보고 통화(fin_ccy)라
  // 가격 · 시가총액의 거래 통화(ccy)와 다를 수 있다 — Sony 는 JPY · USD. lib/format.ts finMoney 가 붙인다
  fin_ccy?: string | null;
  ccy?: string | null;
};

/** openinsider 90일 요약. signal 이 null 이면 그 기간 거래 없음. */
export type Insider = {
  buys: number;
  sells: number;
  net_value: number | null;
  last_date: string | null;
  signal: "cluster_buy" | "buy" | "sell" | null;
};

/**
 * 경기순환/방어 × 내수/글로벌 (2026-10-29, Project_1 data.industry_style · 표시 전용).
 * 경기 성격 = 세부 업종 기준 (사용자 표 + 2026-10-30 주가 데이터 점검), 매출 지역 = SEC 10-K 미국 매출 비중 (≥ 70% 내수). src = 매출 지역의 근거:
 * sec (비중) · sec_regions (지역별로만 공시 — foreign_min = 확실한 해외 비중의 하한) · sec_none (지역 공시 없음 → 내수 추정)
 * · foreign (20-F/40-F 해외 기업) · industry (SEC 숫자 없음 → 업종 기본값).
 */
export type StockCycle = "cyclical" | "defensive";
export type StockRegion = "domestic" | "global";
export type StockStyle = {
  cycle: StockCycle | null;
  region: StockRegion | null;
  us_share: number | null;
  foreign_min: number | null;
  src: "sec" | "sec_regions" | "sec_none" | "foreign" | "industry";
  fy: string | null; // 10-K 회계연도 끝 (SEC 근거일 때)
};

export type TickerInfo = {
  company: string | null;
  market: string | null;
  sector: string | null;
  /** yfinance 세부 업종 (영어, 'Medical Devices') — 2026-10-28 부터. 옛 데이터·못 받은 종목은 없음 */
  industry?: string | null;
  style?: StockStyle | null; // 2026-10-29 부터
  price: number | null;
  strategy: string | null;
  score: number | null;
  verdict: string | null;
  action: string | null;
  health: Health | null;
  market_cap: string | null;
  rsi: number | null;
  ret_5d: number | null;
  ret_20d: number | null;
  earnings_date: string | null;
  days_to_earnings: number | null;
  /** 실적 때 움직임 (2026-10-29 부터 — 그 전 데이터·계산 못 한 종목은 없음) */
  earnings_move?: EarningsMove | null;
  patterns: { daily: string[]; weekly: string[]; monthly: string[] };
  // 아래는 2026-10-16 부터 — 그 전 dashboard.json 에는 없다
  position_52w?: number | null;
  atr_pct?: number | null;
  rel_market?: number | null;
  rel_sector?: number | null;
  fundamentals?: Fundamentals;
  insider?: Insider | null;
  /** 국회의원 거래 신고 90일 요약 (2026-11-06, 하원 PTR) — 거래가 있는 미국 종목에만. 표시 전용 */
  congress?: CongressSummary | null;
  vol_ratio?: number | null; // 오늘 거래량 ÷ 20일 평균
  /** 오늘 거래량 vs 평소 (2026-11-09, 전체분석 — Project_1 market_summary.volume_stats). 예전 파일엔 없다 */
  vol?: VolStats | null;
  ma_gap?: { daily: number | null; weekly: number | null; monthly: number | null };
  // 예고 — 진행 중인 주·월봉이 지금 가격으로 끝나면 바뀌는 교차 라벨 ('골든크로스' 등, 2026-10-28 부터). 표시 전용 (필터 · 점수에 안 씀)
  preview?: { weekly: string | null; monthly: string | null };
  golden?: { rank: number; timeframes: GoldenTf[] } | null; // PT 골든크로스 목록 순위 (시장별, 0 이 맨 위)
  sec_flags?: SecFlag[]; // SEC 공시 경고 (2026-10-17 부터, Project_1 screener/sec_filings.py)
  short?: ShortInfo | null; // 공매도 (FINRA, 2026-10-17 부터)
  squeeze?: "fire" | "fuel" | null; // 숏스퀴즈 감시 상태
  isb?: IsbInfo | null; // ISB 라벨 최근 날짜 (2026-10-20 부터, Project_1 web_export/isb_signals.py) — {} = 계산했지만 최근 없음
  sqzmom?: SqzInfo | null; // SQZ 모멘텀 일·주·월 (2026-10-20 부터, Project_1 web_export/sqz_signals.py) — 표시 전용
  // 아래는 전체분석(universe-data, Project_1 run_universe_scan.py)에만 있다
  tv?: string | null; // TradingView 심볼 (거래소 접두어 포함, 예: NASDAQ:AAPL)
  first_date?: string; // 신규 상장 — 첫 거래일 (일봉 120개 미만이라 점수가 없다)
  listed_days?: number | null; // 신규 상장 — 상장 후 거래일 수
  ret_since_listing?: number | null; // 신규 상장 — 첫날 종가 대비
  ret_63d?: number | null; // 3달(63거래일) 수익률 — 2026-10-31 부터 (섹터 지도 중앙값)
  ret_252d?: number | null; // 1년(252거래일) 수익률 — 2026-10-31 부터
  // 아래 둘은 2026-11-03 부터 — 전체분석 (종목 상세는 dashboard 종목도 전체분석 숫자를 쓴다)
  ret_1d?: number | null; // 하루 등락 (마지막 끝난 봉 ÷ 그 전 봉)
  range_52w?: { low: number; high: number } | null; // 52주 최저 · 최고 (일봉 고가 · 저가)
  // 52주 신고가 · 신저가 (2026-11-04 추가, 전체분석) — 마지막 끝난 봉 고가(저가)가 지난 52주 최고(최저)에 닿음.
  // 오늘 탭 '시장 한눈에' 숫자와 같은 표시 (TradingView 차트 가격 · 분할만 반영). null = 일봉이 모자람 · 신규 상장
  new_high?: boolean | null;
  new_low?: boolean | null;
  // 목록 미니 차트 (2026-11-06, Project_1 market_summary.weekly_spark) — 주봉 종가 최근 52개 모양, 한 글자 = 한 주
  // (그 기간 최저 0 ~ 최고 63). 값이 아니라 모양만, 상장이 짧으면 더 짧다. components/Spark.tsx 가 푼다
  spark_w?: string | null;
  /** 장중 펄스로 덮어쓴 칸이 있으면 (2026-11-09, lib/live.ts) — 그때 상태 · 기준 시각. 밤 값이면 없음 */
  live?: LiveMark | null;
  /** 장중 — 지금 가격으로 마감하면 걸리는 PT-1 과열 기준 (값 · 기준). 매수 후보 · 보유만 */
  live_heat?: HeatItem[] | null;
  /** 장중인데 이 종목은 장중 시세를 받지 않음 (시총 작은 종목 등) — 목록에 '어제 마감' */
  live_stale?: boolean;
  /** 장중 — 지금 가격 ÷ 밤 가격 (PER · PSR · PBR · PEG 를 맞출 때) */
  live_scale?: number | null;
  /** 최근 90일 안 액면분할 (Project_1 universe split_fields, 2026-11-18) — 4.0 = 4:1, 0.0333 = 1:30 병합 */
  split?: { date: string; ratio: number } | null;
  /** 계절성 — 이번 달 · 다음 달의 최근 10년 (2026-12-03, 전체분석만 · 표시 전용). 예전 파일 · 갓 상장한 종목엔 없다 */
  season?: SeasonNow | null;
};

/**
 * 계절성 (2026-12-03, Project_1 web_export/seasonality.py · 표시 전용 — 점수 · PT 와 무관).
 * 목록 칸: 그 달(m = 1~12)을 최근 10년(올해를 뺀 완성된 해)에서 — n = 해 수 · avg = 평균 수익률 · w = 오른 해 ·
 * ex = 비교 기준(미국 SPY · 캐나다 XIC.TO) 대비 평균 · ew = 기준보다 더 오른 해 (기준 값이 모자라면 null).
 */
export type SeasonStat = { m: number; n: number; avg: number; w: number; ex: number | null; ew: number | null };
export type SeasonNow = { cur: SeasonStat | null; next: SeasonStat | null };
/** 월 수익률 전체 기간 — st 달('YYYY-MM')부터 지난달까지 (bp = 0.01%, 빈 달 null), mtd = 이번 달 지금까지 (bp). */
export type SeasonSeries = { st: string; r: (number | null)[]; mtd: number | null };
/** 종목 파일 season — b = 비교 기준 기호, asof = 기준일 (이번 달 = 이 날짜의 달, 월말 종가 · 배당 · 분할 반영). */
export type SeasonBlock = SeasonSeries & { b: string; asof: string | null };

/**
 * 장중 펄스 표시 (2026-11-09, lib/live.ts) — live = 장중 (15분마다), closing = 16:20 마감 펄스 (밤 분석 전 잠정).
 * at = 기준 시각 (토론토 'HH:MM' — 장중은 시세 시각, 마감은 마감 시각), day = 그날, stamp = 펄스 만든 시각 (새로고침 비교용).
 */
/**
 * 장중 표시 (lib/live.ts liveMark). base = 펄스가 본 전 거래일 (밤 분석 bar_date 가 이보다 이르면 어젯밤 실행이 안 된 것),
 * us = 미국 장 상태 · usClose = 미국 마감 시각 (11-26 미국 휴장 · 캐나다 개장, 11-27 미국 13:00 조기 폐장 표시용, 2026-11-18).
 */
export type LiveMark = { state: "live" | "closing"; at: string; day: string; stamp: string; base?: string | null;
  us?: "pre" | "open" | "closed" | "holiday"; usClose?: string;
  /** 장중 펄스가 40분 넘게 안 왔으면 마지막 펄스 뒤 지난 분 (2026-11-18 — 예전엔 조용히 어제 종가로 돌아갔다) */
  late?: number };
/** PT-1 하드필터 중 가격으로 바뀌는 것 — RSI · 볼린저 위치 · 5일 수익 · 바닥반등 52주 위치 · 바닥반등 RSI 데드존. */
export type HeatKey = "rsi" | "bband" | "ret5" | "bottom_pos" | "bottom_rsi";
/** 걸린 기준 하나 — 지금 값 · 기준 (bottom_rsi 는 30~35 구간이라 기준 없음). */
export type HeatItem = { k: HeatKey; v: number | null; lim: number | null };

/**
 * 종목 상세 전용 (2026-11-03) — 전체분석 종목 파일(stocks/{티커}.json)의 detail. 표시 전용 (점수 · 필터에 안 씀).
 * valuation.ind = 같은 세부 업종(시총 $1B+) 중앙값 — 적자(음수) · 500배 넘는 값은 빼고 셈.
 */
export type ValKey = "pe" | "fpe" | "peg" | "ps" | "pb" | "ev_ebitda";
/**
 * 거래량 vs 평소 (2026-11-09). v = 마지막 끝난 봉 거래량, a20 · a50 = 그 전 20 · 50 거래일 평균 (오늘 빼고 — 목록의
 * vol_ratio 는 오늘 포함 20일 평균이라 터진 날엔 조금 작다), n_prior = 평균에 쓴 봉 수(최대 50), rank = 최근 n 봉 중 몇 번째로 많은지,
 * first = 상장 1년 안 된 종목만 첫 거래일.
 */
export type VolStats = {
  v: number;
  a20: number | null;
  a50: number | null;
  n_prior: number;
  rank: number;
  n: number;
  first: string | null;
};
/** 업종 · 섹터 · 시장 전체 밸류에이션 중앙값 한 묶음 — n = 시총 $1B+ 종목 수 (캐나다는 C$). */
export type ValMedian = Partial<Record<ValKey, number | null>> & { n: number };
/** market.json ind_val (2026-11-09) — 밸류에이션 '다른 업종과 비교'. 종목 카드 업종 중앙값과 같은 규칙. */
export type IndVal = {
  all: ValMedian | null;
  sectors: Record<string, ValMedian>;
  industries: Record<string, ValMedian & { sector: string | null }>;
};
export type Valuation = Record<ValKey, number | null> & {
  ind: Partial<Record<ValKey, number | null>>;
  n_peers: number;
  industry: string | null;
};
export type AnalystView = {
  n: number | null; // 목표주가를 낸 애널리스트 수
  mean: number | null;
  median: number | null;
  high: number | null;
  low: number | null;
  rec_mean: number | null; // 1 강력 매수 ~ 5 강력 매도
  rec_key: string | null;
  rec: { strong_buy: number; buy: number; hold: number; sell: number; strong_sell: number } | null; // 이번 달 의견 수
};
export type QuarterEps = { date: string; est: number | null; act: number | null; surprise: number | null };
export type QuarterRevenue = { end: string; revenue: number; eps_gaap: number | null };
export type NextQuarter = {
  date: string | null;
  eps_est?: number | null;
  eps_year_ago?: number | null;
  rev_est?: number | null;
  rev_growth?: number | null;
  n?: number | null;
};
export type StockDetail = {
  as_of: string;
  valuation?: Valuation | null;
  analyst?: AnalystView | null;
  quarters?: { eps: QuarterEps[]; revenue: QuarterRevenue[]; next: NextQuarter } | null;
};

/** 오늘 탭 '시장 한눈에' · '실적 발표 일정' (2026-11-03) — 전체분석이 같이 쓰는 market.json. */
export type MarketMover = {
  t: string;
  name: string | null;
  px: number | null;
  chg: number;
  vr: number | null;
  cap: number;
  sector: string | null;
  /** 주봉 1년 모양 (TickerInfo.spark_w 와 같은 글자, 2026-11-06 — 예전 파일엔 없다). */
  sp?: string | null;
};
export type CalendarItem = { t: string; name: string | null; cap: number; timing: "amc" | "bmo" | null; move: number | null };
export type MarketSummary = {
  schema: number;
  generated_at: string;
  /** 미국(universe-data) · 캐나다(canada-data, 2026-11-06 — 시장 폭은 TSX 시총 C$1B 이상). 예전 파일엔 없다 = 미국. */
  market?: "us" | "ca";
  /** breadth.spy 가 무슨 지수인지 ("SPY" · "S&P/TSX" · "S&P/TSX (XIC)"). */
  index_label?: string;
  bar_date: string;
  breadth: {
    n: number;
    adv: number;
    dec: number;
    above50: number;
    above200: number;
    new_high: number;
    new_low: number;
    spy: number | null;
    equal: number | null;
  };
  /** 목록 파일(sp500.json 등) 행에 같이 실린 표시 (2026-11-04 추가, ["new_high", "new_low"]) — 있을 때만 숫자를 목록 링크로. */
  row_flags?: string[];
  min_cap: number;
  pool: number;
  gainers: MarketMover[];
  losers: MarketMover[];
  volume: MarketMover[];
  sectors: { sector: string; chg: number; n: number }[];
  calendar: { date: string; n: number; n_big: number; items: CalendarItem[] }[];
  /** 대형주 실적 (2026-11-06) — 그 시장 시총 상위 15 회사 중 60일 안 발표, 날짜 순. 예전 파일엔 없다. */
  mega?: MegaEarning[];
  /** 장중 펄스로 덮어썼으면 (2026-11-09) — 시장 폭 · 목록 · 섹터가 장중 값 (실적 일정은 밤 그대로) */
  live?: LiveMark | null;
  /** 업종 · 섹터 · 시장 전체 밸류에이션 중앙값 (2026-11-09 추가 — 예전 파일엔 없다) */
  ind_val?: IndVal | null;
  /** 계절성 비교 기준 월 수익률 (2026-12-03) — 미국 파일 SPY · XIC.TO, 캐나다 파일 XIC.TO. 예전 파일엔 없다 */
  season_bench?: Record<string, SeasonSeries> | null;
};
export type MegaEarning = { t: string; name: string | null; cap: number; date: string; timing: "amc" | "bmo" | null };

/**
 * 국회의원 거래 신고 (2026-11-06, Project_1 data/congress_trades.py — 하원 Clerk PTR, 상원은 아직).
 * 신고는 거래 뒤 최대 45일 늦고 금액은 구간. 표시 전용 — 매매 신호 아님 (신고 뒤 따라 사면 시장과 비슷했다).
 */
export type CongressSummary = { buys: number; sells: number; members: number; last: string; leader: boolean; big_buy: boolean };
export type CongressTrade = {
  filed: string;
  date: string | null;
  lag: number | null;
  member: string;
  party: string | null;
  state: string | null;
  leader: string | null;
  owner: "self" | "spouse" | "joint" | "child";
  type: "buy" | "sell" | "exchange";
  partial: boolean;
  atype: string;
  low: number | null;
  high: number | null;
  amount: string;
  url: string;
};
export type CongressFeed = {
  schema: number;
  generated_at: string;
  as_of: string;
  source: string;
  days: number;
  counts: Record<string, number>;
  recent: (CongressTrade & { ticker: string; asset: string; doc: string })[];
  scanned: { doc: string; filed: string; member: string; url: string }[];
};

/**
 * 실적 때 움직임 — 최근 실적 반응일(SEC 8-K 2.02 접수 시각, 16:00 ET 뒤면 다음 거래일) 하루 수익 (Project_1 screener/earnings_moves.py).
 * avg = 최근 n번 평균 |움직임| (0.088 = ±8.8%) · worst·best = 가장 크게 빠진·오른 날 · timing = 보통 발표 시간 (모르면 null)
 * last = [[반응일, 움직임], …] 오래된 순.
 */
export type EarningsMove = {
  avg: number;
  worst: number;
  best: number;
  n: number;
  timing: "amc" | "bmo" | null;
  last: [string, number][];
};

/** TradingView 'Squeeze Momentum [LazyBear]' (기본값) — 숏스퀴즈(squeeze)와 다른 것. */
export type SqzTf = "D" | "W" | "M";
export type SqzDot = "black" | "gray" | "blue"; // 검은 십자 = 스퀴즈 중 · 회색 = 풀림 · 파랑 = 둘 다 아님
export type SqzColor = "lime" | "green" | "red" | "maroon" | ""; // 막대 색 (값이 아직 없으면 "")
/**
 * 마지막 끝난 봉 기준. run = 검은 십자가 그 봉까지 몇 봉째 (검정 아니면 0), val_pct = 막대 값 ÷ 종가 × 100.
 * color_run = 막대가 지금 색으로 몇 봉째 (2026-10-21 부터 — 그 전 데이터엔 없음).
 * fire = 최근 3봉 안 검은 십자 → 회색 (ago 0 = 마지막 끝난 봉, run = 풀리기 전 눌린 봉 수, color = 풀린 봉 막대 색).
 * lime = 최근 3봉 안 눌린 채로 막대가 연두로 바뀐 봉. live = 아직 안 끝난 이번 주·이번 달 봉 (일봉은 없음). 없으면 키가 빠진다.
 */
export type SqzState = {
  date: string;
  dot: SqzDot;
  run: number;
  color: SqzColor;
  color_run?: number;
  val: number | null;
  val_pct: number | null;
  fire?: { ago: number; run: number; color: SqzColor };
  lime?: { ago: number };
  live?: { date: string; dot: SqzDot; color: SqzColor; val: number | null };
};
export type SqzInfo = Partial<Record<SqzTf, SqzState>>;

/** TradingView ISB(Institutional Buy & Sell) 차트 라벨 — BUY·REV · ◇ BOTTOM · ◆ TOP · EXIT. */
export type IsbLabel = "rev" | "bottom" | "top" | "exit";
/** 그 라벨이 마지막으로 찍힌 봉 — date = 봉의 마지막 거래일, ago = 마지막 끝난 봉에서 몇 봉 전 (0 = 그 봉). */
export type IsbHit = { date: string; ago: number };
/** ISB 라벨을 보는 봉 — 일 · 주 · 월 (월봉은 2026-11-13 부터, 그 전 파일엔 없다). */
export type IsbTf = "D" | "W" | "M";
/**
 * D = 일봉(최근 63봉 안), W = 주봉(최근 26봉 안), M = 월봉(최근 12봉 안 · date = 그 달 마지막 거래일).
 * 라벨이 없는 주기·라벨은 빠진다.
 */
export type IsbInfo = Partial<Record<IsbTf, Partial<Record<IsbLabel, IsbHit>>>>;

/** 공매도 — pct 는 유통주식 대비(0.18 = 18%), dtc = 되사기 일수(공매도 잔고 ÷ 하루 평균 거래량), settle = FINRA 결제일. */
export type ShortInfo = { pct: number | null; dtc: number | null; change: number | null; settle: string | null; high: boolean };

export type SqueezeItem = {
  ticker: string;
  name: string | null;
  status: "fire" | "fuel";
  price: number | null;
  short_pct: number | null;
  short_basis: string | null; // float(유통주식 대비) · shares_out(발행주식 대비)
  dtc: number | null;
  si_change: number | null; // 직전 보고 대비 공매도 잔고 변화
  ret_5d: number | null;
  vol_ratio: number | null;
};

/** SEC 공시 경고 하나 — 같은 종류는 가장 최근 공시 기준으로 묶여 있다. */
export type SecFlag = {
  code: string; // restatement · delisting · bankruptcy · late_filing · auditor · offering · officer · insider_sale_plan · listing_transfer
  label: string; // 한국어 이름 (Project_1 이 붙임)
  severity: "red" | "orange" | "yellow";
  date: string; // 가장 최근 공시일 YYYY-MM-DD
  form: string;
  count: number; // 기간 안 건수
  url: string; // SEC 공시 폴더
};

/** gap < 0 이면 교차 임박 (단기 MA 가 장기 MA 아래 5% 이내), ≥ 0 이면 방금 교차. */
export type GoldenTf = { tf: "daily" | "weekly" | "monthly"; gap: number | null };

export type GoldenItem = { ticker: string; timeframes: GoldenTf[] };

export type ExitLevels = {
  up: number | null;
  up_tag: string | null;
  down: number | null;
  down_tag: string | null;
  next: { day: number; side: "up" | "down"; price: number | null; tag: string } | null;
};

export type Position = {
  ticker: string;
  company: string | null;
  sector: string | null;
  strategy: string | null;
  star_rating: string | null;
  entry_date: string;
  entry_price: number;
  highest_price: number | null;
  price: number | null;
  return: number | null;
  days_held: number;
  shares: number | null;
  value: number | null;
  spy_return: number | null;
  defer_count: number;
  exit: ExitLevels;
  health: Health | null;
  market_cap: string | null;
  /** 장중 펄스 (2026-11-09) — 오늘 등락. 가격 · 수익률 · 매도선은 지금 가격 기준 잠정 (PT-1 은 종가로만 판정) */
  chg?: number | null;
  live?: LiveMark | null;
};

export type TradeHistoryItem = {
  ticker: string;
  exit_date: string;
  return: number;
  exit_reason: string | null;
};

export type TradeSummary = {
  count: number;
  wins: number;
  win_rate: number | null;
  avg_return: number | null;
  first_entry: string | null;
  by_reason: { reason: string; count: number; avg_return: number }[];
  history: TradeHistoryItem[];
  recent: {
    ticker: string;
    entry_date: string;
    exit_date: string;
    return: number | null;
    exit_reason: string | null;
    strategy: string | null;
    holding_days: number | null;
  }[];
};

export type CurvePoint = { date: string; equity: number | null; spy: number | null };

export type DollarAccount = {
  initial: number;
  start: string;
  equity: number | null;
  return: number | null;
  spy_equity: number | null;
  spy_return: number | null;
  cash: number | null;
  realized: number | null;
  unrealized: number | null;
  mdd: number | null;
  spy_mdd: number | null;
  curve: CurvePoint[];
  /** 장중 펄스 (2026-11-09) — 평가액 · 수익률 · SPY 가 지금 가격 기준 잠정, 곡선 마지막 점(오늘)도 잠정 */
  live?: LiveMark | null;
};

export type Account = {
  key: string;
  label: string;
  positions: Position[];
  trades: TradeSummary;
  dollar: DollarAccount | null;
  /** 청산 거래 전부 (최근 먼저) — 거래로그 페이지 (2026-10-17 부터). */
  log?: TradeLogItem[];
  /** 시트 거래로그 탭과 같은 매수·매도 줄 (2026-10-17 부터). */
  sheet_log?: SheetLogRow[];
};

export type TradeLogItem = {
  ticker: string;
  sector: string | null;
  strategy: string | null;
  star: string | null;
  ccs: number | null;
  entry_date: string;
  exit_date: string;
  entry_price: number | null;
  exit_price: number | null;
  return: number | null;
  holding_days: number | null;
  exit_reason: string | null;
  spy_return: number | null;
  vs_spy: number | null;
  // $5,000 계좌 기준 (2026-10-17 부터) — return·vs_spy 도 이 기준 (편도 0.1% 포함)
  shares?: number | null;
  cost?: number | null;
  proceeds?: number | null;
  pnl?: number | null;
  cash_after?: number | null;
};

/** 구글 시트 거래로그 탭과 같은 줄 ($5,000 계좌 기준, 계좌 배분 순서). */
export type SheetLogRow = {
  date: string;
  side: "buy" | "sell";
  ticker: string;
  sector: string;
  shares: number;
  price: number | null;
  amount: number | null;
  pnl: number | null;
  ret: number | null;
  days: number | null;
  cash_after: number | null;
  strategy: string | null;
  star: string;
  ccs: number | null;
  reason: string;
  spy: number | null;
  vs_spy: number | null;
};

/** 전체차트 — 이미지만 (종목 정보는 stocks 맵). */
export type AllChartMarket = {
  key: string;
  label: string;
  captured_at: string | null;
  items: { ticker: string; held: boolean; images: ChartImages }[];
};

export type Candidate = TickerInfo & { ticker: string; held: boolean };

export type ChartImages = Partial<Record<Timeframe, string>>;

export type ChartItem = {
  ticker: string;
  held: boolean;
  info: TickerInfo | null;
  images: ChartImages;
};

export type ChartMarket = {
  key: string;
  label: string;
  captured_at: string | null;
  items: ChartItem[];
};

/** PT-스윙 보유 한 줄 (Project_1 paper_trading/pt_swing.load_view) — 수익률은 매수 비용 · 배당 포함. */
export type SwingPosition = {
  ticker: string;
  company: string | null;
  sector: string | null;
  strategy: string | null;
  ccs: number | null;
  entry_date: string;
  entry_price: number | null;
  price: number | null;
  price_date: string | null;
  shares: number | null;
  value: number | null;
  return: number | null;
  spy_return: number | null;
  dividends: number | null;
  bars_held: number;
  /** 만기(시가 매도)까지 남은 거래일 */
  bars_left: number;
  /** 만기 예정일 — 이날 시가에 판다 (NYSE 휴장일 반영) */
  exit_date: string | null;
};

export type SwingClosed = {
  ticker: string;
  sector: string | null;
  strategy: string | null;
  ccs: number | null;
  entry_date: string;
  exit_date: string;
  entry_price: number | null;
  exit_price: number | null;
  shares: number | null;
  return: number | null;
  spy_return: number | null;
  vs_spy: number | null;
  pnl: number | null;
  /** '만기(+3.1%)' · '거래 끊김(−2.0%)' */
  reason: string | null;
  dividends: number | null;
  holding_bars: number | null;
};

/** 다음 거래일 시가 주문 (account.json pending). */
export type SwingOrder = {
  side: "BUY" | "SELL";
  ticker: string;
  reason: string | null;
  strategy: string | null;
  sector: string | null;
  score: number | null;
  signal_close: number | null;
  signal_date: string | null;
};

/** 마지막 밤 실행 — 그날 시가 체결 · 취소 · 분할/배당 · 후보 (account_engine.last_run_record). */
export type SwingRun = {
  date: string | null;
  buys: { ticker: string; entry_price?: number; shares?: number; spent?: number; strategy?: string | null }[];
  sells: { ticker: string; exit_price?: number; return_pct?: number; dollar_pnl?: number; exit_reason?: string }[];
  cancelled: { ticker: string; side?: string; cancel_reason?: string }[];
  candidates?: { ticker: string; score?: number; strategy?: string | null; sector?: string; close?: number }[];
  actions: string[];
  regime: string | null;
  skip: string | null;
  pool: number | null;
};

/**
 * PT-스윙 — 2달 스윙 시험 계좌 (2026-11-29, Project_1 dashboard.swing_block). 관리자 내계좌 › PT-스윙 탭만 쓴다.
 * accounts 와 따로 둔다 — 목록 · 차트 · 종목 페이지의 '보유' 표시에 섞이지 않게.
 */
export type Swing = {
  key: string;
  label: string;
  version: string | null;
  rules: string;
  max_positions: number;
  hold_bars: number;
  initial: number;
  start: string | null;
  first_buy: string | null;
  bar_date: string | null;
  equity: number | null;
  cash: number | null;
  return: number | null;
  spy_equity: number | null;
  spy_return: number | null;
  mdd: number | null;
  spy_mdd: number | null;
  curve: CurvePoint[];
  positions: SwingPosition[];
  orders: SwingOrder[];
  last_run: SwingRun | null;
  trades: {
    count: number;
    wins: number;
    win_rate: number | null;
    avg_return: number | null;
    avg_vs_spy: number | null;
    beat_spy: number | null;
  };
  closed: SwingClosed[];
};

export type Dashboard = {
  schema: number;
  generated_at: string;
  bar_date: string | null;
  price_date: string | null;
  repo: string;
  max_positions: number;
  accounts: Account[];
  /** PT-스윙 2달 스윙 시험 계좌 (2026-11-29 부터, 계좌 파일이 생기기 전엔 null). */
  swing?: Swing | null;
  candidates: Candidate[];
  charts: ChartMarket[];
  /** 후보·보유·차트 종목의 정보 (종목 상세 페이지용, 2026-10-16 부터). */
  stocks?: Record<string, TickerInfo>;
  /** 시장별 PT 골든크로스 목록 (2026-10-16 부터). */
  golden_cross?: Record<string, GoldenItem[]>;
  /** SPY 배당 조정 일봉 종가 6년 — 매매일지·내계좌의 '같은 기간 SPY' (2026-10-16 부터). */
  benchmark?: Benchmark | null;
  /** 전체차트 — 두 분석 시트의 모든 종목 (2026-10-17 부터). */
  all_charts?: AllChartMarket[];
  /** 숏스퀴즈 감시 (🔥 진행 가능 · 대기, 2026-10-17 부터). */
  squeeze?: { settle: string | null; items: SqueezeItem[] };
  /** 장중 펄스로 덮어썼으면 (2026-11-09, lib/live.ts overlayDashboard) — 가격 · PT-1 · 후보 지표가 장중 잠정값 */
  live?: LiveMark | null;
  /** 자료 상태 (2026-11-13) — 파일에는 없고 사이트가 core 조각을 만들 때 센다 (lib/dashboard corePart · lib/dataStatus). */
  data_status?: DsFile;
};

/** stocks · charts · all_charts 를 뺀 작은 부분 — 맨 위 머리(상태 줄 · 시세 줄)용 (lib/dashboard getDashboardCore). */
export type DashboardCore = Omit<Dashboard, "stocks" | "charts" | "all_charts">;

/** live_chg = 장중 펄스의 오늘 SPY 등락 (전 거래일 대비, lib/live overlaySpy) — 있으면 티커 테이프가 이걸 쓴다. */
export type Benchmark = { ticker: string; closes: [string, number][]; live_chg?: number | null };

/**
 * 전체분석 — 필터 없이 시장 전체 (Project_1 universe-data 브랜치, 브라우저가 직접 받는다).
 * extra = 번외 — 두 시장 밖이지만 늘 보는 종목 (Project_1 EXTRA_TICKERS, 2026-11-05 부터 · 캐나다 상장도).
 * ca = 캐나다 — TSX · TSX Venture 상장 보통주 전부 (Project_1 canada-scan.yml → canada-data 브랜치, 2026-11-05 부터).
 *      종목 market 은 'tsx' · 'tsxv' (목록 시장 버튼).
 */
export type UniverseKey = "sp500" | "nasdaq" | "new" | "extra" | "ca";
/** 전체분석 위 탭 — all = S&P 500 + 나스닥·NYSE 를 합쳐서 (파일은 시장마다 따로). */
export type UniverseTab = "all" | UniverseKey;

export type UniverseMarket = {
  schema: number;
  generated_at: string;
  bar_date: string | null;
  key: UniverseKey;
  label: string;
  counts: { listed: number; analyzed?: number; young?: number; no_data?: number };
  golden: GoldenItem[];
  items: Record<string, TickerInfo>;
};
