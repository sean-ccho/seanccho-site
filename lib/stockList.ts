// 스크리너 후보·차트 페이지가 같이 쓰는 필터·정렬 규칙 (화면 없음, 순수 함수).

import { dividendOf } from "./format";
import { finKeys, finOk, healthPickOk, HEALTH_PICKS, type HealthPick } from "./health";
import type { IsbLabel, IsbTf, SqzColor, SqzState, SqzTf, StockCycle, StockRegion, TickerInfo } from "./types";

export type ListRow = {
  ticker: string;
  held: boolean;
  market: string | null; // "sp500" | "nasdaq" | "extra" (전체분석 번외) | "tsx" | "tsxv" (전체분석 캐나다)
  info: TickerInfo | null;
  order: number; // 기본 순서 (시트 순서·후보 순위)
};

export type CrossFilter = "all" | "pt" | "golden" | "golden_soon" | "dead" | "dead_soon";
export type SortKey =
  | "default"
  | "score"
  | "health"
  | "volume"
  | "insider"
  | "golden"
  | "sqz_run"
  | "sqz_mom"
  | "sqz_fade"
  | "rsi"
  | "ret5"
  | "ret20"
  | "pos52"
  | "season"
  | "revenue"
  | "earnings"
  | "marketcap"
  | "dividend"
  | "ticker";

export const SORT_KEYS: SortKey[] = [
  "default", "score", "health", "volume", "insider", "golden", "sqz_run",
  "sqz_mom", "sqz_fade", "rsi", "ret5", "ret20", "pos52", "season", "revenue", "earnings", "marketcap", "dividend", "ticker",
];

/** 펼친 필터의 정렬 칸 — 19개를 5묶음으로 (기본 · 수급·신호 · 스퀴즈 · 가격 흐름 · 기업). */
export type SortGroup = "basic" | "flow" | "sqz" | "price" | "company";
export const SORT_GROUPS: [SortGroup, SortKey[]][] = [
  ["basic", ["default", "score", "health", "ticker"]],
  ["flow", ["volume", "insider", "golden"]],
  ["sqz", ["sqz_run", "sqz_mom", "sqz_fade"]],
  ["price", ["rsi", "ret5", "ret20", "pos52", "season"]],
  ["company", ["revenue", "earnings", "marketcap", "dividend"]],
];

/** 처음 눌렀을 때 방향 — 대부분 높은 순, 실적 발표일·티커는 빠른/앞 순. */
export const DEFAULT_DIR: Record<SortKey, "desc" | "asc"> = {
  default: "asc", score: "desc", health: "desc", volume: "desc", insider: "desc", golden: "desc",
  sqz_run: "desc", sqz_mom: "desc", sqz_fade: "desc",
  rsi: "desc",
  ret5: "desc", ret20: "desc", pos52: "desc", season: "desc", revenue: "desc", earnings: "asc", marketcap: "desc",
  dividend: "desc",
  ticker: "asc",
};

/**
 * 이번 달 계절성 정렬 값 (2026-12-03) — 최근 10년 이번 달에 비교 기준(SPY · TSX)보다 더 오른 해 비율, 같으면 평균 차이.
 * 기준 값이 없으면 오른 해 비율 · 평균. 자료가 없으면(전체분석 밖 · 갓 상장) null — 맨 뒤.
 */
export function seasonSortValue(info: TickerInfo | null | undefined): number | null {
  const c = info?.season?.cur;
  if (!c || !c.n) return null;
  return c.ew != null ? c.ew / c.n + (c.ex ?? 0) / 100 : c.w / c.n + c.avg / 100;
}

/** ISB 라벨 순서 (차트 라벨 이름: BUY·REV · ◇ BOTTOM · ◆ TOP · EXIT). 앞의 둘은 바닥(▲), 뒤의 둘은 매도 쪽(▼). */
export const ISB_LABELS: IsbLabel[] = ["rev", "bottom", "top", "exit"];
export const ISB_UP: Record<IsbLabel, boolean> = { rev: true, bottom: true, top: false, exit: false };
export type IsbFilter = "all" | IsbLabel;

export type IsbMark = { label: IsbLabel; tf: IsbTf; date: string; ago: number };

/** 라벨을 보는 봉 순서 — 날짜가 같으면 앞의 것 (일 → 주 → 월). */
export const ISB_TFS: IsbTf[] = ["D", "W", "M"];

/** ISB 차트 라벨 필터가 보는 봉 (2026-11-12, 월봉 11-13) — 모두(라벨마다 일·주·월 중 더 최근 것) · 일봉만 · 주봉만 · 월봉만. */
export type IsbPick = "any" | IsbTf;
export const ISB_PICKS: IsbPick[] = ["any", ...ISB_TFS];

/** 라벨마다 일봉·주봉·월봉 중 더 최근 것 하나 (날짜가 같으면 일 → 주 → 월) — 상세 칩·필터 공통. */
export function isbMarks(info: TickerInfo | null): IsbMark[] {
  const isb = info?.isb;
  if (!isb) return [];
  const out: IsbMark[] = [];
  for (const label of ISB_LABELS) {
    let pick: IsbMark | null = null;
    for (const tf of ISB_TFS) {
      const hit = isb[tf]?.[label];
      if (hit && (!pick || hit.date > pick.date)) pick = { label, tf, date: hit.date, ago: hit.ago };
    }
    if (pick) out.push(pick);
  }
  return out;
}

/** 그 라벨의 가장 최근 표시 — pick 봉에서만 (모두 = 일·주·월 중 더 최근 것, 날짜가 같으면 일 → 주 → 월). */
export function isbLatest(info: TickerInfo | null, label: IsbLabel, pick: IsbPick = "any"): IsbMark | null {
  if (pick === "any") return isbMarks(info).find((m) => m.label === label) ?? null;
  const hit = info?.isb?.[pick]?.[label];
  return hit ? { label, tf: pick, date: hit.date, ago: hit.ago } : null;
}

/** 차트 라벨 버튼 옆 개수 — 고른 봉(pick)에 그 라벨이 있는 종목 수. */
export function isbCounts(rows: ListRow[], pick: IsbPick = "any"): Record<IsbLabel, number> {
  const out: Record<IsbLabel, number> = { rev: 0, bottom: 0, top: 0, exit: 0 };
  for (const r of rows) {
    for (const label of ISB_LABELS) {
      if (isbLatest(r.info, label, pick)) out[label] += 1;
    }
  }
  return out;
}

/* ── SQZ 모멘텀 (TradingView Squeeze Momentum [LazyBear]) — 표시 전용 ──────────────────────────── */
// Carter(TTM Squeeze) 식으로 두 가지를 따로 읽는다: 상태 = 점(변동성이 압축됐나) · 방향 = 막대(어느 쪽으로, 세지나 약해지나)

export const SQZ_TFS: SqzTf[] = ["D", "W", "M"];
/** 봉 고르기 — 일·주·월 하나, 또는 '모두'(세 봉 다 맞아야 통과 · 목록 배지는 세 봉 · 정렬은 주봉). */
export type SqzPick = SqzTf | "all";
export const SQZ_PICKS: SqzPick[] = [...SQZ_TFS, "all"];

/** 상태: 압축 중(지금 검은 십자) · 발사(최근 3봉 안 검은 → 회색 = 압축 풀림) · 압축 아님. */
export type SqzPhase = "on" | "fire" | "off";
export const SQZ_PHASES: SqzPhase[] = ["on", "fire", "off"];

/** 방향 = 막대 색: 연두 ▲ 상승 중 · 초록 ▲ 상승 힘 빠짐 · 빨강 ▼ 하락 중 · 갈색 ▼ 하락 힘 빠짐. */
export type SqzDir = Exclude<SqzColor, "">;
export const SQZ_DIRS: SqzDir[] = ["lime", "green", "red", "maroon"];

/**
 * 힘 빠짐(초록·갈색)이 이 봉 수부터 ⚠ — Carter 청산 기준 '약해진 색 2봉'. 데이터로 고른 숫자가 아니라 고정.
 * 압축 중에는 안 붙인다 — 청산 기준은 풀린 뒤 움직임에 쓰는 것이라서.
 */
export const SQZ_FADE_WARN = 2;

export function sqzState(info: TickerInfo | null, tf: SqzTf): SqzState | null {
  return info?.sqzmom?.[tf] ?? null;
}

/** 지금 십자가 먼저 — 최근에 풀렸다가 다시 검은 십자면 차트대로 '압축 중'. */
export function sqzPhase(s: SqzState): SqzPhase {
  if (s.dot === "black") return "on";
  return s.fire ? "fire" : "off";
}

/** 막대가 0 위(▲)인지 — 연두·초록. */
export function sqzUp(c: SqzColor): boolean {
  return c === "lime" || c === "green";
}

/** 힘 빠짐 색 (초록·갈색). */
export function sqzFading(c: SqzColor): boolean {
  return c === "green" || c === "maroon";
}

/** 압축 중이 아니고 힘 빠짐이 2봉째 이상 (몇 봉째인지 아직 없는 옛 데이터면 false). */
export function sqzFadeWarn(s: Pick<SqzState, "dot" | "color" | "color_run">): boolean {
  return s.dot !== "black" && sqzFading(s.color) && (s.color_run ?? 0) >= SQZ_FADE_WARN;
}

/** 필터가 보는 봉들 — '모두'면 일·주·월. */
export function sqzPickTfs(pick: SqzPick): SqzTf[] {
  return pick === "all" ? SQZ_TFS : [pick];
}

/** 정렬·오른쪽 숫자가 보는 봉 — '모두'면 주봉. */
export function sqzSortTf(pick: SqzPick): SqzTf {
  return pick === "all" ? "W" : pick;
}

function sqzOkTf(s: SqzState | null, phase: Filters["sqz"], dir: Filters["sqzDir"]): boolean {
  if (!s) return false;
  if (phase !== "all" && sqzPhase(s) !== phase) return false;
  if (dir !== "all" && s.color !== dir) return false;
  return true;
}

function sqzOk(row: ListRow, f: Filters): boolean {
  if (f.sqz === "all" && f.sqzDir === "all") return true;
  return sqzPickTfs(f.sqzTf).every((tf) => sqzOkTf(sqzState(row.info, tf), f.sqz, f.sqzDir));
}

/** 상태별 종목 수 (버튼 옆 개수) — '모두'면 세 봉이 다 그 상태인 종목만. */
export function sqzPhaseCounts(rows: ListRow[], pick: SqzPick): Record<SqzPhase, number> {
  const out: Record<SqzPhase, number> = { on: 0, fire: 0, off: 0 };
  const tfs = sqzPickTfs(pick);
  for (const r of rows) {
    for (const p of SQZ_PHASES) {
      if (tfs.every((tf) => sqzOkTf(sqzState(r.info, tf), p, "all"))) out[p] += 1;
    }
  }
  return out;
}

/** 방향별 종목 수 — '모두'면 세 봉 막대 색이 다 같은 종목만. */
export function sqzDirCounts(rows: ListRow[], pick: SqzPick): Record<SqzDir, number> {
  const out: Record<SqzDir, number> = { lime: 0, green: 0, red: 0, maroon: 0 };
  const tfs = sqzPickTfs(pick);
  for (const r of rows) {
    for (const d of SQZ_DIRS) {
      if (tfs.every((tf) => sqzOkTf(sqzState(r.info, tf), "all", d))) out[d] += 1;
    }
  }
  return out;
}

export function isSqzSort(key: SortKey): boolean {
  return key === "sqz_run" || key === "sqz_mom" || key === "sqz_fade";
}

/** SQZ 필터나 정렬을 쓰는 중이면 목록 배지를 모든 종목에 (방향을 보려고). 아니면 압축 중·발사만. */
export function sqzInUse(f: Filters, sort: SortKey): boolean {
  return f.sqz !== "all" || f.sqzDir !== "all" || isSqzSort(sort);
}

/**
 * 패턴 필터 · 개수가 보는 봉 — '모두' = 일·주·월 어디든. 같은 이름이라도 봉마다 뜻이 달라서 (차트반전 · 이중바닥 등) 봉별로 고를 수 있게 (2026-10-27).
 * 크로스 봉도 같은 고르기 (2026-10-28, 따로 고름 — 예: 주봉 이중바닥 + 일봉 골든 임박).
 */
export type PatternTf = "all" | "daily" | "weekly" | "monthly";
export const PATTERN_TFS: PatternTf[] = ["all", "daily", "weekly", "monthly"];

/** 시가총액 하한 (2026-11-10) — 위 막대 '시총'. 캐나다 목록은 그 통화(C$) 숫자 그대로. */
export type McapMin = "2b" | "10b";
export const MCAP_MINS: McapMin[] = ["2b", "10b"];
export const MCAP_MIN: Record<McapMin, number> = { "2b": 2e9, "10b": 10e9 };
/** 거래량 급증 — 오늘 거래량 ÷ 20일 평균(vol_ratio)이 이 배수 이상 (오늘 탭 '거래량 급증'과 같은 숫자). */
export const VOL_SPIKE = 2;

export type Filters = {
  market: "all" | "sp500" | "nasdaq" | "extra" | "tsx" | "tsxv";
  mcap: "all" | McapMin; // 시가총액 하한 (2026-11-10)
  vol: "all" | "spike"; // 거래량 평소 2배 이상 (2026-11-10)
  heldOnly: boolean;
  /** 헬스체크 등급 (2026-11-25 — 예전 aOnly 'A 이상만' 하나에서 넷으로): A 이상 · B 이상 · D·F · 자료 부족 */
  health: "all" | HealthPick;
  /** 재무 조건 = 헬스체크 8개 항목 (2026-11-25) — 고른 항목 키를 쉼표로 ("" = 없음), 모두 통과한 종목만 */
  fin: string;
  strategy: string; // "all" 또는 전략 이름
  cross: CrossFilter;
  crossTf: PatternTf; // 크로스 필터 · 개수가 보는 봉 (기본 모두)
  insider: "all" | InsiderFilter;
  congress: "all" | CongressFilter; // 국회의원 거래 신고 90일 (2026-11-06, 하원 PTR — 미국 종목에만 표시가 있다)
  pattern: string; // "all" 또는 패턴 이름
  patternTf: PatternTf; // 패턴 필터 · 개수가 보는 봉 (기본 모두)
  sqzTf: SqzPick; // SQZ 필터·목록 배지가 보는 봉 (기본 주봉 · '모두' = 일·주·월 셋 다, 정렬은 주봉)
  sqz: "all" | SqzPhase; // 상태 (점)
  sqzDir: "all" | SqzDir; // 방향 (막대 색)
  isb: IsbFilter; // ISB 차트 라벨 필터 (BUY·REV · ◇ BOTTOM · ◆ TOP · EXIT)
  isbTf: IsbPick; // ISB 차트 라벨 필터가 보는 봉 (2026-11-12, 기본 모두 = 일·주·월 중 더 최근)
  cycle: "all" | StockCycle; // 경기순환 · 경기방어 (2026-10-29)
  region: "all" | StockRegion; // 내수 · 글로벌 매출
  hl52: "all" | HighLow; // 52주 신고가 · 신저가 (2026-11-04, 전체분석에만 표시가 있다)
  /** 빠른 보기에서 고른 카드 (2026-11-10) — QUICK_VIEWS 순서로 쉼표로 이은 키 ("" = 없음). 다른 필터 칸과 따로 걸린다 */
  quick: string;
  /** 빠른 보기를 여러 개 골랐을 때 — and = 모두 만족 (좁히기) · or = 하나라도 (넓히기) */
  quickMode: QuickMode;
  q: string;
};

export const EMPTY_FILTERS: Filters = {
  market: "all", mcap: "all", vol: "all", heldOnly: false, health: "all", fin: "", strategy: "all", cross: "all", crossTf: "all",
  insider: "all", congress: "all", pattern: "all", patternTf: "all", sqzTf: "W", sqz: "all", sqzDir: "all", isb: "all", isbTf: "any",
  cycle: "all", region: "all", hl52: "all", quick: "", quickMode: "and", q: "",
};

/* ── 빠른 보기 (2026-11-10) — 자주 쓰는 필터 묶음 카드. 여러 개를 같이 고를 수 있다 ───────────────────
   '전략'이 아니라 필터 묶음일 뿐 — 이름도 조건 그대로 (골든크로스 · SQZ · 내부자 조건은 백테스트에서 시장보다 낫지 않았다).
   모두 만족(and, 기본) = 카드가 자기 조건을 위 막대 · 고급 필터 칸에 그대로 건다 → 고급 필터에 눌린 버튼으로 보이고, 거꾸로 그 버튼들을
   직접 눌러도 카드가 켜진다 (카드 켜짐 = 그 조건이 지금 다 걸려 있음, quickMatch).
   하나라도(or) = 칸으로는 '또는'을 못 나타내서 따로 걸린다 (filters.quick, quickHit) — 고급 필터에는 점선 버튼으로 표시. */
export type QuickMode = "and" | "or";
export type QuickKey = "golden" | "fire" | "quality" | "insider" | "volume" | "high52" | "bottom";
export type QuickView = { key: QuickKey; filters: Partial<Filters> };
export const QUICK_VIEWS: QuickView[] = [
  { key: "golden", filters: { cross: "golden", crossTf: "all" } },
  { key: "fire", filters: { sqzTf: "W", sqz: "fire", sqzDir: "lime" } },
  { key: "quality", filters: { health: "a", pattern: "정배열(완전)", patternTf: "all" } },
  { key: "insider", filters: { insider: "cluster" } },
  { key: "volume", filters: { vol: "spike" } },
  { key: "high52", filters: { hl52: "high" } },
  { key: "bottom", filters: { strategy: "바닥반등" } },
];

const QUICK_ORDER = QUICK_VIEWS.map((v) => v.key);
const QUICK_BY_KEY = new Map(QUICK_VIEWS.map((v) => [v.key, v] as const));

/** filters.quick 글자 → 고른 카드 키 (모르는 키는 버린다). */
export function quickKeys(s: string): QuickKey[] {
  if (!s) return [];
  const set = new Set(s.split(","));
  return QUICK_ORDER.filter((k) => set.has(k));
}

/** 카드 키들 → filters.quick 글자 (늘 같은 순서라 같은 고르기면 같은 글자). */
export function quickJoin(keys: QuickKey[]): string {
  const set = new Set(keys);
  return QUICK_ORDER.filter((k) => set.has(k)).join(",");
}

/** 이 종목이 그 카드 조건에 맞나 — 그 묶음만 빈 필터에 얹어서 (고급 필터에서 고른 봉 · 패턴과 상관없이 늘 같은 뜻). */
export function quickHit(row: ListRow, key: QuickKey): boolean {
  const v = QUICK_BY_KEY.get(key);
  return v ? passes(row, { ...EMPTY_FILTERS, ...v.filters }) : false;
}

export function sameFilters(a: Filters, b: Filters): boolean {
  return (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).every((k) => a[k] === b[k]);
}

/** 그 카드 조건이 지금 칸에 다 걸려 있나 (모두 만족일 때 카드 켜짐). */
export function quickMatch(f: Filters, v: QuickView): boolean {
  return (Object.keys(v.filters) as (keyof Filters)[]).every((k) => f[k] === v.filters[k]);
}

/** 그 카드가 건 칸만 빈 값으로 (모두 만족에서 카드를 끌 때). */
export function withoutQuick(f: Filters, v: QuickView): Filters {
  const out: Filters = { ...f };
  for (const k of Object.keys(v.filters) as (keyof Filters)[]) (out as Record<keyof Filters, unknown>)[k] = EMPTY_FILTERS[k];
  return out;
}

/** 모두 만족인데 따로 걸린 카드(filters.quick)가 남아 있으면 칸으로 옮긴다 — 예전에 저장한 내 조합 · 모드 바꾸기. */
export function normalizeQuick(f: Filters): Filters {
  if (f.quickMode !== "and" || !f.quick) return f;
  let out: Filters = { ...f, quick: "" };
  for (const k of quickKeys(f.quick)) {
    const v = QUICK_BY_KEY.get(k);
    if (v) out = { ...out, ...v.filters };
  }
  return out;
}

/**
 * 켜진 필터 칩 (2026-11-10) — 패널을 접어도 무엇이 걸렸는지 보이고 하나씩 끌 수 있게. 봉 고르기(crossTf · patternTf · sqzTf)는
 * 따로 칩을 만들지 않고 그 필터 칩 이름에 붙인다. 시장은 위 막대에 늘 보이고 검색은 검색칸에 보여서 뺀다.
 */
export const CHIP_KEYS: (keyof Filters)[] = [
  "mcap", "health", "fin", "heldOnly", "strategy", "cycle", "region", "hl52", "vol", "insider", "congress", "cross", "isb", "sqz", "sqzDir", "pattern",
];

export function activeChips(f: Filters): (keyof Filters)[] {
  return CHIP_KEYS.filter((k) => f[k] !== EMPTY_FILTERS[k]);
}

/** 시총 버튼 옆 개수 · 시총 숫자가 있는 종목이 하나라도 있나 (없으면 버튼을 숨긴다). */
export function mcapCounts(rows: ListRow[]): Record<McapMin, number> & { any: number } {
  const out = { "2b": 0, "10b": 0, any: 0 };
  for (const r of rows) {
    const m = r.info?.fundamentals?.market_cap;
    if (m == null || !Number.isFinite(m)) continue;
    out.any += 1;
    for (const k of MCAP_MINS) if (m >= MCAP_MIN[k]) out[k] += 1;
  }
  return out;
}

/** 거래량 급증 버튼 옆 개수. */
export function volSpikeCount(rows: ListRow[]): number {
  return rows.filter((r) => (r.info?.vol_ratio ?? 0) >= VOL_SPIKE).length;
}

/** 헬스체크 등급 버튼 옆 개수 (B 이상은 A 도 센다). */
export function healthPickCounts(rows: ListRow[]): Record<HealthPick, number> {
  const out: Record<HealthPick, number> = { a: 0, b: 0, df: 0, na: 0 };
  for (const r of rows) for (const p of HEALTH_PICKS) if (healthPickOk(r.info, r.ticker, p)) out[p] += 1;
  return out;
}

/**
 * 예전에 저장한 내 조합 (2026-11-25 전) — aOnly: true 는 헬스체크 'A 이상'으로 옮긴다.
 */
export function upgradeFilters(p: Partial<Filters> & { aOnly?: boolean }): Partial<Filters> {
  if (!("aOnly" in p)) return p;
  const { aOnly, ...rest } = p;
  return aOnly ? { ...rest, health: "a" } : rest;
}

/**
 * 다른 화면에서 고른 채로 여는 필터 · 정렬 (섹터 지도 4칸 → 전체분석 ?cycle=&region=&s=,
 * 오늘 탭 52주 신고가 · 신저가 숫자 → ?hl=).
 */
export type ListPreset = { filters?: Partial<Filters>; sort?: SortKey };

/**
 * 주소의 ?cycle=cyclical&region=domestic&hl=high&s=marketcap&x=tsx — 아는 값만, 하나도 없으면 undefined.
 * x = 캐나다 탭 거래소 버튼 (TSX · TSXV, 2026-11-06 — 오늘 탭 캐나다 신고가 · 신저가 숫자는 TSX 만 센다).
 */
export function presetFromParams(sp: { cycle?: string; region?: string; hl?: string; s?: string; x?: string }): ListPreset | undefined {
  const filters: Partial<Filters> = {};
  if (sp.cycle === "cyclical" || sp.cycle === "defensive") filters.cycle = sp.cycle;
  if (sp.region === "domestic" || sp.region === "global") filters.region = sp.region;
  if (sp.hl === "high" || sp.hl === "low") filters.hl52 = sp.hl;
  if (sp.x === "tsx" || sp.x === "tsxv") filters.market = sp.x;
  const sort = SORT_KEYS.find((k) => k === sp.s);
  return Object.keys(filters).length || sort ? { filters, sort } : undefined;
}

/** 52주 신고가 · 신저가 — 목록 행의 new_high / new_low (Project_1 market_summary.price_stats, 오늘 탭 숫자와 같은 표시). */
export type HighLow = "high" | "low";

/**
 * 오늘 탭 '시장 한눈에'의 52주 신고가 · 신저가 숫자 → 전체분석 S&P 500 탭 (숫자도 S&P 500 만 센다) + 그 필터 · 시가총액 순.
 * 캐나다(2026-11-06)는 캐나다 탭의 TSX 버튼 — 숫자는 TSX 시총 C$1B 이상만 세고, 목록은 TSX 전체를 시총 큰 순으로 (작은 종목이 뒤에 더 붙는다).
 */
export function highLowHref(kind: HighLow, market: "us" | "ca" = "us"): string {
  return market === "ca"
    ? `/quant/universe?m=ca&x=tsx&hl=${kind}&s=marketcap`
    : `/quant/universe?m=sp500&hl=${kind}&s=marketcap`;
}

/** 이 행에 52주 신고가 · 신저가 표시가 실렸나 (예전 전체분석 · dashboard 종목은 없음). */
export function hasHighLowFlag(row: ListRow): boolean {
  return row.info?.new_high != null || row.info?.new_low != null;
}

/** 52주 버튼 옆 개수. */
export function highLowCounts(rows: ListRow[]): Record<HighLow, number> {
  const out = { high: 0, low: 0 };
  for (const r of rows) {
    if (r.info?.new_high) out.high += 1;
    if (r.info?.new_low) out.low += 1;
  }
  return out;
}

/** 크로스는 '크로스' 필터가 따로 있어서 패턴 목록에서는 뺀다. */
const CROSS_PATTERNS = new Set(["골든크로스", "골든크로스임박", "데드크로스", "데드크로스임박"]);

export function allPatterns(info: TickerInfo | null, tf: PatternTf = "all"): string[] {
  if (!info) return [];
  if (tf !== "all") return info.patterns[tf];
  return [...info.patterns.daily, ...info.patterns.weekly, ...info.patterns.monthly];
}

/** 차트 카드에 붙일 크로스 표시 — 봉마다 패턴 이름 + 이동평균 간격. */
export type CrossMark = { kind: "golden" | "golden_soon" | "dead" | "dead_soon"; tf: "daily" | "weekly" | "monthly"; gap: number | null };
export type CrossKind = CrossMark["kind"];
export type BarTf = CrossMark["tf"];

export function crossMarks(info: TickerInfo | null): CrossMark[] {
  if (!info) return [];
  const out: CrossMark[] = [];
  for (const tf of ["daily", "weekly", "monthly"] as const) {
    const pats = info.patterns[tf];
    const gap = info.ma_gap?.[tf] ?? null;
    if (pats.includes("골든크로스임박")) out.push({ kind: "golden_soon", tf, gap });
    else if (pats.includes("골든크로스")) out.push({ kind: "golden", tf, gap });
    if (pats.includes("데드크로스임박")) out.push({ kind: "dead_soon", tf, gap });
    else if (pats.includes("데드크로스")) out.push({ kind: "dead", tf, gap });
  }
  return out;
}

/** 교차 패턴 이름 → 종류. */
export const CROSS_KIND: Record<string, CrossKind> = {
  골든크로스: "golden", 골든크로스임박: "golden_soon", 데드크로스: "dead", 데드크로스임박: "dead_soon",
};

/** 예고 — 진행 중인 주·월봉이 지금 가격으로 끝나면 바뀌는 교차 라벨. 끝난 봉 라벨(crossMarks) · 필터 · 점수와 따로. */
export type PreviewMark = { kind: CrossMark["kind"]; tf: "weekly" | "monthly" };

export function previewMarks(info: TickerInfo | null): PreviewMark[] {
  const out: PreviewMark[] = [];
  for (const tf of ["weekly", "monthly"] as const) {
    const kind = CROSS_KIND[info?.preview?.[tf] ?? ""];
    if (kind) out.push({ kind, tf });
  }
  return out;
}

/** 크로스 필터 — 봉을 고르면 그 봉에 걸린 것만 (PT 골든크로스는 걸린 봉에 그 봉이 있는 것). */
function crossOk(row: ListRow, f: CrossFilter, tf: PatternTf): boolean {
  if (f === "all") return true;
  const onTf = (x: { tf: BarTf }) => tf === "all" || x.tf === tf;
  if (f === "pt") {
    const g = row.info?.golden;
    return Boolean(g) && (tf === "all" || g!.timeframes.some(onTf));
  }
  return crossMarks(row.info).some((m) => m.kind === f && onTf(m));
}

export const CROSS_FILTERS: Exclude<CrossFilter, "all">[] = ["pt", "golden_soon", "golden", "dead_soon", "dead"];

/** 크로스 버튼 옆 개수 — tf 봉에서만 센다 (기본 모두). */
export function crossCounts(rows: ListRow[], tf: PatternTf): Record<Exclude<CrossFilter, "all">, number> {
  const out = { pt: 0, golden_soon: 0, golden: 0, dead_soon: 0, dead: 0 };
  for (const r of rows) {
    for (const k of CROSS_FILTERS) if (crossOk(r, k, tf)) out[k] += 1;
  }
  return out;
}

/** 내부자 필터 — 시트·이메일 '내부자(90일)' 칸의 세 가지 그대로 (서로 겹치지 않음). */
export type InsiderFilter = "cluster" | "buy" | "sell";
const INSIDER_SIGNAL = { cluster: "cluster_buy", buy: "buy", sell: "sell" } as const;

function insiderOk(row: ListRow, f: Filters["insider"]): boolean {
  if (f === "all") return true;
  return row.info?.insider?.signal === INSIDER_SIGNAL[f];
}

/** 내부자 신호별 종목 수 (버튼 옆 개수). */
export function insiderCounts(rows: ListRow[]): Record<InsiderFilter, number> {
  const out: Record<InsiderFilter, number> = { cluster: 0, buy: 0, sell: 0 };
  for (const r of rows) {
    const s = r.info?.insider?.signal;
    if (s === "cluster_buy") out.cluster += 1;
    else if (s === "buy") out.buy += 1;
    else if (s === "sell") out.sell += 1;
  }
  return out;
}

/**
 * 국회의원 거래 필터 (2026-11-06) — 90일 안 신고. 매수 · 매도는 겹칠 수 있다 (같은 종목을 다른 의원이 사고 팔기도).
 * leader = 당 지도부 의원의 거래가 있는 종목.
 */
export type CongressFilter = "buy" | "sell" | "leader";

function congressOk(row: ListRow, f: Filters["congress"]): boolean {
  if (f === "all") return true;
  const c = row.info?.congress;
  if (!c) return false;
  return f === "buy" ? c.buys > 0 : f === "sell" ? c.sells > 0 : c.leader;
}

/** 국회의원 거래 버튼 옆 개수. */
export function congressCounts(rows: ListRow[]): Record<CongressFilter, number> {
  const out: Record<CongressFilter, number> = { buy: 0, sell: 0, leader: 0 };
  for (const r of rows) {
    const c = r.info?.congress;
    if (!c) continue;
    if (c.buys > 0) out.buy += 1;
    if (c.sells > 0) out.sell += 1;
    if (c.leader) out.leader += 1;
  }
  return out;
}

/** 검색: 티커가 그 글자로 시작하거나 회사 이름이 그 글자로 시작 (대소문자 무시). */
export function matchesQuery(row: ListRow, q: string): boolean {
  const s = q.trim().toUpperCase();
  if (!s) return true;
  return row.ticker.toUpperCase().startsWith(s) || (row.info?.company ?? "").toUpperCase().startsWith(s);
}

/** except 에 적은 필터 하나는 빼고 검사 (패턴 버튼 옆 개수 세기용). */
export function passes(row: ListRow, f: Filters, except?: keyof Filters): boolean {
  const on = (k: keyof Filters) => k !== except;
  if (on("market") && f.market !== "all" && row.market !== f.market) return false;
  if (on("mcap") && f.mcap !== "all" && !((row.info?.fundamentals?.market_cap ?? -1) >= MCAP_MIN[f.mcap])) return false;
  if (on("vol") && f.vol !== "all" && !((row.info?.vol_ratio ?? 0) >= VOL_SPIKE)) return false;
  if (on("heldOnly") && f.heldOnly && !row.held) return false;
  if (on("health") && f.health !== "all" && !healthPickOk(row.info, row.ticker, f.health)) return false;
  if (on("fin") && f.fin && !finOk(row.info, finKeys(f.fin))) return false;
  if (on("strategy") && f.strategy !== "all" && row.info?.strategy !== f.strategy) return false;
  if (on("cross") && !crossOk(row, f.cross, f.crossTf)) return false;
  if (on("isb") && f.isb !== "all" && !isbLatest(row.info, f.isb, f.isbTf)) return false;
  if (on("insider") && !insiderOk(row, f.insider)) return false;
  if (on("congress") && !congressOk(row, f.congress)) return false;
  if (on("pattern") && f.pattern !== "all" && !allPatterns(row.info, f.patternTf).includes(f.pattern)) return false;
  // 상태 버튼 개수를 셀 때는 상태만, 방향 버튼 개수를 셀 때는 방향만 뺀다
  if (!sqzOk(row, { ...f, sqz: on("sqz") ? f.sqz : "all", sqzDir: on("sqzDir") ? f.sqzDir : "all" })) return false;
  if (on("cycle") && f.cycle !== "all" && row.info?.style?.cycle !== f.cycle) return false;
  if (on("region") && f.region !== "all" && row.info?.style?.region !== f.region) return false;
  if (on("hl52") && f.hl52 !== "all" && !(f.hl52 === "high" ? row.info?.new_high : row.info?.new_low)) return false;
  // 빠른 보기 — 고른 카드를 모두 만족 / 하나라도 (카드 조건은 quickHit, 그 안의 passes 는 quick 이 빈 필터라 다시 오지 않는다)
  if (on("quick") && f.quick) {
    const keys = quickKeys(f.quick);
    const hit = (k: QuickKey) => quickHit(row, k);
    if (keys.length && !(f.quickMode === "or" ? keys.some(hit) : keys.every(hit))) return false;
  }
  if (on("q") && !matchesQuery(row, f.q)) return false;
  return true;
}

/** 경기 성격 · 매출 지역 버튼 옆 개수. any = 성격 데이터가 있는 종목이 하나라도 있나 (없으면 버튼을 숨긴다). */
export function styleCounts(rows: ListRow[]): Record<StockCycle | StockRegion, number> & { any: number } {
  const out = { cyclical: 0, defensive: 0, domestic: 0, global: 0, any: 0 };
  for (const r of rows) {
    const s = r.info?.style;
    if (!s) continue;
    out.any += 1;
    if (s.cycle) out[s.cycle] += 1;
    if (s.region) out[s.region] += 1;
  }
  return out;
}

function sortValue(row: ListRow, key: SortKey, sqzTf: SqzTf): number | string | null {
  const i = row.info;
  switch (key) {
    case "default":
      return row.order;
    case "score":
      return i?.score ?? null;
    case "health":
      return i?.health?.score ?? null;
    case "volume":
      return i?.vol_ratio ?? null;
    case "insider":
      return i?.insider?.signal ? (i.insider.net_value ?? 0) : null;
    case "golden":
      return i?.golden ? -i.golden.rank : null; // 목록 맨 위(0)가 가장 큰 값
    case "sqz_run": {
      // 압축(검은 십자)이 몇 봉째 · 발사된 종목은 발사 전 압축 봉 수 (오래 눌렸다 터진 것부터) · 둘 다 아니면 0
      // — 값이 아예 없는 종목만 맨 뒤
      const s = sqzState(i, sqzTf);
      if (!s) return null;
      const p = sqzPhase(s);
      return p === "on" ? s.run : p === "fire" && s.fire ? s.fire.run : 0;
    }
    case "sqz_mom":
      return sqzState(i, sqzTf)?.val_pct ?? null;
    case "sqz_fade": {
      // 힘 빠짐(초록·갈색)이 몇 봉째 — 힘 빠짐이 아니거나 아직 숫자가 없으면 맨 뒤
      const s = sqzState(i, sqzTf);
      return s && sqzFading(s.color) && s.color_run != null ? s.color_run : null;
    }
    case "rsi":
      return i?.rsi ?? null;
    case "ret5":
      return i?.ret_5d ?? null;
    case "ret20":
      return i?.ret_20d ?? null;
    case "pos52":
      return i?.position_52w ?? null;
    case "season":
      return seasonSortValue(i);
    case "revenue":
      return i?.fundamentals?.revenue_growth ?? null;
    case "earnings":
      return i?.days_to_earnings != null && i.days_to_earnings >= 0 ? i.days_to_earnings : null;
    case "marketcap":
      return i?.fundamentals?.market_cap ?? null;
    case "dividend":
      return dividendOf(i?.fundamentals).y;
    case "ticker":
      return row.ticker;
  }
}

/** 값이 없는 종목은 방향과 상관없이 맨 뒤, 같으면 기본 순서. 기본 정렬 + 차트 라벨 필터면 최근 라벨 날짜 순. */
export function sortRows(rows: ListRow[], key: SortKey, dir: "desc" | "asc", sqzTf: SqzTf = "W",
  isb: IsbFilter = "all", isbTf: IsbPick = "any"): ListRow[] {
  if (key === "default" && isb !== "all") {
    return [...rows].sort((a, b) => {
      const ma = isbLatest(a.info, isb, isbTf);
      const mb = isbLatest(b.info, isb, isbTf);
      if (!ma && !mb) return a.order - b.order;
      if (!ma) return 1;
      if (!mb) return -1;
      return Date.parse(mb.date) - Date.parse(ma.date) || a.order - b.order;
    });
  }
  const sign = dir === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const va = sortValue(a, key, sqzTf);
    const vb = sortValue(b, key, sqzTf);
    if (va == null && vb == null) return a.order - b.order;
    if (va == null) return 1;
    if (vb == null) return -1;
    const c = typeof va === "string" ? va.localeCompare(String(vb)) : va - (vb as number);
    return c !== 0 ? sign * c : a.order - b.order;
  });
}

/**
 * 패턴이 가리키는 방향 — Project_1 docs/patterns_reference.md 의 '신호' 칸 그대로.
 * 차트반전은 하락 추세 뒤 위로 돌아설 때만 잡는 패턴이라 상승 (screener/patterns.py detect_chart_reversal).
 */
const PATTERN_TREND: Record<string, "up" | "down"> = {
  골든크로스: "up", 골든크로스임박: "up", "정배열(완전)": "up", "정배열(눌림목)": "up", "정배열(형성중)": "up",
  이중바닥: "up", 역헤드앤숄더: "up", 컵앤핸들: "up", 상승삼각형: "up", 하락쐐기: "up", 강세잉걸핑: "up", 모닝스타: "up",
  차트반전: "up",
  데드크로스: "down", 데드크로스임박: "down", 이중천장: "down", 헤드앤숄더: "down", 하락삼각형: "down", 상승쐐기: "down",
  약세잉걸핑: "down", 이브닝스타: "down",
};

/** 상승(▲) · 하락(▼) · 중립(도지·대칭삼각형처럼 방향을 안 정하는 것). */
export function patternTrend(name: string): "up" | "down" | "neutral" {
  return PATTERN_TREND[name] ?? "neutral";
}

/** 패턴 이름별 종목 수 (크로스 제외, 많은 순) — tf 봉에서만 센다 (기본 모두). */
export function patternCounts(rows: ListRow[], tf: PatternTf = "all"): [string, number][] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    for (const p of new Set(allPatterns(r.info, tf))) {
      if (!CROSS_PATTERNS.has(p)) counts.set(p, (counts.get(p) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
