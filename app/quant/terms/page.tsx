import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { TERMS } from "@/content/legal";
import { getLang } from "@/lib/lang";

/** 이용약관 (2026-11-29) — 로그인 없이 열린다. 구글 로그인 앱 게시에 쓰는 주소. 글은 content/legal.ts. */

export async function generateMetadata(): Promise<Metadata> {
  return { title: TERMS[await getLang()].title };
}

export default async function TermsPage() {
  const lang = await getLang();
  return <LegalPage doc={TERMS[lang]} lang={lang} other="privacy" />;
}
