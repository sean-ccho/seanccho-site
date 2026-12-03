import { getLang } from "@/lib/lang";
import { getNewsBrief } from "@/lib/newsBrief";

export const dynamic = "force-dynamic";

/**
 * 오늘 탭 뉴스 카드 다시 받기 (2026-12-02, 사용자: "장 밖에도 저절로 바뀌게해줘 24시간") — NewsBriefView 가 탭이 보이는 동안
 * 5분마다 부른다. 페이지 전체를 다시 그리지 않고 뉴스만 (구글 RSS 는 lib/news.ts 의 5분 캐시라 구글에 더 묻지 않는다).
 * 로그인 · 승인한 사람만 (proxy.ts — /api 는 공개 목록에 없다). 언어는 쿠키라 CDN 에 두지 않는다.
 */
export async function GET() {
  const data = await getNewsBrief(await getLang());
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
