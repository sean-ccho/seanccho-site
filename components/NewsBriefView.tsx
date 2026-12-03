"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Hint } from "./Hint";
import { useT } from "./LangProvider";
import type { Dict } from "@/lib/i18n";
import { useKoFallback } from "@/lib/mtBrowser";
import type { NewsItem } from "@/lib/news";
import type { BriefColKey, BriefItem, NewsBriefData } from "@/lib/newsBrief";
import { NEWS_TOPICS, type NewsTopic } from "@/lib/newsTopics";

/**
 * 오늘 탭 '오늘의 핵심 뉴스' 카드 (2026-11-10) — 미국 증시 · 전세계 · [한국 | 캐나다] 세 칸, 칸마다 TOP 5 (눌러서 10개).
 * 머리의 주제 칩(#거시경제 · #빅테크 · #지정학 · #수급)은 세 칸을 같이 거른다 — 거를 때는 10개 중 맞는 기사 전부, 순위 번호는 구글 순서 그대로.
 * 칩 앞 '주제별 보기'(누르면 설명) · 칩마다 맞는 기사 수 (2026-11-10 — 칩만 있으면 무슨 버튼인지 몰라서).
 * 폰은 세 칸을 쌓지 않고 위 고르기 막대로 한 칸씩 (미국 · 전세계 · 한국 · 캐나다).
 * 기사 · 기계번역은 서버(NewsSection.NewsBrief)가 받아 넘기고, 여기서는 고르기 상태만 — 저장하지 않아 서버 HTML 과 같은 '전체 · 미국 · 한국'으로 시작한다.
 * 서버가 구글에 막혀 번역을 못 한 제목(mt)은 브라우저가 한 번 더 번역해 채운다 (lib/mtBrowser.ts, 2026-11-10).
 * 탭이 보이는 동안 5분마다 /api/news/brief 로 기사만 다시 받는다 — 장 밖 · 주말 · 밤에도 24시간 (2026-12-02, useFreshBrief).
 */

type TopicPick = NewsTopic | "all";
type PhoneCol = "us" | "world" | "local";

const SHOWN = 5;
const REFRESH_MS = 5 * 60_000; // lib/news.ts 오늘 뉴스 메모(4분)보다 길게 — 부를 때마다 방금 받은 목록
const CHECK_MS = 30_000;

/**
 * 카드가 보여 줄 자료 — 서버가 그린 것(initial)과 5분마다 다시 받은 것 중 새것 (둘 다 서버 시각 now 로 비교).
 * 장중 자동 새로고침(LiveRefresher) · 언어 바꾸기로 페이지가 다시 그려지면 그쪽이 새것이라 그걸 쓰고, 5분은 거기서 다시 센다.
 * 탭이 안 보이면 묻지 않고, 다시 보일 때 5분이 지났으면 바로 받는다. 실패(네트워크 · 로그인 만료 401)면 그대로 두고 5분 뒤 다시.
 * 고른 주제 · 펼친 칸 · 한국/캐나다 고르기는 그대로 남는다.
 */
function useFreshBrief(initial: NewsBriefData): NewsBriefData {
  const [polled, setPolled] = useState<NewsBriefData | null>(null);
  const last = useRef(0); // 마지막으로 새 자료를 받은(또는 받으려 한) 브라우저 시각
  useEffect(() => {
    last.current = Date.now();
  }, [initial.now]);
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible" || Date.now() - last.current < REFRESH_MS) return;
      busy = true;
      last.current = Date.now();
      try {
        const res = await fetch("/api/news/brief", { cache: "no-store" });
        if (res.ok) setPolled((await res.json()) as NewsBriefData);
      } catch {
        // 잠깐 끊겨도 5분 뒤 다시
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return polled && polled.now > initial.now ? polled : initial;
}

export function NewsBriefView({ initial }: { initial: NewsBriefData }) {
  const { cols, wrap, at, now } = useFreshBrief(initial);
  const { t } = useT();
  const B = t.brief;
  const [topic, setTopic] = useState<TopicPick>("all");
  const [open, setOpen] = useState<Partial<Record<BriefColKey, boolean>>>({});
  const [local, setLocal] = useState<"kr" | "ca">("kr");
  const [phone, setPhone] = useState<PhoneCol>("us");
  const koOf = useKoFallback([...cols.us, ...cols.world, ...cols.kr, ...cols.ca, wrap]);
  const toggle = (k: BriefColKey) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const pickLocal = (k: "kr" | "ca") => {
    setLocal(k);
    setPhone("local");
  };
  // 칩 숫자 = 지금 보이는 세 칸(미국 · 전세계 · 고른 한국/캐나다, 칸마다 10개)에서 그 주제 기사 수 — 무엇을 거르는 버튼인지 바로 보이게
  const counts = useMemo(() => {
    const n: Record<NewsTopic, number> = { macro: 0, tech: 0, geo: 0, flow: 0 };
    for (const list of [cols.us, cols.world, cols[local]]) for (const it of list) for (const k of it.topics) n[k] += 1;
    return n;
  }, [cols, local]);

  const phoneBtns: { key: string; label: string; on: boolean; go: () => void }[] = [
    { key: "us", label: B.colUsShort, on: phone === "us", go: () => setPhone("us") },
    { key: "world", label: B.colWorld, on: phone === "world", go: () => setPhone("world") },
    { key: "kr", label: B.colKr, on: phone === "local" && local === "kr", go: () => pickLocal("kr") },
    { key: "ca", label: B.colCa, on: phone === "local" && local === "ca", go: () => pickLocal("ca") },
  ];

  return (
    <section className="card brief-card nb" aria-labelledby="nb-title" data-phone={phone}>
      <div className="brief-head">
        <div className="brief-head__text">
          <h2 id="nb-title">
            {B.newsTitle} <span className="brief-en">{B.newsEn}</span>
          </h2>
          <p>{at ? t.news.asOf(at) : t.news.every}</p>
        </div>
        <div className="brief-head__side nb-topics" role="group" aria-label={B.topicAria}>
          <Hint text={B.topicHelp} className="nb-topics__label">{B.topicLabel}</Hint>
          {(["all", ...NEWS_TOPICS] as TopicPick[]).map((k) => (
            <button key={k} type="button" className="nb-topic" aria-pressed={topic === k} onClick={() => setTopic(k)}>
              {B.topics[k]}
              {k !== "all" && <span className={`nb-topic__n num${counts[k] ? "" : " nb-topic__n--zero"}`}>{counts[k]}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="tseg nb-phone" role="group" aria-label={B.colAria}>
        {phoneBtns.map((b) => (
          <button key={b.key} type="button" aria-pressed={b.on} onClick={b.go}>
            {b.label}
          </button>
        ))}
      </div>

      <div className="nb-cols">
        <NewsCol id="us" dot="us" title={B.colUs} items={cols.us} topic={topic} open={!!open.us} onToggle={() => toggle("us")}
          wrap={topic === "all" ? wrap : null} koOf={koOf} now={now} t={t} />
        <NewsCol id="world" dot="world" title={B.colWorld} items={cols.world} topic={topic} open={!!open.world}
          onToggle={() => toggle("world")} koOf={koOf} now={now} t={t} />
        <NewsCol id="local" items={cols[local]} topic={topic} open={!!open[local]} onToggle={() => toggle(local)} koOf={koOf}
          now={now} t={t}
          head={
            <div className="tseg nb-local" role="group" aria-label={B.localAria}>
              {(["kr", "ca"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={local === k} onClick={() => setLocal(k)}>
                  {/* 칸이 좁으면 (폴드 펼친 화면 등) CSS 가 짧은 이름 '한국 · 캐나다'로 바꾼다 — 긴 이름은 칸 밖으로 삐져나와 기계번역 · TOP 5 를 덮었다 (2026-11-18) */}
                  <span className="nb-local__long">{k === "kr" ? B.colKrLong : B.colCaLong}</span>
                  <span className="nb-local__short">{k === "kr" ? B.colKr : B.colCa}</span>
                </button>
              ))}
            </div>
          } />
      </div>
      <p className="tiny muted brief-note">{B.newsNote}</p>
    </section>
  );
}

function NewsCol({ id, dot, title, head, items, topic, open, onToggle, wrap, koOf, now, t }: {
  id: PhoneCol;
  dot?: "us" | "world";
  title?: string;
  /** 제목 대신 넣을 것 (한국 · 캐나다 고르기) */
  head?: React.ReactNode;
  items: BriefItem[];
  topic: TopicPick;
  open: boolean;
  onToggle: () => void;
  wrap?: BriefItem | null;
  /** 한국어 제목 — 서버 번역, 없으면 브라우저 번역 (없으면 null = 원문) */
  koOf: (x: NewsItem) => string | null;
  now: number;
  t: Dict;
}) {
  const B = t.brief;
  const all = topic === "all";
  const shown = all ? (open ? items : items.slice(0, SHOWN)) : items.filter((x) => x.topics.includes(topic));
  const mt = items.some((x) => koOf(x)) || (wrap ? !!koOf(wrap) : false);
  const wrapKo = wrap ? koOf(wrap) : null;
  return (
    <div className="nb-col" data-col={id}>
      <div className="nb-col__head">
        {head ?? (
          <h3>
            <span className={`nb-dot nb-dot--${dot}`} aria-hidden="true" />
            {title}
          </h3>
        )}
        {mt && <span className="chip news-mt">{t.news.mt}</span>}
        <span className="nb-top">{all ? B.topN(open ? items.length : Math.min(SHOWN, items.length)) : B.topicN(shown.length)}</span>
      </div>
      {wrap && (
        <div className="nb-wrap">
          <span className="nb-wrap__label">{t.news.wrap}</span>
          <a className="nb-link" href={wrap.url} target="_blank" rel="noopener noreferrer" title={wrapKo ? wrap.title : undefined}>
            {wrapKo ?? wrap.title}
          </a>
          <span className="nb-meta">{metaText(wrap, now, t)}</span>
        </div>
      )}
      {items.length === 0 ? (
        <p className="nb-none">{t.news.failed}</p>
      ) : shown.length === 0 ? (
        <p className="nb-none">{B.noneTopic}</p>
      ) : (
        <ol className="nb-list">
          {shown.map((it) => {
            const ko = koOf(it);
            return (
              <li key={it.url} className="nb-item">
                <span className="nb-rank num" aria-hidden="true">{it.rank}</span>
                <span className="nb-body">
                  <a className="nb-link" href={it.url} target="_blank" rel="noopener noreferrer" title={ko ? it.title : undefined}>
                    {ko ?? it.title}
                  </a>
                  <span className="nb-meta">{metaText(it, now, t)}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {all && items.length > SHOWN && (
        <button type="button" className="nb-more" aria-expanded={open} onClick={onToggle}>
          {open ? `${B.showLess} ↑` : `${B.showAll(items.length)} ↓`}
        </button>
      )}
    </div>
  );
}

/** '로이터 외 4곳 · 38분 전' */
function metaText(it: NewsItem, now: number, t: Dict): string {
  const min = it.time ? Math.max(0, Math.round((now - Date.parse(it.time)) / 60000)) : null;
  return [it.source + (it.others > 0 ? ` ${t.news.others(it.others)}` : ""), min != null ? t.status.ago(min) : null]
    .filter(Boolean)
    .join(" · ");
}
