"use client";

import { useMemo, useState } from "react";
import { useT } from "./LangProvider";
import { useWidth } from "./useWidth";
import { fmtDate, pct, pp, tone } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import {
  currentYm,
  defaultPeriod,
  fullYears,
  heatClamp,
  niceTicks,
  SEASON_PERIODS,
  seasonView,
  toGrid,
  type MonthStat,
  type SeasonBasis,
  type SeasonPeriod,
  type SeasonView,
} from "@/lib/season";
import type { SeasonBlock, SeasonSeries } from "@/lib/types";

// 종목 상세 '계절성' (2026-12-03, Project_1 web_export/seasonality.py · 표시 전용) — 야후 Seasonality 처럼 '어느 달에 올랐고
// 어느 달에 내렸나'를 기간(3 · 5 · 10 · 20년 · 전체) × 기준(수익률 · SPY/TSX 대비)으로. 요약 한 줄 · 숫자 4칸 아래에 보기 셋을
// 고른다 — 월별 평균 막대(우연 범위 띠 · 오른 해 비율 · 실적 달) · 한 해 흐름(올해 vs 평년) · 연도별 표.
// 우연 범위를 같이 보이는 이유: 종목 하나의 같은 달 10번은 표본이 작아서 대부분 우연과 구분이 안 된다 (lib/season 참고).

type View = "bars" | "path" | "heat";
const VIEWS: View[] = ["bars", "path", "heat"];
const HEAT_ROWS = 11; // 연도별 표 — 올해 + 최근 10년 (더 길면 '모두 보기')

type Fmt = (v: number | null | undefined) => string;

function Key({ kind, color }: { kind: "rect" | "line" | "dot" | "band"; color?: string }) {
  return <i className={`ssn-key ssn-key--${kind}`} style={color ? { background: color } : undefined} aria-hidden="true" />;
}

/** 막대 — 기준선 쪽은 각지고 값 쪽 끝만 둥글게 (양수는 위, 음수는 아래). */
function barPath(x: number, w: number, y0: number, y1: number, r = 4): string {
  const h = Math.abs(y1 - y0);
  const rr = Math.min(r, h, w / 2);
  if (y1 <= y0) return `M${x},${y0}V${y1 + rr}Q${x},${y1} ${x + rr},${y1}H${x + w - rr}Q${x + w},${y1} ${x + w},${y1 + rr}V${y0}Z`;
  return `M${x},${y0}V${y1 - rr}Q${x},${y1} ${x + rr},${y1}H${x + w - rr}Q${x + w},${y1} ${x + w},${y1 - rr}V${y0}Z`;
}

/** 눈금 글자 — 소수 수익률 → '+5%' · '0%' · '−2.5%'. */
function tickText(v: number, step: number): string {
  if (Math.abs(v) < 1e-12) return "0%";
  return pct(v, step < 0.01 ? 1 : 0);
}

/** 말풍선 — 표시 자리 x(가운데) · y(아래 끝). 폭을 모르니 가장자리에서 반쯤 안쪽으로 민다. */
function Tip({ x, y, W, children }: { x: number; y: number; W: number; children: React.ReactNode }) {
  const left = Math.min(Math.max(x, Math.min(110, W / 2)), Math.max(W - 110, W / 2));
  return (
    <div className="ssn-tip" style={{ left, top: y }} role="status">
      {children}
    </div>
  );
}

function TipRow({ k, v, big, keyEl }: { k: string; v: string; big?: boolean; keyEl?: React.ReactNode }) {
  return (
    <span className="ssn-tip__row">
      <span className="ssn-tip__k">{keyEl}{k}</span>
      <b className={`num${big ? " ssn-tip__big" : ""}`}>{v}</b>
    </span>
  );
}

function flagBadge(S: Dict["season"], s: MonthStat | null | undefined, small = false) {
  if (!s?.flag) return null;
  const cls = s.flag === "hi" ? "sd-badge--good" : s.flag === "lo" ? "sd-badge--bad" : "sd-badge--mid";
  return <span className={`sd-badge ${cls}${small ? " sd-tile__badge" : ""}`}>{S.flag[s.flag]}</span>;
}

// ── 월별 평균 막대

function Bars({ ticker, v, curM, earn, ex, b, md, span, fmtV, S }: {
  ticker: string; v: SeasonView; curM: number; earn: number[]; ex: boolean; b: string; md: string; span: string; fmtV: Fmt;
  S: Dict["season"];
}) {
  const { ref, width: W } = useWidth<HTMLDivElement>(720, 280);
  const [hov, setHov] = useState<number | null>(null);
  const narrow = W < 520;
  const padL = narrow ? 44 : 58;
  const padR = 4;
  const padT = 10;
  const plotH = narrow ? 170 : 210;
  const rowH = 20;
  const rows = earn.length ? 3 : 2;
  const H = padT + plotH + 8 + rows * rowH + 2;
  const innerW = W - padL - padR;
  const slot = innerW / 12;
  const bw = Math.min(24, slot * 0.56);
  const avgs = v.stats.filter((s): s is MonthStat => s != null).map((s) => s.avg);
  const extra = [...(v.band ? [v.band.lo, v.band.hi] : []), ...(v.mtd != null ? [v.mtd] : [])];
  const { ticks, step } = niceTicks(Math.min(0, ...avgs, ...extra), Math.max(0, ...avgs, ...extra), narrow ? 4 : 5);
  const d0 = ticks[0];
  const d1 = ticks[ticks.length - 1];
  const Y = (x: number) => padT + ((d1 - x) / (d1 - d0 || 1)) * plotH;
  const X = (m: number) => padL + slot * m;
  const rowY = (i: number) => padT + plotH + 8 + rowH * i + 14;
  const colH = plotH + 12 + rows * rowH;
  const h = hov != null ? v.stats[hov] : null;
  const tipY = hov == null ? 0 : Math.min(h ? Y(Math.max(0, h.avg)) : padT, hov === curM && v.mtd != null ? Y(v.mtd) - 6 : Infinity);
  return (
    <div className="ssn-plot" ref={ref} onPointerLeave={(e) => e.pointerType === "mouse" && setHov(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={S.barsAria(ticker, span)}>
        <rect className="ssn-curcol" x={X(curM) + 1} y={padT - 6} width={slot - 2} height={colH} rx={8} />
        {ticks.map((tk) => (
          <g key={tk}>
            <line className={Math.abs(tk) < 1e-12 ? "ssn-zero" : "ssn-grid"} x1={padL} x2={W - padR} y1={Y(tk)} y2={Y(tk)} />
            <text className="ssn-ax" x={padL - 8} y={Y(tk) + 4} textAnchor="end">{tickText(tk, step)}</text>
          </g>
        ))}
        {v.band && (
          <rect className="ssn-band" x={padL} width={innerW} y={Y(v.band.hi)} height={Math.max(1, Y(v.band.lo) - Y(v.band.hi))} />
        )}
        {/* 폰 폭(한 달 칸 약 25px)에선 '%'를 칸마다 붙이면 글자가 붙어서 — 줄 이름에 한 번만 */}
        <text className="ssn-rowlab" x={padL - 8} y={rowY(1)} textAnchor="end">{S.rowWins(ex)}{narrow ? " %" : ""}</text>
        {earn.length > 0 && <text className="ssn-rowlab" x={padL - 8} y={rowY(2)} textAnchor="end">{S.rowEarn}</text>}
        {v.stats.map((s, m) => {
          const cx = X(m) + slot / 2;
          const y0 = Y(0);
          const y1 = s ? Y(s.avg) : y0;
          const wr = s ? s.wins / s.n : null;
          const ew = Math.min(slot - 6, 28);
          return (
            <g key={m} className={`ssn-slot${hov === m ? " ssn-slot--on" : ""}`} tabIndex={0} role="button"
              aria-label={s ? S.slotAria(S.mon(m), fmtV(s.avg), s.wins, s.n) : `${S.mon(m)} ${S.tip.none}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHov(m)} onClick={() => setHov(m)}
              onFocus={() => setHov(m)} onBlur={() => setHov(null)}>
              <rect className="ssn-slot__bg" x={X(m) + 1} y={padT - 6} width={slot - 2} height={colH} rx={8} />
              {s && (Math.abs(y1 - y0) >= 1
                ? <path className={s.avg >= 0 ? "ssn-bar ssn-bar--up" : "ssn-bar ssn-bar--down"} d={barPath(cx - bw / 2, bw, y0, y1)} />
                : <rect className={s.avg >= 0 ? "ssn-bar ssn-bar--up" : "ssn-bar ssn-bar--down"} x={cx - bw / 2} y={y0 - 1} width={bw} height={2} rx={1} />)}
              <text className={m === curM ? "ssn-mon ssn-mon--cur" : "ssn-mon"} x={cx} y={rowY(0)} textAnchor="middle">
                {narrow ? S.monTiny(m) : S.mon(m)}
              </text>
              {wr != null && (
                <text className={`ssn-wr${wr >= 0.7 ? " ssn-wr--hi" : wr <= 0.3 ? " ssn-wr--lo" : ""}`} x={cx} y={rowY(1)} textAnchor="middle">
                  {Math.round(wr * 100)}{narrow ? "" : "%"}
                </text>
              )}
              {earn.includes(m) && (
                <>
                  <rect className="ssn-earn__bg" x={cx - ew / 2} y={rowY(2) - 12} width={ew} height={16} rx={4} />
                  <text className="ssn-earn" x={cx} y={rowY(2)} textAnchor="middle">{narrow ? "E" : S.earnTag}</text>
                </>
              )}
            </g>
          );
        })}
        {v.mtd != null && <circle className="ssn-mtd" cx={X(curM) + slot / 2} cy={Y(v.mtd)} r={5} />}
      </svg>
      {hov != null && (
        <Tip x={X(hov) + slot / 2} y={tipY} W={W}>
          <span className="ssn-tip__h">{S.mon(hov)} <small>{span}</small></span>
          {h ? (
            <>
              <TipRow k={ex ? S.tip.avgEx(b) : S.tip.avg} v={fmtV(h.avg)} big />
              <TipRow k={S.tip.med} v={fmtV(h.med)} />
              <TipRow k={S.tip.wins(ex, b)} v={`${h.wins} / ${h.n}`} />
              <TipRow k={S.tip.best(h.best[0])} v={fmtV(h.best[1])} />
              <TipRow k={S.tip.worst(h.worst[0])} v={fmtV(h.worst[1])} />
              {h.other != null && <TipRow k={S.tip.other(ex, b, ticker)} v={pct(h.other)} />}
              {hov === curM && v.mtd != null && <TipRow k={S.tip.mtd(md)} v={fmtV(v.mtd)} keyEl={<Key kind="dot" />} />}
              {earn.includes(hov) && <span className="ssn-tip__note">{S.tip.earn}</span>}
              {flagBadge(S, h)}
            </>
          ) : (
            <span className="muted">{S.tip.none}</span>
          )}
        </Tip>
      )}
    </div>
  );
}

// ── 한 해 흐름 (1월 1일 = 0 누적 — 평년 평균 · 중간 50% · 올해)

function YearPath({ v, curM, curY, md, fmtV, S }: {
  v: SeasonView; curM: number; curY: number; md: string; fmtV: Fmt; S: Dict["season"];
}) {
  const { ref, width: W } = useWidth<HTMLDivElement>(720, 280);
  const [k, setK] = useState<number | null>(null);
  const p = v.path;
  const cur = v.cur;
  if (!p && !cur) return <p className="small muted ssn-empty">{S.path.none}</p>;
  const narrow = W < 520;
  const padL = narrow ? 44 : 58;
  const padR = 8;
  const padT = 10;
  const plotH = narrow ? 170 : 200;
  const axisH = 26;
  const H = padT + plotH + axisH;
  const innerW = W - padL - padR;
  const X = (x: number) => padL + (innerW * x) / 12;
  const all = [0, ...(p ? p.mean : []), ...(p && p.n >= 5 ? [...p.p25, ...p.p75] : []), ...(cur ? cur.map((q) => q.v) : [])];
  const { ticks, step } = niceTicks(Math.min(...all), Math.max(...all), narrow ? 4 : 5);
  const d0 = ticks[0];
  const d1 = ticks[ticks.length - 1];
  const Y = (x: number) => padT + ((d1 - x) / (d1 - d0 || 1)) * plotH;
  const line = (pts: { k: number; v: number }[]) => pts.map((q, i) => `${i ? "L" : "M"}${X(q.k).toFixed(1)},${Y(q.v).toFixed(1)}`).join("");
  const band = p && p.n >= 5
    ? line(p.p75.map((y, i) => ({ k: i, v: y }))) + p.p25.map((y, i) => ({ k: i, v: y })).reverse().map((q) => `L${X(q.k).toFixed(1)},${Y(q.v).toFixed(1)}`).join("") + "Z"
    : null;
  const last = cur?.[cur.length - 1] ?? null;
  // 올해 점 — 그 달 끝(k)과 같은 점이 있으면 그것, 이번 달 끝이면 진행 중인 마지막 점
  const curAt = (kk: number) => cur?.find((q) => q.k === kk) ?? (last?.partial && kk === curM + 1 ? last : null);
  const q = k != null ? curAt(k) : null;
  const pick = (clientX: number, el: SVGElement) => {
    const r = el.getBoundingClientRect();
    const x = ((clientX - r.left) * W) / r.width;
    setK(Math.max(0, Math.min(12, Math.round(((x - padL) / innerW) * 12))));
  };
  return (
    <div className="ssn-plot" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={S.path.aria}>
        {ticks.map((tk) => (
          <g key={tk}>
            <line className={Math.abs(tk) < 1e-12 ? "ssn-zero" : "ssn-grid"} x1={padL} x2={W - padR} y1={Y(tk)} y2={Y(tk)} />
            <text className="ssn-ax" x={padL - 8} y={Y(tk) + 4} textAnchor="end">{tickText(tk, step)}</text>
          </g>
        ))}
        {Array.from({ length: 12 }, (_, m) => (
          <text key={m} className={m === curM ? "ssn-mon ssn-mon--cur" : "ssn-ax"} x={X(m + 0.5)} y={padT + plotH + 18} textAnchor="middle">
            {narrow ? S.monTiny(m) : S.mon(m)}
          </text>
        ))}
        {band && <path className="ssn-band" d={band} />}
        {p && <path className="ssn-line ssn-line--avg" d={line(p.mean.map((y, i) => ({ k: i, v: y })))} />}
        {cur && <path className="ssn-line ssn-line--cur" d={line(cur)} />}
        {p && <circle className="ssn-dot ssn-dot--avg" cx={X(12)} cy={Y(p.mean[12])} r={4.5} />}
        {last && <circle className="ssn-dot ssn-dot--cur" cx={X(last.k)} cy={Y(last.v)} r={4.5} />}
        {k != null && (
          <>
            <line className="ssn-xhair" x1={X(k)} x2={X(k)} y1={padT} y2={padT + plotH} />
            {p && <circle className="ssn-dot ssn-dot--avg" cx={X(k)} cy={Y(p.mean[k])} r={4.5} />}
            {q && <circle className="ssn-dot ssn-dot--cur" cx={X(q.k)} cy={Y(q.v)} r={4.5} />}
          </>
        )}
        <rect className="ssn-hit" x={padL} y={padT} width={innerW} height={plotH + axisH} tabIndex={0} role="button" aria-label={S.path.aria}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={(e) => e.pointerType === "mouse" && setK(null)}
          onFocus={() => setK((x) => x ?? Math.min(12, curM + 1))} onBlur={() => setK(null)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            setK((x) => Math.max(0, Math.min(12, (x ?? 0) + (e.key === "ArrowRight" ? 1 : -1))));
          }} />
      </svg>
      {k != null && (
        <Tip x={X(k)} y={Math.min(p ? Y(p.mean[k]) : Infinity, q ? Y(q.v) : Infinity, padT + plotH)} W={W}>
          <span className="ssn-tip__h">{k === 0 ? S.path.start : S.path.end(S.mon(k - 1))}</span>
          {p && <TipRow k={S.path.avg} v={fmtV(p.mean[k])} big keyEl={<Key kind="line" color="var(--ink-2)" />} />}
          {p && p.n >= 5 && k > 0 && <TipRow k={S.path.band} v={`${fmtV(p.p25[k])} ~ ${fmtV(p.p75[k])}`} keyEl={<Key kind="band" />} />}
          {q && <TipRow k={q.partial ? S.path.curTo(md) : S.path.cur(curY)} v={fmtV(q.v)} big keyEl={<Key kind="line" color="var(--accent)" />} />}
        </Tip>
      )}
    </div>
  );
}

// ── 연도별 표

function heatBg(x: number | null, clamp: number): string | undefined {
  if (x == null) return undefined;
  const mix = Math.round(8 + 67 * Math.min(Math.abs(x) / clamp, 1));
  return `color-mix(in oklab, var(${x >= 0 ? "--gain" : "--loss"}) ${mix}%, var(--ssn-heat-mid))`;
}

function cellText(x: number): string {
  const a = Math.abs(x * 100);
  const s = a >= 100 ? a.toFixed(0) : a.toFixed(1);
  return Number(s) === 0 ? "0.0" : `${x < 0 ? "−" : ""}${s}`;
}

/** 연도별 표 색 범위 — 달 칸 · 연간 칸 따로 (연간이 훨씬 커서). */
function heatClamps(v: SeasonView): { month: number; year: number } {
  const cells: number[] = [];
  for (const y of v.years) for (let m = 0; m < 12; m++) {
    const x = v.val(y, m);
    if (x != null) cells.push(x);
  }
  return { month: heatClamp(cells, 0.05), year: heatClamp(v.years.map(v.annual).filter((x): x is number => x != null), 0.2) };
}

function Heat({ v, curY, curM, md, all, onAll, clamps, fmtV, S }: {
  v: SeasonView; curY: number; curM: number; md: string; all: boolean; onAll: () => void; clamps: { month: number; year: number };
  fmtV: Fmt; S: Dict["season"];
}) {
  const rowsAll = [curY, ...v.years];
  const rows = all || rowsAll.length <= HEAT_ROWS ? rowsAll : rowsAll.slice(0, HEAT_ROWS);
  const clamp = clamps.month;
  const clampA = clamps.year;
  return (
    <>
      <div className="ssn-heat-wrap">
        <table className="ssn-heat">
          <thead>
            <tr>
              <th scope="col" className="ssn-heat__yr">{S.heat.year}</th>
              {Array.from({ length: 12 }, (_, m) => <th key={m} scope="col">{S.mon(m)}</th>)}
              <th className="ssn-heat__gap" aria-hidden="true" />
              <th scope="col">{S.heat.annual}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((y) => {
              const a = v.annual(y);
              return (
                <tr key={y} className={y === curY ? "ssn-heat__now" : undefined}>
                  <th scope="row" className="ssn-heat__yr">
                    {y}{y === curY && <span className="sd-badge ssn-heat__tag">{S.heat.now}</span>}
                  </th>
                  {Array.from({ length: 12 }, (_, m) => {
                    const partial = y === curY && m === curM;
                    const x = partial ? v.mtd : y === curY && m > curM ? null : v.val(y, m);
                    return (
                      <td key={m} className={partial && x != null ? "ssn-heat__partial" : undefined} style={{ background: heatBg(x, clamp) }}
                        title={x != null ? S.heat.cell(y, S.mon(m), fmtV(x)) + (partial ? ` (${md})` : "") : undefined}>
                        {x != null ? cellText(x) : ""}
                      </td>
                    );
                  })}
                  <td className="ssn-heat__gap" aria-hidden="true" />
                  <td className={`ssn-heat__ann${y === curY && a != null ? " ssn-heat__partial" : ""}`} style={{ background: heatBg(a, clampA) }}
                    title={a != null ? `${y} ${fmtV(a)}` : undefined}>
                    {a != null ? cellText(a) : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rowsAll.length > HEAT_ROWS && (
        <button type="button" className="btn btn--small ssn-more" onClick={onAll}>
          {all ? S.heat.less : S.heat.more(rowsAll.length - 1)}
        </button>
      )}
    </>
  );
}

/** 카드. block = 종목 파일 season, bench = market.json season_bench[block.b] (없으면 '기준 대비'가 꺼진다), earn = 실적 달 (0~11). */
export function SeasonCard({ ticker, block, bench, earn, className = "" }: {
  ticker: string;
  block: SeasonBlock;
  bench: SeasonSeries | null;
  earn: number[];
  className?: string;
}) {
  const { lang, t } = useT();
  const S = t.season;
  const grid = useMemo(() => toGrid(block), [block]);
  const bgrid = useMemo(() => (bench ? toGrid(bench) : null), [bench]);
  const cur = useMemo(() => currentYm(block), [block]);
  const full = useMemo(() => fullYears(grid, cur.y), [grid, cur.y]);
  const [period, setPeriod] = useState<SeasonPeriod>(() => defaultPeriod(full));
  const [basis, setBasis] = useState<SeasonBasis>("raw");
  const [view, setView] = useState<View>("bars");
  const [heatAll, setHeatAll] = useState(false);
  const b = block.b === "SPY" ? "SPY" : "TSX";
  const self = ticker === block.b;
  const canEx = bgrid != null && !self;
  const ex = basis === "ex" && canEx;
  const v = useMemo(
    () => seasonView(grid, canEx ? bgrid : null, cur, period, ex ? "ex" : "raw",
      block.mtd != null ? block.mtd / 10000 : null, bench?.mtd != null ? bench.mtd / 10000 : null),
    [grid, bgrid, canEx, cur, period, ex, block.mtd, bench?.mtd],
  );
  const fmtV: Fmt = (x) => (ex ? pp(x ?? null, 0) : pct(x));
  const md = fmtDate(block.asof, lang);
  const yrs = v.years;
  const span = yrs.length ? S.span(period === "all", yrs.length, yrs[yrs.length - 1], yrs[0]) : "";
  const ok = v.stats.filter((s): s is MonthStat => s != null);
  const best = ok.length ? ok.reduce((a, s) => (s.avg > a.avg ? s : a)) : null;
  const worst = ok.length ? ok.reduce((a, s) => (s.avg < a.avg ? s : a)) : null;
  const curS = v.stats[cur.m];
  const nextS = v.stats[(cur.m + 1) % 12];
  const nTyp = curS?.n ?? ok[0]?.n ?? yrs.length;
  const clamps = useMemo(() => heatClamps(v), [v]);

  const tile = (label: string, s: MonthStat | null, withMonth: boolean, extra?: string | null) => (
    <div className="sd-tile">
      <dt>{label}</dt>
      <dd className="sd-tile__v">
        {s ? (
          <>
            {withMonth && <span>{S.mon(s.m)}</span>}
            <span className={tone(s.avg)}>{fmtV(s.avg)}</span>
          </>
        ) : "—"}
      </dd>
      {s && <dd className="sd-tile__cap">{S.wins(s.wins, s.n, ex, b)}{extra ? ` · ${extra}` : ""}</dd>}
      {s?.flag && <dd>{flagBadge(S, s, true)}</dd>}
    </div>
  );

  return (
    <section className={`card sd-card ssn ${className}`} aria-labelledby="ssn-title">
      <div className="sd-card__head">
        <h2 id="ssn-title">{S.title}</h2>
        <div className="ssn-ctl">
          <div className="tseg tseg--mini" role="group" aria-label={S.periodAria}>
            {SEASON_PERIODS.map((p) => {
              const can = p === "all" || full >= p;
              return (
                <button key={p} type="button" aria-pressed={period === p} disabled={!can} title={can ? undefined : S.periodNA(full)}
                  onClick={() => { setPeriod(p); setHeatAll(false); }}>
                  {S.period(p)}
                </button>
              );
            })}
          </div>
          <div className="tseg tseg--mini" role="group" aria-label={S.basisAria}>
            <button type="button" aria-pressed={!ex} onClick={() => setBasis("raw")}>{S.raw}</button>
            <button type="button" aria-pressed={ex} disabled={!canEx} title={canEx ? undefined : self ? S.benchSelf : S.benchNA}
              onClick={() => setBasis("ex")}>
              {S.vs(b)}
            </button>
          </div>
        </div>
      </div>
      {span && <p className="sd-sub">{S.desc(span, ex, b, cur.y)}</p>}
      {best && worst && (
        <p className="ssn-read">
          {S.read({
            t: ticker, span, ex, b,
            best: { m: S.mon(best.m), avg: fmtV(best.avg), w: best.wins, n: best.n },
            worst: { m: S.mon(worst.m), avg: fmtV(worst.avg) },
            cur: curS ? { m: S.mon(cur.m), avg: fmtV(curS.avg), w: curS.wins, n: curS.n } : null,
            sig: ok.filter((s) => s.flag === "hi" || s.flag === "lo").map((s) => ({ m: S.mon(s.m), hi: s.flag === "hi" })),
          })}
        </p>
      )}
      <dl className="sd-tiles sd-tiles--4">
        {tile(S.tileCur(S.mon(cur.m)), curS, false, v.mtd != null ? S.mtd(md, fmtV(v.mtd)) : null)}
        {tile(S.tileNext(S.mon((cur.m + 1) % 12)), nextS, false)}
        {tile(S.tileBest(ex, b), best, true)}
        {tile(S.tileWorst(ex, b), worst, true)}
      </dl>

      <div className="ssn-viewbar">
        <div className="tseg tseg--mini" role="group" aria-label={S.viewAria}>
          {VIEWS.map((k) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>{S.views[k]}</button>
          ))}
        </div>
        <p className="ssn-legend tiny muted">
          {view === "bars" && (
            <>
              <span><Key kind="rect" color="var(--gain)" />{ex ? S.legend.upEx : S.legend.up}</span>
              <span><Key kind="rect" color="var(--loss)" />{ex ? S.legend.downEx : S.legend.down}</span>
              {v.band && <span><Key kind="band" />{S.legend.band}</span>}
              {v.mtd != null && <span><Key kind="dot" />{S.legend.mtd(S.mon(cur.m))}</span>}
            </>
          )}
          {view === "path" && (
            <>
              {v.cur && <span><Key kind="line" color="var(--accent)" />{S.path.cur(cur.y)} {fmtV(v.cur[v.cur.length - 1].v)}</span>}
              {v.path && <span><Key kind="line" color="var(--ink-2)" />{S.path.avg} {fmtV(v.path.mean[12])}</span>}
              {v.path && v.path.n >= 5 && <span><Key kind="band" />{S.path.band}</span>}
            </>
          )}
          {view === "heat" && (
            <span className="ssn-scale">
              <span className="num">{fmtV(-clamps.month)}</span>
              <i className="ssn-scale__bar" aria-hidden="true" />
              <span className="num">{fmtV(clamps.month)}</span>
            </span>
          )}
        </p>
      </div>
      <p className="ssn-viewsub tiny muted">
        {view === "bars" && S.barsSub(nTyp, ex, b)}
        {view === "path" && v.path && S.path.sub(v.path.n, v.path.span[0], v.path.span[1], ex, b)}
        {view === "heat" && S.heat.sub(ex, b)}
      </p>

      {view === "bars" && <Bars ticker={ticker} v={v} curM={cur.m} earn={earn} ex={ex} b={b} md={md} span={span} fmtV={fmtV} S={S} />}
      {view === "path" && <YearPath v={v} curM={cur.m} curY={cur.y} md={md} fmtV={fmtV} S={S} />}
      {view === "heat" && (
        <Heat v={v} curY={cur.y} curM={cur.m} md={md} all={heatAll} onAll={() => setHeatAll((x) => !x)} clamps={clamps}
          fmtV={fmtV} S={S} />
      )}

      {view === "bars" && (
        <details className="ssn-table">
          <summary className="small">{S.table.toggle}</summary>
          <div className="table-wrap ssn-table__wrap">
            <table className="data-table data-table--tight">
              <thead>
                <tr>
                  <th scope="col">{S.table.month}</th>
                  <th scope="col" className="num">{S.table.avg}</th>
                  <th scope="col" className="num">{S.table.med}</th>
                  <th scope="col" className="num">{S.table.wins(ex)}</th>
                  <th scope="col" className="num">{S.table.best}</th>
                  <th scope="col" className="num">{S.table.worst}</th>
                </tr>
              </thead>
              <tbody>
                {v.stats.map((s, m) => (
                  <tr key={m}>
                    <th scope="row">{S.mon(m)}{m === cur.m ? ` · ${S.table.now}` : ""}</th>
                    {s ? (
                      <>
                        <td className={`num ${tone(s.avg)}`}>{fmtV(s.avg)}</td>
                        <td className="num">{fmtV(s.med)}</td>
                        <td className="num">{s.wins} / {s.n}</td>
                        <td className="num">{fmtV(s.best[1])} ({s.best[0]})</td>
                        <td className="num">{fmtV(s.worst[1])} ({s.worst[0]})</td>
                      </>
                    ) : (
                      <td colSpan={5} className="muted">—</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <p className="tiny muted sd-note ssn-note">
        {S.noteBand(nTyp)}
        {earn.length > 0 && <> {S.noteEarn}</>}
        {" "}{S.noteUse}
      </p>
    </section>
  );
}
