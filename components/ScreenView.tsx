"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { DataStatusChip } from "./DataStatusChip";
import { EarnBadge } from "./EarnBadge";
import { Flash } from "./Flash";
import { GoldenPanel } from "./GoldenPanel";
import { HeatBadge, LiveChip } from "./LiveMark";
import { Dot, Icon, type IconName } from "./Icon";
import { useT } from "./LangProvider";
import { QuickViews } from "./QuickViews";
import { SqueezePanel } from "./SqueezePanel";
import { CloseIcon, StockControls, StockSearch, useStockList } from "./StockControls";
import { StyleBadge } from "./StyleBadge";
import { Spark } from "./Spark";
import { SqzBadge } from "./StockChips";
import { StockPanel } from "./StockPanel";
import { VmLine } from "./VmLine";
import type { GoldenList, ScreenRow } from "@/lib/dashboard";
import { bigUsd, dividendOf, fmtDate, fmtDateTime, gradeTone, healthText, money, moneyText, num, pct, tone } from "@/lib/format";
import { isIndexEtf } from "@/lib/health";
import { term, type Dict, type Lang } from "@/lib/i18n";
import { crossMarksTitle, crossName } from "@/lib/patternHelp";
import {
  crossMarks,
  type CrossKind,
  ISB_UP,
  isbLatest,
  isSqzSort,
  sqzFadeWarn,
  sqzFading,
  sqzInUse,
  sqzPhase,
  sqzSortTf,
  sqzState,
  sqzUp,
  type IsbFilter,
  type IsbPick,
  type ListPreset,
  type ListRow,
  type SortKey,
  type SqzPick,
} from "@/lib/stockList";
import type { Dashboard, SqzTf, TickerInfo } from "@/lib/types";
import type { DsFile } from "@/lib/dataStatus";
import type { VmBuy } from "@/lib/valueModel";

export type ScreenPage = "candidates" | "charts" | "all" | "universe";
type View = "deck" | "stack";
const VIEWS: View[] = ["deck", "stack"];
/** 도구 막대 오른쪽 안내 목록 — 누르면 막대 바로 밑에 한 번에 하나씩 펼친다. */
type Tool = "squeeze" | "golden" | "jump";

function anchorId(ticker: string): string {
  return `c-${ticker.replace(/[^A-Za-z0-9]/g, "-")}`;
}

/** 목록 오른쪽 아래 숫자 — 지금 정렬 기준 값 (기본·적합도 정렬이고 차트 라벨 필터면 고른 봉의 날짜, 아니면 20일 수익률). */
function sortFigure(info: TickerInfo | null, key: SortKey, t: Dict, lang: Lang, sqzTf: SqzTf,
  isb: IsbFilter, isbTf: IsbPick, ticker = ""): { text: string; cls?: string } {
  if (!info) return { text: "—" };
  if (isSqzSort(key)) {
    const s = sqzState(info, sqzTf);
    if (!s) return { text: "—" };
    const tf = t.list.sqzTf[sqzTf];
    if (key === "sqz_mom") return { text: s.val_pct != null ? pct(s.val_pct / 100) : "—", cls: tone(s.val_pct) };
    if (key === "sqz_fade") {
      if (!sqzFading(s.color) || s.color_run == null) return { text: `${tf} —` };
      return { text: `${tf} ${t.list.sqzBars(s.color_run)}${sqzFadeWarn(s) ? " ⚠" : ""}` };
    }
    const p = sqzPhase(s);
    if (p === "on") return { text: `${tf} ${t.list.sqzRunNow(s.run)}` };
    if (p === "fire" && s.fire) return { text: `${tf} ${t.list.sqzFiredAfter(s.fire.run)}`, cls: sqzUp(s.fire.color) ? "up" : "down" };
    return { text: `${tf} —` };
  }
  if ((key === "default" || key === "score") && isb !== "all") {
    const m = isbLatest(info, isb, isbTf);
    const [, mo, d] = m ? m.date.split("-").map(Number) : [];
    return m ? { text: `${t.list.isbTf[m.tf]} ${mo}/${d}`, cls: ISB_UP[isb] ? "up" : "down" } : { text: "—" };
  }
  switch (key) {
    case "health":
      return { text: isIndexEtf(ticker) ? t.hc.etf : healthText(info.health, t.common.healthNA) };
    case "volume":
      return { text: info.vol_ratio != null ? `${num(info.vol_ratio, 1)}×` : "—" };
    case "insider":
      return { text: info.insider?.signal ? bigUsd(info.insider.net_value) : "—" };
    case "golden":
      return { text: info.golden ? `#${info.golden.rank + 1}` : "—" };
    case "rsi":
      return { text: info.rsi?.toFixed(0) ?? "—" };
    case "ret5":
      return { text: pct(info.ret_5d), cls: tone(info.ret_5d) };
    case "pos52":
      return { text: pct(info.position_52w, 0, false) };
    case "season": {
      // 최근 10년 이번 달 — 기준(SPY · TSX)보다 더 오른 해 / 해 수, 색 = 평균 차이 (기준이 없으면 오른 해 · 평균)
      const c = info.season?.cur;
      if (!c) return { text: "—" };
      return { text: t.list.seasonFig(c.ew ?? c.w, c.n), cls: tone(c.ex ?? c.avg) };
    }
    case "revenue":
      return { text: pct(info.fundamentals?.revenue_growth), cls: tone(info.fundamentals?.revenue_growth) };
    case "earnings":
      return { text: info.earnings_date ? fmtDate(info.earnings_date, lang) : t.common.tbd };
    case "marketcap":
      return { text: moneyText(bigUsd(info.fundamentals?.market_cap), ticker) }; // 캐나다는 C$ (2026-11-18)
    case "dividend": {
      const { y } = dividendOf(info.fundamentals);
      return { text: y ? pct(y, y < 0.001 ? 2 : 1, false) : y === 0 ? t.common.noDividend : "—" };
    }
    default:
      return { text: pct(info.ret_20d), cls: tone(info.ret_20d) };
  }
}

const CROSS_ORDER: CrossKind[] = ["golden", "golden_soon", "dead", "dead_soon"];

/** 목록 한 줄 — 순위 · 티커·가격·회사 · 전략·헬스·표시 · 적합도. */
function DeckItem({ row, rank, active, sort, sqzPick, sqzAlways, isb, isbPick, spark, vm, onPick }: {
  row: ListRow;
  rank: number;
  active: boolean;
  sort: SortKey;
  sqzPick: SqzPick;
  sqzAlways: boolean;
  /** 차트 라벨 필터와 보는 봉 (모두 · 일 · 주 · 월) */
  isb: IsbFilter;
  isbPick: IsbPick;
  /** 목록에 주봉 모양이 하나라도 있나 — 없으면(예전 자료) 칸을 아예 안 만든다 */
  spark: boolean;
  /** 예측 모델 매수 기준가 · 적정가 (품질 5개 통과 종목만, 2026-11-19) — 티커 아래 작은 줄 */
  vm?: VmBuy;
  onPick: () => void;
}) {
  const { lang, t } = useT();
  const info = row.info;
  const marks = crossMarks(info);
  // 골든크로스 · 골든 임박 · 데드크로스 · 데드 임박 — 종류마다 배지 하나, 걸린 봉(일·주·월)을 뒤에
  const crosses = CROSS_ORDER.map((kind) => ({ kind, marks: marks.filter((m) => m.kind === kind) })).filter((c) => c.marks.length > 0);
  const sec = (info?.sec_flags ?? []).find((x) => x.severity !== "yellow"); // 가장 심한 것 하나만
  const fig = sortFigure(info, sort, t, lang, sqzSortTf(sqzPick), isb, isbPick, row.ticker);
  return (
    <button type="button" className={spark ? "deck-item deck-item--spark" : "deck-item"} aria-pressed={active} data-ticker={row.ticker} onClick={onPick}>
      <span className="deck-item__rank num">{rank}</span>
      <span className="deck-item__main">
        <span className="deck-item__line">
          <span className="tick">{row.ticker}</span>
          {info?.price != null && <Flash v={info.price} className="num deck-item__price">{money(info.price, row.ticker)}</Flash>}
          {/* 장중(2026-11-09) — 오늘 등락 (밤 목록엔 없는 칸) */}
          {info?.live && info.ret_1d != null && <span className={`num small ${tone(info.ret_1d)}`}>{pct(info.ret_1d)}</span>}
          {info?.live_stale && <span className="tiny muted" title={t.live.staleHint}>{t.live.stale}</span>}
          <span className="deck-item__name">{info?.company ?? ""}</span>
        </span>
        <VmLine vm={vm} price={info?.price} ticker={row.ticker} className="deck-item__vm" />
        <span className="deck-item__badges">
          {info?.strategy && <span className="deck-item__strat">{term(lang, info.strategy)}</span>}
          <HeatBadge info={info} t={t} />
          <StyleBadge style={info?.style} />
          {isIndexEtf(row.ticker) ? (
            <span className="badge badge--none" title={t.hc.etfHelp}>{t.hc.etf}</span>
          ) : info?.health && (
            <span className={`badge badge--${gradeTone(info.health.grade)}`}>
              {healthText(info.health, t.common.healthNA)}
            </span>
          )}
          {/* '▲ 골든크로스 · 일·주' · '▲ 골든 임박 · 월' — 마우스를 올리면 봉마다 간격 · 뜻 */}
          {crosses.map((c) => {
            const up = c.kind.startsWith("golden");
            return (
              <span key={c.kind} className={`badge ${up ? "badge--good" : "badge--bad"}`} title={crossMarksTitle(t, c.marks)}>
                {up ? "▲" : "▼"} {crossName(t.list, c.kind)} · {c.marks.map((m) => t.list.crossTfShort[m.tf]).join("·")}
              </span>
            );
          })}
          <SqzBadge sqz={info?.sqzmom} pick={sqzPick} always={sqzAlways} />
          {/* 내부자 (시트 '내부자(90일)' 칸과 같은 세 가지) */}
          {info?.insider?.signal && (
            <span className={`badge ${info.insider.signal === "sell" ? "badge--bad" : "badge--good"}`}>
              {info.insider.signal === "cluster_buy" ? t.insider.cluster_buy : info.insider.signal === "buy" ? t.insider.listBuy : t.insider.listSell}
            </span>
          )}
          {/* 국회의원 거래 신고 90일 (2026-11-06, 하원 PTR) — 매수가 많으면 초록, 매도가 많으면 빨강 */}
          {info?.congress && (info.congress.buys > 0 || info.congress.sells > 0) && (
            <span className={`badge ${info.congress.buys >= info.congress.sells ? "badge--good" : "badge--bad"}`}
              title={t.list.congHelp}>
              {t.list.congChip(info.congress.buys, info.congress.sells)}
              {info.congress.leader ? ` · ${t.list.congLeader}` : ""}
            </span>
          )}
          <EarnBadge info={info} />
          {sec && (
            <span className={`badge ${sec.severity === "red" ? "badge--bad" : "badge--warn"}`} title={t.sec.title}>
              <Dot tone={sec.severity === "red" ? "red" : "orange"} />{t.sec.codes[sec.code] ?? sec.label}
            </span>
          )}
          {info?.squeeze && (
            <span className={`badge ${info.squeeze === "fire" ? "badge--bad" : "badge--warn"}`}>
              {info.squeeze === "fire" ? <><Icon name="flame" size={12} />{t.squeeze.badgeFire}</> : t.squeeze.badgeFuel}
            </span>
          )}
          {row.held && <span className="badge badge--held">{t.common.held}</span>}
          {!info && <span className="tiny muted">{t.screen.noInfo}</span>}
        </span>
      </span>
      {/* 주봉 1년 미니 차트 (2026-11-06) — 목록이 좁으면 CSS 가 숨긴다 */}
      {spark && <Spark s={info?.spark_w} label={t.list.spark} w={60} h={26} className="deck-item__spark" />}
      <span className="deck-item__fig">
        <span className="num gold deck-item__score">☆ {info?.score?.toFixed(1) ?? "—"}</span>
        <span className={`num deck-item__sub${fig.cls ? ` ${fig.cls}` : ""}`}>{fig.text}</span>
      </span>
    </button>
  );
}

const TOOL_ICON: Record<Tool, IconName> = { squeeze: "flame", golden: "trend", jump: "hash" };

/** 도구 막대·펼친 칸 머리의 작은 그림 — 숏스퀴즈(불꽃) · 골든크로스(오르는 선) · 바로가기(#). */
function ToolIcon({ tool }: { tool: Tool }) {
  return <Icon name={TOOL_ICON[tool]} size={16} className={`tool-icon tool-icon--${tool}`} />;
}

/** 보기 방식 버튼 앞 그림 — 한 종목씩(목록 + 상세) · 쭉 내려 보기(줄줄이). */
function ViewIcon({ view }: { view: View }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round">
      {view === "deck" ? <path d="M4 5h16v14H4zM10 5v14" /> : <path d="M4 5h16v5H4zM4 14h16v5H4z" />}
    </svg>
  );
}

/** 맨 아래 읽는 법 세 칸. */
function ScreenHelp() {
  const { t } = useT();
  const items = [
    { title: t.common.score, body: t.cands.helpScore, icon: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /> },
    { title: t.common.health, body: t.cands.helpHealth, icon: <path d="M3 12h4l2-5 4 10 2-5h6" /> },
    { title: t.cands.warnTitle, body: t.cands.helpWarn, icon: <path d="M12 4l9 16H3zM12 10v4M12 17.5v.5" /> },
  ];
  return (
    <section className="help-row" aria-label={t.cands.howTo}>
      {items.map((it) => (
        <div key={it.title} className="card help-card">
          <h2>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round">
              {it.icon}
            </svg>
            {it.title}
          </h2>
          <p>{it.body}</p>
        </div>
      ))}
    </section>
  );
}

/**
 * 매수 후보 · 점수 상위 · 1차 선별 · 전체분석 공통 화면.
 * '한 종목씩' = 왼쪽 목록 + 오른쪽 상세·멀티차트, '쭉 내려 보기' = 구글 시트 차트분석 탭처럼 종목마다 차트 (고른 방식은 페이지마다 기억).
 */
export function ScreenView({ page, rows, golden, squeeze, captured, notice, status, pageSize, listPageSize, heading, focus, preset, vm }: {
  page: ScreenPage;
  rows: ScreenRow[];
  golden: GoldenList[];
  squeeze?: Dashboard["squeeze"];
  captured: string | null;
  notice?: string | null;
  /** 이 화면 자료의 상태 (2026-11-13) — 설명 줄 밑 작은 표시 (정상 · 일부만 · 실패, 누르면 칸마다). 없으면 안 그린다. */
  status?: DsFile[];
  /** '쭉 내려 보기'에서 처음엔 이만큼만 그리고 '더 보기'로 늘린다 (전체차트 — 종목이 수백 개). */
  pageSize?: number;
  /** '한 종목씩' 왼쪽 목록·바로가기도 이만큼씩 (전체분석 — 종목이 수천 개라 다 그리면 느리다). */
  listPageSize?: number;
  /** 제목·설명을 페이지 기본값 대신 (전체분석 — 시장마다 다르다). */
  heading?: { title: string; sub: string };
  /** 처음 고를 종목 (전체분석 ?t=). 주소 끝 #c-티커 가 있으면 그쪽이 먼저 (안에서 다른 종목을 고른 뒤 새로고침). */
  focus?: string | null;
  /** 처음 걸어 둘 필터·정렬 (섹터 지도 → 전체분석 ?cycle=&region=&s=). */
  preset?: ListPreset;
  /** 예측 모델 매수 기준가 · 적정가 {티커: VmBuy} — 품질 5개 통과 종목만 (2026-11-19 사용자, 서버 getVmBuyMap). 없으면 안 그린다. */
  vm?: Record<string, VmBuy>;
}) {
  const { lang, t } = useT();
  const S = t.screen;
  const viewKey = `screen:view:${page}`;

  const listRows = useMemo<ListRow[]>(
    () => rows.map((r, i) => ({ ticker: r.ticker, held: r.held, market: r.market, info: r.info, order: i })),
    [rows],
  );
  const byTicker = useMemo(() => new Map(rows.map((r) => [r.ticker, r])), [rows]);
  const tickers = useMemo(() => rows.map((r) => r.ticker), [rows]);
  // 장중(2026-11-09) — 가격 · 오늘 등락 · 과열이 장중 값인 줄이 있으면 목록 머리에 '● 11:30'
  const liveMark = useMemo(() => rows.find((r) => r.info?.live)?.info?.live ?? null, [rows]);
  const ctl = useStockList(listRows, undefined, preset);
  const shown = ctl.shown;

  const [view, setView] = useState<View>("deck");
  // focus(전체분석 ?t=)가 있으면 처음부터 그 종목 — 첫 종목을 잠깐 그렸다가(차트까지 불러오며) 바꾸지 않게
  const [sel, setSel] = useState(() => (focus && rows.some((r) => r.ticker === focus) ? focus : rows[0]?.ticker ?? ""));
  const [jumpTo, setJumpTo] = useState<string | null>(null);
  // '더 보기' 개수 — 필터·정렬이 바뀌면(목록이 새로 만들어지면) 처음 한 쪽으로
  const step = pageSize ?? Number.POSITIVE_INFINITY;
  const [more, setMore] = useState<{ of: ListRow[]; n: number }>({ of: shown, n: step });
  const limit = more.of === shown ? more.n : step;
  const listStep = listPageSize ?? Number.POSITIVE_INFINITY;
  const [listMore, setListMore] = useState<{ of: ListRow[]; n: number }>({ of: shown, n: listStep });
  const listLimit = listMore.of === shown ? listMore.n : listStep;
  const listRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool | null>(null);
  const toolRefs = useRef<Partial<Record<Tool, HTMLButtonElement | null>>>({});
  const toolPanelId = useId();

  const cur = shown.find((r) => r.ticker === sel) ?? shown[0] ?? null;
  const curIdx = cur ? shown.indexOf(cur) : -1;
  const visible = view === "stack" ? shown.slice(0, limit) : [];
  // 고른 종목이 목록 끝 너머여도(바로가기·이전/다음) 거기까지는 그린다
  const deckRows = shown.slice(0, Math.max(listLimit, curIdx + 1));
  const hasSpark = useMemo(() => rows.some((r) => r.info?.spark_w), [rows]); // 주봉 미니 차트 (2026-11-06)
  const jumpRows = shown.slice(0, listLimit);

  // 보기 방식은 이 브라우저에 페이지마다 기억 (서버 렌더는 '한 종목씩')
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(viewKey) as View | null;
      if (v && VIEWS.includes(v)) setView(v);
    } catch {
      // 저장이 막힌 브라우저 — '한 종목씩'
    }
  }, [viewKey]);
  const pickView = (v: View) => {
    setView(v);
    if (cur && curIdx > 0) setJumpTo(cur.ticker); // 보던 종목을 새 보기에서도 (맨 앞이면 그대로)
    try {
      window.localStorage.setItem(viewKey, v);
    } catch {
      // 기억만 못 할 뿐
    }
  };

  // 주소 끝 #c-티커 (또는 focus) 로 들어오면 그 종목부터
  useEffect(() => {
    const id = window.location.hash.slice(1) || (focus ? anchorId(focus) : "");
    const hit = id ? rows.find((r) => anchorId(r.ticker) === id) : undefined;
    if (hit) {
      setSel(hit.ticker);
      setJumpTo(hit.ticker);
    }
  }, [rows, focus]);

  // 고른 종목이 목록 칸 안에서 보이게 (페이지는 안 움직이고 목록 칸만)
  useEffect(() => {
    const box = listRef.current;
    if (!box || !cur) return;
    const el = box.querySelector<HTMLElement>(`[data-ticker="${CSS.escape(cur.ticker)}"]`);
    if (!el) return;
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight;
    }
  }, [cur, view]);

  // 바로가기·차트 보기: 쭉 보기면 그 카드로 (아직 안 그렸으면 거기까지 늘린 다음), 한 종목씩이면 상세가 화면에 들어오게
  useEffect(() => {
    if (!jumpTo) return;
    if (view === "stack") {
      const i = shown.findIndex((r) => r.ticker === jumpTo);
      if (i >= limit) {
        setMore({ of: shown, n: i + 1 });
        return; // 다음 렌더에서 다시
      }
      document.getElementById(anchorId(jumpTo))?.scrollIntoView({ block: "start" });
    } else {
      const el = detailRef.current;
      const top = el?.getBoundingClientRect().top ?? 0;
      if (el && (top < 0 || top > window.innerHeight * 0.6)) el.scrollIntoView({ block: "start" });
    }
    setJumpTo(null);
  }, [jumpTo, view, shown, limit]);

  const remember = (ticker: string) => {
    try {
      window.history.replaceState(window.history.state, "", `#${anchorId(ticker)}`);
    } catch {
      // 주소만 못 바꿀 뿐
    }
  };
  /** 목록·바로가기·이전/다음에서 고르기. scroll=false 면 화면은 그대로 (키보드로 넘길 때). */
  const go = (ticker: string, scroll = true) => {
    setSel(ticker);
    remember(ticker);
    if (scroll) setJumpTo(ticker);
  };
  /** 골든크로스·숏스퀴즈 표의 '차트 보기' — 필터에 걸려 안 보이면 필터를 비우고. */
  const showChart = (ticker: string) => {
    if (!shown.some((r) => r.ticker === ticker)) ctl.reset();
    go(ticker);
  };
  const step1 = (d: 1 | -1) => {
    const next = shown[curIdx + d];
    if (next) go(next.ticker, false);
    return next;
  };
  const onListKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = step1(e.key === "ArrowDown" ? 1 : -1);
    if (next) listRef.current?.querySelector<HTMLElement>(`[data-ticker="${CSS.escape(next.ticker)}"]`)?.focus({ preventScroll: true });
  };

  const visibleGolden = golden.filter((g) => ctl.filters.market === "all" || g.market === ctl.filters.market);
  const title = heading?.title ?? (page === "candidates" ? t.cands.title : page === "charts" ? t.charts.title : t.charts.allTitle);
  const sub = heading?.sub ?? (page === "candidates" ? t.cands.sub : page === "charts" ? t.charts.sub : t.charts.allSub);
  const showMarket = ctl.filters.market === "all";
  const sqzOn = sqzInUse(ctl.filters, ctl.sort); // SQZ 필터·정렬을 쓰는 중이면 목록 배지를 모든 종목에

  // 도구 막대 안내 목록 — 숫자가 없는 건 버튼도 없다 (시장을 바꿔 골든크로스가 0이 되면 펼친 칸도 닫힌다)
  const sq = squeeze && squeeze.items.length > 0 ? squeeze : null;
  const fireN = sq ? sq.items.filter((x) => x.status === "fire").length : 0;
  const goldenN = visibleGolden.reduce((s, l) => s + l.items.length, 0);
  const tools: { key: Tool; label: string; meta: string; head: string }[] = [
    ...(sq ? [{
      key: "squeeze" as const,
      label: t.squeeze.title,
      meta: t.squeeze.btnMeta(fireN, sq.items.length - fireN),
      head: t.squeeze.summary(fireN, sq.items.length - fireN, fmtDate(sq.settle, lang)),
    }] : []),
    ...(goldenN > 0 ? [{ key: "golden" as const, label: t.list.goldenTitle, meta: t.list.goldenCount(goldenN), head: "" }] : []),
    { key: "jump", label: t.charts.jump, meta: "", head: t.charts.jumpCount(shown.length).join("") },
  ];
  const openTool = tools.find((x) => x.key === tool) ?? null;
  const closeTool = () => {
    const k = tool;
    setTool(null);
    if (k) toolRefs.current[k]?.focus({ preventScroll: true });
  };

  return (
    <>
      {/* 제목 · 종목 수와 촬영 시각 한 줄 · 고르는 규칙 (리서치 페이지처럼 세 층) */}
      <header className="screen-head">
        <div className="screen-head__main">
          <h1>{title}</h1>
          <p className="screen-head__meta num">
            {S.countBadge(rows.length)}
            {captured ? t.charts.captured(fmtDateTime(captured, lang)) : ""}
          </p>
          <p className="screen-head__sub">{sub}</p>
          {status && status.length > 0 && (
            <div className="screen-head__status">
              <DataStatusChip files={status} />
            </div>
          )}
          {notice && <p className="small" style={{ margin: "6px 0 0", color: "var(--warn)" }}>{notice}</p>}
        </div>
        {/* 페이지 단위 동작: 티커 검색 · 보기 방식 (넓으면 규칙 글 오른쪽, 좁으면 그 밑 한 줄) */}
        <div className="screen-head__side">
          {/* 목록이 늦게 오는 전체분석도 처음부터 자리를 잡아 둔다 (나중에 끼어들어 화면이 밀리지 않게) */}
          <StockSearch ctl={ctl} idPrefix={page} />
          <div className="tseg" role="group" aria-label={S.view}>
            {VIEWS.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => pickView(v)}>
                <ViewIcon view={v} />
                {v === "deck" ? S.viewDeck : S.viewStack}
              </button>
            ))}
          </div>
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="card empty">{t.charts.noneToday}</p>
      ) : (
        <>
          {/* 빠른 보기 (2026-11-10) — 자주 쓰는 필터 묶음 카드 (여러 개 · 모두 만족/하나라도) · 내 조합 */}
          <QuickViews ctl={ctl} />
          {/* 도구 막대: 시장 · 시총 · 헬스 · 정렬 · 고급 필터 / 개수 · 켜진 필터 칩 · 안내 목록 셋 — 펼친 칸은 막대 바로 밑에 */}
          <div className="screen-tools" onKeyDown={(e) => {
            if (e.key === "Escape" && openTool) closeTool();
          }}>
            <StockControls ctl={ctl} idPrefix={page} extra={tools.map((x) => (
              <button key={x.key} ref={(el) => {
                toolRefs.current[x.key] = el;
              }} type="button" className="ctl-toggle tool-btn" aria-expanded={openTool?.key === x.key}
                aria-controls={openTool?.key === x.key ? toolPanelId : undefined}
                onClick={() => setTool(openTool?.key === x.key ? null : x.key)}>
                <ToolIcon tool={x.key} />
                <span className="ctl-toggle__label">{x.label}</span>
                {x.meta && <span className="ctl-toggle__sum">{x.meta}</span>}
                <span className="ctl-toggle__chev" aria-hidden="true" />
              </button>
            ))} onShow={() => window.requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }))} />
            {openTool && (
              <section id={toolPanelId} className="card tool-panel" aria-labelledby={`${toolPanelId}-t`}>
                <div className="tool-panel__head">
                  <ToolIcon tool={openTool.key} />
                  <h2 id={`${toolPanelId}-t`} className="tool-panel__title">{openTool.label}</h2>
                  {openTool.head && <span className="tool-panel__meta">{openTool.head}</span>}
                  <button type="button" className="tool-panel__close" aria-label={t.list.close} onClick={closeTool}>
                    <CloseIcon />
                  </button>
                </div>
                {openTool.key === "squeeze" && <SqueezePanel squeeze={squeeze} listed={tickers} onShowChart={showChart} />}
                {openTool.key === "golden" && <GoldenPanel lists={visibleGolden} onShowChart={showChart} />}
                {openTool.key === "jump" && (
                  <>
                    <p className="small muted">{S.jumpHint}</p>
                    <nav className="jump" aria-label={t.charts.jump}>
                      {jumpRows.map((r) => (
                        <a key={r.ticker} href={`#${anchorId(r.ticker)}`} data-held={r.held}
                          aria-current={view === "deck" && cur?.ticker === r.ticker ? "true" : undefined}
                          onClick={(e) => {
                            e.preventDefault();
                            go(r.ticker);
                          }}>
                          {r.ticker}
                        </a>
                      ))}
                    </nav>
                  </>
                )}
              </section>
            )}
          </div>

          <div ref={resultsRef} className="screen-results-anchor" aria-hidden="true" />
          {shown.length === 0 && <p className="card empty">{t.list.empty}</p>}

          {view === "deck" && shown.length > 0 && (
            <div className="deck">
              <section className="card deck-list" aria-label={t.cands.list}>
                <div className="deck-list__head">
                  <span>{S.listHead} <LiveChip mark={liveMark} t={t} /></span>
                  {hasSpark && <span className="deck-list__head-spark">{t.list.sparkHead}</span>}
                  <span>{ctl.sort === "default" ? (ctl.filters.isb !== "all" ? t.list.isbLabel[ctl.filters.isb] : t.list.colScore) : t.list.sorts[ctl.sort]}</span>
                </div>
                <div className="deck-list__body" ref={listRef} onKeyDown={onListKey}>
                  {deckRows.map((r) => (
                    <DeckItem key={r.ticker} row={r} rank={r.order + 1} active={cur?.ticker === r.ticker} sort={ctl.sort}
                      sqzPick={ctl.filters.sqzTf} sqzAlways={sqzOn} isb={ctl.filters.isb} isbPick={ctl.filters.isbTf} spark={hasSpark}
                      vm={vm?.[r.ticker]} onPick={() => go(r.ticker)} />
                  ))}
                  {deckRows.length < shown.length && (
                    <button type="button" className="btn btn--small deck-list__more"
                      onClick={() => setListMore({ of: shown, n: deckRows.length + listStep })}>
                      {S.listMore(Math.min(listStep, shown.length - deckRows.length), shown.length - deckRows.length)}
                    </button>
                  )}
                </div>
                <div className="deck-list__foot">
                  <span className="num">{S.countBadge(shown.length)}</span>
                  <span className="deck-list__keys">{S.listKeys}</span>
                </div>
              </section>

              {cur && (
                <section className="card deck-detail" ref={detailRef} aria-labelledby={`${anchorId(cur.ticker)}-t`}>
                  <div className="deck-nav">
                    <button type="button" className="btn btn--small" disabled={curIdx <= 0} onClick={() => step1(-1)}>
                      {S.prev}
                    </button>
                    <span className="num tiny muted">{S.pos(curIdx + 1, shown.length)}</span>
                    <button type="button" className="btn btn--small" disabled={curIdx >= shown.length - 1} onClick={() => step1(1)}>
                      {S.next}
                    </button>
                  </div>
                  <StockPanel row={byTicker.get(cur.ticker)!} mode="deck" tfs={ctl.tfs} size={ctl.size} showMarket={showMarket}
                    detail={page === "universe"} vm={vm?.[cur.ticker]}
                    headingId={`${anchorId(cur.ticker)}-t`} />
                </section>
              )}
            </div>
          )}

          {view === "stack" &&
            visible.map((r) => (
              <section key={r.ticker} id={anchorId(r.ticker)} className="card chart-section" aria-labelledby={`${anchorId(r.ticker)}-t`}>
                <StockPanel row={byTicker.get(r.ticker)!} mode="stack" tfs={ctl.tfs} size={ctl.size} showMarket={showMarket}
                  detail={page === "universe"} vm={vm?.[r.ticker]}
                  headingId={`${anchorId(r.ticker)}-t`} />
              </section>
            ))}

          {view === "stack" && visible.length < shown.length && (
            <div className="card more-row">
              <button type="button" className="btn btn--primary" onClick={() => setMore({ of: shown, n: limit + (pageSize ?? 30) })}>
                {t.charts.more(Math.min(pageSize ?? 30, shown.length - visible.length))}
              </button>
              <span className="small muted">{t.charts.showing(visible.length, shown.length)}</span>
            </div>
          )}
        </>
      )}

      <ScreenHelp />
    </>
  );
}
