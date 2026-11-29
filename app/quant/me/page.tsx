import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ME_TEXT } from "@/content/legal";
import { getT } from "@/lib/lang";
import { NO_INDEX } from "@/lib/siteUrl";
import { requireMember } from "@/lib/viewer";
import { deleteMyAccount } from "./actions";

/**
 * 내 정보 (2026-11-29) — 계정 메뉴 › 내 정보. 사이트가 내 계정에 대해 가진 정보 + 회원 탈퇴 (문의 이메일 대신 회원이 직접 지운다).
 * 관리자는 탈퇴 버튼 없이 안내만 (DB 함수도 관리자는 거절한다).
 */

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  return { title: ME_TEXT[lang].title, robots: NO_INDEX };
}

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function MePage({ searchParams }: { searchParams: Search }) {
  const viewer = await requireMember("/quant/me");
  const [{ lang, t }, sp] = await Promise.all([getT(), searchParams]);
  const M = ME_TEXT[lang];
  const msgKey = Array.isArray(sp.msg) ? sp.msg[0] : sp.msg;
  const msg = msgKey ? M.msg[msgKey] : undefined;
  const admin = viewer.role === "admin";
  return (
    <main className="container page me-page">
      <div className="page-title">
        <h1>{M.title}</h1>
        <p>{M.lead}</p>
      </div>
      {msg && <p className="form-msg form-msg--bad" role="alert">{msg}</p>}
      <section className="card me-card">
        <dl className="me-info">
          <dt>{M.email}</dt>
          <dd>{viewer.email || "—"}</dd>
          <dt>{M.name}</dt>
          <dd>{viewer.name}</dd>
          <dt>{M.role}</dt>
          <dd>{admin ? t.auth.roleAdmin : viewer.role === "user" ? t.auth.roleUser : t.auth.rolePending}</dd>
        </dl>
        <p className="small muted">{M.stored}</p>
        <p className="small">
          <Link href="/quant/privacy">{M.privacyLink}</Link>
        </p>
      </section>
      <section className="card me-card" aria-labelledby="me-delete">
        <h2 id="me-delete">{M.deleteTitle}</h2>
        {admin ? (
          <p className="small muted">{M.adminNote}</p>
        ) : (
          <form action={deleteMyAccount} className="me-delete">
            <p className="small">{M.deleteBody}</p>
            <label className="me-check">
              <input type="checkbox" name="confirm" value="1" required />
              {M.deleteCheck}
            </label>
            <div>
              <ConfirmSubmit confirm={M.deleteConfirm} className="btn btn--danger">{M.deleteBtn}</ConfirmSubmit>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
