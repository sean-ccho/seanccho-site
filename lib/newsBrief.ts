import { fmtDateTime } from "./format";
import type { Lang } from "./i18n";
import { getMarketNews, getTopNews, type NewsItem } from "./news";
import { newsTopics, type NewsTopic } from "./newsTopics";

/**
 * 오늘 탭 '오늘의 핵심 뉴스' 카드에 넘기는 자료 한 벌 (2026-12-02 NewsSection.NewsBrief 에서 떼어 냄).
 * 서버가 처음 그릴 때(NewsBrief)와 카드가 5분마다 다시 받을 때(/api/news/brief → NewsBriefView) 같은 함수를 쓴다.
 */
export type BriefItem = NewsItem & { rank: number; topics: NewsTopic[] };
export type BriefColKey = "us" | "world" | "kr" | "ca";

export type NewsBriefData = {
  cols: Record<BriefColKey, BriefItem[]>;
  /** 오늘 시황 한 줄 (한국 언론 · EN 은 영어 시황 기사) */
  wrap: BriefItem | null;
  /** 구글이 목록을 준 시각 (토론토, 이미 글자) */
  at: string | null;
  /** 서버가 만든 시각 (ms) — 'n분 전'이 서버 · 브라우저에서 같게, 둘 중 새 자료 고르기에도 */
  now: number;
};

export async function getNewsBrief(lang: Lang): Promise<NewsBriefData> {
  const [us, world, kr, ca] = await Promise.all([
    getMarketNews(lang),
    getTopNews("world", lang),
    getTopNews("kr", lang),
    getTopNews("ca", lang),
  ]);
  const tag = (x: NewsItem, i: number): BriefItem => ({ ...x, rank: i + 1, topics: newsTopics(x) });
  // 네 목록 중 가장 늦게 받은 시각 (ISO 라 글자 순 = 시간 순)
  const at = [us.at, world.at, kr.at, ca.at].filter((x): x is string => !!x).sort().pop() ?? null;
  return {
    cols: { us: us.top.map(tag), world: world.top.map(tag), kr: kr.top.map(tag), ca: ca.top.map(tag) },
    wrap: us.wrap ? tag(us.wrap, 0) : null,
    at: at ? fmtDateTime(at, lang) : null,
    now: Date.now(),
  };
}
