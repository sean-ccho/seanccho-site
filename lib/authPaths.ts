import { supabaseEnv } from "./supabase/env";

/**
 * 로그인 관련 주소 (2026-11-20) — proxy.ts · 서버 액션 · 화면이 같이 쓴다 (proxy 에서도 쓰므로 server-only 아님).
 */

/**
 * 사이트 전체 로그인 (2026-11-29, 사용자: "우리웹사이트 전체적으로 로그인없으면 못들어오게") — 로그인 안 한 사람은
 * 로그인 화면만 본다. 그 전엔 관리자 화면(ADMIN_PATHS)만 로그인이 필요했고 나머지는 누구나 봤다.
 * Vercel(운영 · 미리보기)에서는 늘 켜져 있다 — Supabase 환경변수가 빠져도 열리지 않고 로그인 화면이 '설정 안 됨'을 보여 준다.
 * 내 Mac 에서 Supabase 환경변수 없이 돌릴 때만 꺼진다 (로그인할 방법이 없어 아무것도 못 보게 되니까).
 */
export function loginRequired(): boolean {
  return process.env.VERCEL === "1" || supabaseEnv() !== null;
}

/**
 * 로그인 없이 여는 주소 — 로그인 화면 · 구글에서 돌아오는 곳 · 자기 비밀 키로 따로 막는 API(Vercel 크론 · Project_1 CI) ·
 * 방문 기록(받기만 하고 아무것도 안 돌려준다 — 로그인 화면 방문도 관리 › 방문자에 남게).
 * 링크 미리보기 그림 · robots.txt · 아이콘 같은 파일은 proxy.ts matcher 에서 아예 빠진다.
 * 개인정보처리방침 · 이용약관 (2026-11-29) — 구글 로그인 앱을 게시하려면 로그인 없이 열려야 한다.
 */
const PUBLIC_PATHS = [
  "/quant/login", "/quant/privacy", "/quant/terms", "/auth", "/api/keepalive", "/api/revalidate", "/api/visit",
] as const;

export function isPublicPath(path: string): boolean {
  const p = path.split(/[?#]/, 1)[0];
  return PUBLIC_PATHS.some((base) => p === base || p.startsWith(`${base}/`));
}

export function isApiPath(path: string): boolean {
  return path === "/api" || path.startsWith("/api/");
}

/**
 * 승인 대기 (2026-11-29 가입 승인) — 처음 구글 로그인한 사람은 관리자가 승인할 때까지 이 화면과 내 정보(신청 취소 = 탈퇴)만 본다.
 */
export const PENDING_PATH = "/quant/pending";
const PENDING_OK = [PENDING_PATH, "/quant/me"] as const;

export function isPendingPath(path: string): boolean {
  const p = path.split(/[?#]/, 1)[0];
  return PENDING_OK.some((base) => p === base || p.startsWith(`${base}/`));
}

/**
 * 관리자만 여는 주소 — 내계좌 묶음 전부(내 계좌 · 관심종목 · PT-1 · PT-스윙 · PT 거래로그) + 관리. 예측 모델은 2026-11-17 부터 공개.
 * PT-1 · PT 거래로그도 2026-11-24 부터 관리자만 (사용자: "다른사람들은 내계좌탭이 아예 안보이게"). PT-스윙은 2026-11-29 추가.
 */
export const ADMIN_PATHS = ["/quant/account", "/quant/watchlist", "/quant/pt1", "/quant/swing", "/quant/trades",
  "/quant/admin"] as const;

export const LOGIN_PATH = "/quant/login";

export function isAdminPath(path: string): boolean {
  const p = path.split(/[?#]/, 1)[0];
  return ADMIN_PATHS.some((base) => p === base || p.startsWith(`${base}/`));
}

/**
 * 로그인 뒤 돌아갈 주소 — 이 사이트 안의 경로만 받는다 ('/quant/account?x=1').
 * '//evil.com' · '/\evil.com' (브라우저가 다른 사이트로 읽는다) · 'https://…' · 제어 문자 · 이상한 값은 fallback.
 */
export function safeNext(value: unknown, fallback = "/quant"): string {
  if (typeof value !== "string" || value.length > 2000) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return fallback;
  return value;
}

/**
 * 브라우저가 연 주소의 앞부분 ('https://seancho.vercel.app' · 미리보기 · 내 Mac) — Vercel 이 붙여 주는 x-forwarded-host 를 먼저.
 * 로그인 쿠키는 주소마다 따로라, 구글에서 돌아올 곳과 로그인 뒤 보낼 곳을 브라우저가 연 그 주소로 맞춘다.
 */
export function requestOrigin(h: Headers): string | null {
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  return `${proto}://${host}`;
}

/** 로그인 화면 주소 ('/quant/login?next=…' · 관리자가 아니면 denied=1). 첫 화면('/')은 어차피 /quant 로 가니 바로 /quant. */
export function loginHref(next: string, opts: { denied?: boolean; error?: string } = {}): string {
  const q = new URLSearchParams();
  if (opts.denied) q.set("denied", "1");
  if (opts.error) q.set("error", opts.error);
  const to = safeNext(next);
  q.set("next", to === "/" ? "/quant" : to);
  return `${LOGIN_PATH}?${q.toString()}`;
}
