import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PRIVACY } from "@/content/legal";
import { getLang } from "@/lib/lang";

/** 개인정보처리방침 (2026-11-29) — 로그인 없이 열린다. 구글 로그인 앱 게시에 쓰는 주소. 글은 content/legal.ts. */

export async function generateMetadata(): Promise<Metadata> {
  return { title: PRIVACY[await getLang()].title };
}

export default async function PrivacyPage() {
  const lang = await getLang();
  return <LegalPage doc={PRIVACY[lang]} lang={lang} other="terms" />;
}
