// 종목 상세 '계절성' 카드 계산 (2026-12-03, 화면 없음 · 순수 함수) — Project_1 web_export/seasonality.py 가 보낸
// 월 수익률(bp = 0.01%)로 기간(3 · 5 · 10 · 20년 · 전체) × 기준(수익률 · SPY/TSX 대비)마다 다시 센다.
// 기간 = 올해를 뺀 완성된 해 (10년이면 2016–2025). 올해는 평균에 넣지 않고 '올해' 줄 · 점 · 선으로 따로 보인다.
// 우연 범위 = 계절성이 전혀 없을 때 '같은 달 n번의 평균'이 90% 확률로 들어올 범위 (모든 달을 합친 평균 ± 1.645 × 표준편차 ÷ √n).

import type { SeasonBlock, SeasonSeries } from "./types";

export type SeasonPeriod = 3 | 5 | 10 | 20 | "all";
export const SEASON_PERIODS: SeasonPeriod[] = [3, 5, 10, 20, "all"];
export type SeasonBasis = "raw" | "ex";

/** 해 → 1~12월 (소수 수익률, 빈 달 null). */
export type YearGrid = Map<number, (number | null)[]>;

export type MonthStat = {
  m: number; // 0~11
  n: number;
  avg: number;
  med: number;
  wins: number;
  best: [number, number]; // [해, 값]
  worst: [number, number];
  /** 수익률 기준이면 같은 해들의 비교 기준 평균, 기준 대비면 종목 자체 평균 */
  other: number | null;
  /** 우연 범위 위 · 아래 · 안 (해가 2번 미만이면 null) */
  flag: "hi" | "lo" | "in" | null;
};

export type PathPoint = { k: number; v: number; partial?: boolean };

export type SeasonView = {
  years: number[]; // 기간 안 해, 새 해 먼저
  stats: (MonthStat | null)[]; // 12칸 (그 달 자료가 없으면 null)
  band: { lo: number; hi: number; mu: number } | null;
  path: { n: number; span: [number, number]; mean: number[]; p25: number[]; p75: number[] } | null;
  cur: PathPoint[] | null; // 올해 누적 (완성된 달 + 이번 달 지금까지)
  mtd: number | null; // 이번 달 지금까지 (기준 대비면 차이)
  val: (y: number, m: number) => number | null;
  annual: (y: number) => number | null; // 1~12월 복리 (올해는 지금까지)
};

/** 계절성 한 줄 요약 재료 (lib/i18n season.read). */
export type SeasonRead = {
  t: string;
  span: string;
  ex: boolean;
  b: string;
  best: { m: string; avg: string; w: number; n: number };
  worst: { m: string; avg: string };
  cur: { m: string; avg: string; w: number; n: number } | null;
  sig: { m: string; hi: boolean }[];
};

const Z90 = 1.645;

export function toGrid(s: SeasonSeries | null | undefined): YearGrid {
  const g: YearGrid = new Map();
  if (!s || !/^\d{4}-\d{2}$/.test(s.st) || !Array.isArray(s.r)) return g;
  const y0 = Number(s.st.slice(0, 4));
  const m0 = Number(s.st.slice(5, 7)) - 1;
  s.r.forEach((v, i) => {
    const k = m0 + i;
    const y = y0 + Math.floor(k / 12);
    if (!g.has(y)) g.set(y, Array<number | null>(12).fill(null));
    if (typeof v === "number" && Number.isFinite(v)) g.get(y)![k % 12] = v / 10000;
  });
  return g;
}

/** 이번 달 (해 · 0~11) + 그 달이 얼마나 지났나 (기준일 ÷ 그 달 날 수 — 올해 선의 마지막 점 자리). 기준일이 없으면
 * 마지막 완성된 달의 다음 달 · 반쯤. */
export function currentYm(block: SeasonBlock): { y: number; m: number; frac: number } {
  if (block.asof && /^\d{4}-\d{2}-\d{2}/.test(block.asof)) {
    const y = Number(block.asof.slice(0, 4));
    const m = Number(block.asof.slice(5, 7)) - 1;
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return { y, m, frac: Math.min(1, Math.max(0.05, Number(block.asof.slice(8, 10)) / days)) };
  }
  const k = Number(block.st.slice(5, 7)) - 1 + block.r.length;
  return { y: Number(block.st.slice(0, 4)) + Math.floor(k / 12), m: k % 12, frac: 0.5 };
}

/** 올해 바로 전 해부터 거꾸로 12달이 다 있는 해 수 — 기간 버튼(3 · 5 · 10 · 20년)을 켤지. */
export function fullYears(g: YearGrid, curY: number): number {
  let n = 0;
  for (let y = curY - 1; g.get(y)?.every((v) => v != null); y--) n++;
  return n;
}

/** 자료가 있는 해 중 가장 이른 해. */
export function firstYear(g: YearGrid): number | null {
  let lo: number | null = null;
  for (const [y, row] of g) if (row.some((v) => v != null) && (lo == null || y < lo)) lo = y;
  return lo;
}

/** 처음 고를 기간 — 10년이 되면 10년, 아니면 되는 것 중 가장 긴 것, 다 안 되면 전체. */
export function defaultPeriod(full: number): SeasonPeriod {
  return ([10, 5, 3] as const).find((p) => full >= p) ?? "all";
}

const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

function quantile(a: number[], q: number): number {
  const s = [...a].sort((x, y) => x - y);
  const p = (s.length - 1) * q;
  const i = Math.floor(p);
  return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i);
}

function sd(a: number[]): number | null {
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
}

/** 12달 복리 누적 경로 (0 → 12달, 퍼센트가 아니라 소수). 빈 달이 있으면 null. */
function cumPath(row: (number | null)[] | undefined): number[] | null {
  if (!row || row.some((v) => v == null)) return null;
  const out = [0];
  let c = 1;
  for (const v of row) {
    c *= 1 + (v as number);
    out.push(c - 1);
  }
  return out;
}

/**
 * 기간 · 기준 하나의 화면 재료. stock/bench = toGrid, cur = 이번 달 (currentYm).
 * mtdStock/mtdBench = 이번 달 지금까지 (소수). 기준 대비인데 비교 기준이 없으면 수익률로 센다 (화면이 버튼을 끈다).
 */
export function seasonView(stock: YearGrid, bench: YearGrid | null, cur: { y: number; m: number; frac: number }, period: SeasonPeriod,
  basis: SeasonBasis, mtdStock: number | null, mtdBench: number | null): SeasonView {
  const ex = basis === "ex" && bench != null;
  const val = (y: number, m: number): number | null => {
    const a = stock.get(y)?.[m];
    if (a == null) return null;
    if (!ex) return a;
    const b = bench!.get(y)?.[m];
    return b == null ? null : a - b;
  };
  const first = period === "all" ? (firstYear(stock) ?? cur.y) : cur.y - period;
  const years: number[] = [];
  for (let y = cur.y - 1; y >= first; y--) if (stock.has(y)) years.push(y);

  const pool: number[] = [];
  const stats = Array.from({ length: 12 }, (_, m): MonthStat | null => {
    const xs: [number, number][] = [];
    for (const y of years) {
      const v = val(y, m);
      if (v != null) xs.push([y, v]);
    }
    if (!xs.length) return null;
    const vs = xs.map((x) => x[1]);
    pool.push(...vs);
    let best = xs[0];
    let worst = xs[0];
    for (const x of xs) {
      if (x[1] > best[1]) best = x;
      if (x[1] < worst[1]) worst = x;
    }
    const other: number[] = [];
    for (const [y] of xs) {
      const o = ex ? stock.get(y)?.[m] : bench?.get(y)?.[m];
      if (o != null) other.push(o);
    }
    return { m, n: vs.length, avg: mean(vs), med: median(vs), wins: vs.filter((v) => v > 0).length, best, worst,
      other: other.length ? mean(other) : null, flag: null };
  });

  const mu = mean(pool);
  const s = sd(pool);
  const ns = stats.filter((x): x is MonthStat => x != null).map((x) => x.n);
  const nTyp = ns.length ? median(ns) : 0;
  const band = s != null && nTyp >= 2 ? { lo: mu - (Z90 * s) / Math.sqrt(nTyp), hi: mu + (Z90 * s) / Math.sqrt(nTyp), mu } : null;
  for (const x of stats) {
    if (!x || s == null || x.n < 2) continue;
    const h = (Z90 * s) / Math.sqrt(x.n);
    x.flag = x.avg > mu + h ? "hi" : x.avg < mu - h ? "lo" : "in";
  }

  // 한 해 흐름 — 12달이 다 있는 해만 (기준 대비면 종목 누적 − 기준 누적)
  const paths: number[][] = [];
  const pathYears: number[] = [];
  for (const y of years) {
    const p = cumPath(stock.get(y));
    if (!p) continue;
    if (ex) {
      const q = cumPath(bench!.get(y));
      if (!q) continue;
      paths.push(p.map((v, i) => v - q[i]));
    } else paths.push(p);
    pathYears.push(y);
  }
  const at = (k: number) => paths.map((p) => p[k]);
  const path = paths.length
    ? {
      n: paths.length,
      span: [Math.min(...pathYears), Math.max(...pathYears)] as [number, number],
      mean: Array.from({ length: 13 }, (_, k) => mean(at(k))),
      p25: Array.from({ length: 13 }, (_, k) => quantile(at(k), 0.25)),
      p75: Array.from({ length: 13 }, (_, k) => quantile(at(k), 0.75)),
    }
    : null;

  // 올해 — 완성된 달까지 + 이번 달 지금까지 (마지막 점은 그 달이 지난 비율 자리). 중간에 빈 달이 있으면 거기까지만
  const mtd = mtdStock == null ? null : ex ? (mtdBench == null ? null : mtdStock - mtdBench) : mtdStock;
  const pts: PathPoint[] = [{ k: 0, v: 0 }];
  {
    const a = stock.get(cur.y) ?? [];
    const b = bench?.get(cur.y) ?? [];
    let c = 1;
    let cb = 1;
    let ok = true;
    for (let m = 0; m < cur.m; m++) {
      const am = a[m];
      const bm = b[m];
      if (am == null || (ex && bm == null)) {
        ok = false;
        break;
      }
      c *= 1 + am;
      if (ex) cb *= 1 + (bm as number);
      pts.push({ k: m + 1, v: ex ? c - cb : c - 1 });
    }
    if (ok && mtdStock != null && (!ex || mtdBench != null)) {
      c *= 1 + mtdStock;
      if (ex) cb *= 1 + (mtdBench as number);
      pts.push({ k: cur.m + cur.frac, v: ex ? c - cb : c - 1, partial: true });
    }
  }
  const curPts = pts.length > 1 ? pts : null;

  const comp = (row: (number | null)[] | undefined, y: number, extra: number | null): number | null => {
    if (!row) return null;
    let c = 1;
    let n = 0;
    for (let m = 0; m < 12; m++) {
      if (y === cur.y && m >= cur.m) break;
      if (row[m] == null) return null;
      c *= 1 + (row[m] as number);
      n++;
    }
    if (extra != null) c *= 1 + extra;
    return n || extra != null ? c - 1 : null;
  };
  const annual = (y: number): number | null => {
    const sA = comp(stock.get(y), y, y === cur.y ? mtdStock : null);
    if (!ex) return sA;
    const sB = comp(bench!.get(y), y, y === cur.y ? mtdBench : null);
    return sA == null || sB == null ? null : sA - sB;
  };

  return { years, stats, band, path, cur: curPts, mtd, val, annual };
}

/** 깔끔한 눈금 (0 을 늘 넣는다) — 값 범위를 n칸 남짓으로. */
export function niceTicks(lo: number, hi: number, n = 5): { ticks: number[]; step: number } {
  let a0 = Math.min(lo, 0);
  let b0 = Math.max(hi, 0);
  if (b0 - a0 < 1e-9) {
    a0 -= 0.01;
    b0 += 0.01;
  }
  const raw = (b0 - a0) / (n - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = mag * ([1, 2, 2.5, 5, 10].find((s) => s * mag >= raw - 1e-12) ?? 10);
  const a = Math.floor(a0 / step + 1e-9) * step;
  const b = Math.ceil(b0 / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let v = a; v <= b + step * 1e-6; v += step) ticks.push(Number(v.toFixed(8)));
  return { ticks, step };
}

/** 연도별 표 색 범위 — 값 크기의 85번째 백분위를 깔끔한 수로 올림 (소수). */
export function heatClamp(values: number[], fallback = 0.05): number {
  const abs = values.filter((v) => Number.isFinite(v)).map(Math.abs);
  const x = abs.length ? quantile(abs, 0.85) : fallback;
  const steps = [0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 1, 1.5, 2];
  return steps.find((s) => s >= x) ?? 2;
}

/** 최근 실적 발표가 있었던 달 (0~11) — 분기 실적 EPS 날짜(최근 8번) 또는 실적 반응일. */
export function earnMonths(dates: (string | null | undefined)[]): number[] {
  const out = new Set<number>();
  for (const d of dates) if (d && /^\d{4}-\d{2}/.test(d)) out.add(Number(d.slice(5, 7)) - 1);
  return [...out].sort((a, b) => a - b);
}
