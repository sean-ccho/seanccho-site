import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import { ME_TEXT } from "@/content/legal";
import { loginHref, PENDING_PATH } from "@/lib/authPaths";
import { getT } from "@/lib/lang";
import { NO_INDEX } from "@/lib/siteUrl";
import { getViewer, isApproved } from "@/lib/viewer";

/**
 * 승인 대기 (2026-11-29 가입 승인) — 처음 구글 로그인한 사람(등급 pending)은 관리자가 관리 › 회원 에서 승인할 때까지 이 화면만 본다
 * (proxy.ts 가 다른 주소를 여기로 보낸다). 승인되면 '다시 확인' → 오늘 화면. 신청 취소 = 내 정보 › 회원 탈퇴.
 */

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  return { title: ME_TEXT[lang].pendingTitle, robots: NO_INDEX };
}

export default async function PendingPage() {
  const [viewer, { lang, t }] = await Promise.all([getViewer(), getT()]);
  if (!viewer) redirect(loginHref(PENDING_PATH));
  if (isApproved(viewer.role)) redirect("/quant");
  const M = ME_TEXT[lang];
  return (
    <main className="container page login-page">
      <section className="card login-card" aria-labelledby="pending-title">
        <h1 id="pending-title">{M.pendingTitle}</h1>
        <p>{M.pendingBody(viewer.email || viewer.name)}</p>
        <p className="small muted">{M.pendingNext}</p>
        <div className="login-actions">
          {/* Link 가 아니라 <a> — 승인 뒤엔 머리(메뉴 · 시세 띠)까지 새로 그려야 하는데, Link 로 옮기면 layout 은 다시 안 그려져
              승인 대기 머리가 남는다 (2026-11-29 확인) */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/quant" className="btn btn--primary">{M.pendingCheck}</a>
          <form action={signOut}>
            <input type="hidden" name="next" value="/quant" />
            <button type="submit" className="btn">{t.auth.logout}</button>
          </form>
        </div>
        <p className="small login-legal">
          <Link href="/quant/me">{M.pendingCancel}</Link>
        </p>
      </section>
    </main>
  );
}
