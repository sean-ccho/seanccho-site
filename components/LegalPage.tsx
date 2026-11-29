import Link from "next/link";
import { LEGAL_UPDATED, ME_TEXT, type LegalDoc } from "@/content/legal";
import type { Lang } from "@/lib/langCode";

/**
 * 개인정보처리방침 · 이용약관 화면 (2026-11-29) — 글은 content/legal.ts. 로그인 없이 열린다 (lib/authPaths.ts PUBLIC_PATHS).
 * 아래에 서로 가는 링크 (구글이 로그인 앱 게시 때 두 주소를 확인한다).
 */
export function LegalPage({ doc, lang, other }: { doc: LegalDoc; lang: Lang; other: "privacy" | "terms" }) {
  const M = ME_TEXT[lang];
  return (
    <main className="container page legal-page">
      <div className="page-title">
        <h1>{doc.title}</h1>
        <p>{doc.updated(LEGAL_UPDATED)}</p>
      </div>
      <article className="card legal-doc">
        <p>{doc.lead}</p>
        {doc.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            <ul>
              {s.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </article>
      <p className="small legal-links">
        {/* 로그인 안 했으면 /quant 가 로그인 화면으로 보낸다 */}
        <Link href="/quant">← {M.back}</Link>
        <Link href={`/quant/${other}`}>{other === "privacy" ? M.privacy : M.terms} →</Link>
      </p>
    </main>
  );
}
