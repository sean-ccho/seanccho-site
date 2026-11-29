import { NextResponse, type NextRequest } from "next/server";
import { isAdminPath, isApiPath, isPendingPath, isPublicPath, loginHref, loginRequired, PENDING_PATH } from "@/lib/authPaths";
import { isLang, LANG_COOKIE } from "@/lib/langCode";
import { carryAuth, updateSession } from "@/lib/supabase/proxy";

/**
 * 언어 링크 (2026-11-19) — '?lang=en' · '?lang=ko' 가 붙은 주소는 그 언어를 쿠키에 1년 저장하고 같은 주소(lang 뺀)로 다시 보낸다.
 * 링크드인 · 이력서에 'https://…/quant?lang=en' 을 걸면 누가 열어도 영어로. 주소에 남겨 두면 KO|EN 버튼을 눌러도
 * 새로 그릴 때마다 lang 이 다시 덮어써서, 쿠키만 남기고 주소에서는 뺀다. 이상한 값(lang=fr)은 그냥 뺀다.
 */
function langLink(request: NextRequest, value: string): NextResponse {
  const url = request.nextUrl.clone();
  url.searchParams.delete("lang");
  const res = NextResponse.redirect(url);
  if (isLang(value)) res.cookies.set(LANG_COOKIE, value, { maxAge: 31_536_000, path: "/", sameSite: "lax" });
  return res;
}

/**
 * 모든 페이지 · API 요청 앞 (2026-11-20 구글 로그인으로 바꿈 — 그 전엔 SITE_PASSWORD 브라우저 로그인 창).
 * ① '?lang=' 링크 (페이지만) ② 로그인 쿠키 확인 · 만료 토큰 갱신 (lib/supabase/proxy.ts — 쿠키 없는 방문자는 Supabase 안 부름)
 * ③ 로그인 안 했으면 (2026-11-29 사이트 전체 — lib/authPaths.ts loginRequired) 페이지는 로그인 화면으로 (끝나면 다시 이 주소로),
 *    API 는 401. 로그인 화면 · 구글 콜백 · 자기 키로 막는 API 만 그냥 통과 (isPublicPath).
 *    API 를 여기서 막는 이유: 종목 목록 · 시세 · 회사 소개 응답은 CDN 에 캐시돼(public s-maxage) 함수 안에서 막으면 캐시가
 *    로그인 안 한 사람에게도 그대로 나간다. Vercel 은 proxy 를 캐시보다 먼저 돌린다.
 * 로그인 안 한 POST 등(GET · HEAD 말고)도 401 — Next 는 서버 액션이 아닌 POST 에도 페이지를 그려 줄 수 있어서 통과시키면 샌다.
 * (로그인 화면의 '구글로 계속하기' 는 로그인 화면 주소로 가서 위에서 통과.)
 * ④ 로그인했어도 승인 전이면 (2026-11-29 가입 승인 — DB 등급 pending · 줄 없음 · 못 읽음) '승인 대기' 화면과 내 정보(신청 취소)만,
 *    다른 페이지는 승인 대기 화면으로, API · POST 는 403.
 * 회원인지 관리자인지는 여기서 안 가른다 — 관리자 화면 · 서버 액션은 lib/viewer.ts 가 DB 등급을 확인한다.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const api = isApiPath(path);
  const read = request.method === "GET" || request.method === "HEAD";
  const lang = request.nextUrl.searchParams.get("lang");
  if (!api && lang !== null && request.method === "GET") return langLink(request, lang);
  const open = isPublicPath(path);
  const { response, userId, approved } = await updateSession(request, !open);
  if (open || approved) return response;
  // 내 Mac 에서 Supabase 없이 돌릴 때만 — 예전처럼 관리자 화면만 막는다
  if (!loginRequired() && !isAdminPath(path)) return response;
  if (userId && isPendingPath(path)) return response;
  if (api || !read) {
    const body = { ok: false, error: userId ? "approval required" : "login required" };
    return carryAuth(
      response,
      NextResponse.json(body, { status: userId ? 403 : 401, headers: { "cache-control": "private, no-store" } }),
    );
  }
  const to = new URL(userId ? PENDING_PATH : loginHref(path + request.nextUrl.search), request.url);
  const res = carryAuth(response, NextResponse.redirect(to));
  if (!res.headers.has("cache-control")) res.headers.set("cache-control", "private, no-store");
  return res;
}

export const config = {
  matcher: [
    // 페이지 · API 전부 — Next 내부 파일 · Vercel Analytics(/_vercel, 로그인 화면 방문도 세게) · 아이콘 ·
    // 링크 미리보기 그림(링크드인 등이 로그인 없이 읽는다) · robots.txt 같은 정적 파일은 빼고
    "/((?!_next/|_vercel/|favicon\\.ico|icon\\.svg|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|json|woff2?)$).*)",
  ],
};
