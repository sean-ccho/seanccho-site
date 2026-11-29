import Link from "next/link";
import type { Dict } from "@/lib/i18n";

/**
 * 내계좌 아래 탭 (2026-10-29) — 계좌 화면을 스크리너·차트·분석 메뉴와 떼어 한 묶음으로.
 * 모든 탭이 관리자만 (2026-11-24 — 그 전엔 PT-1·PT 거래로그는 공개). 자물쇠는 실제 돈(앞 둘) 표시.
 * 예측 모델은 2026-11-16 매수 후보 아래 탭으로 옮겼다 (PickTabs).
 * PT-스윙(2달 스윙 시험 계좌)은 2026-11-29 PT-1 옆에.
 * 위 메뉴의 '내계좌'는 이 주소들 어디에서든 켜진다 (QuantNav).
 */
export const ACCOUNT_TABS = [
  { key: "account", href: "/quant/account", lock: true },
  { key: "watchlist", href: "/quant/watchlist", lock: true },
  { key: "pt1", href: "/quant/pt1", lock: false },
  { key: "swing", href: "/quant/swing", lock: false },
  { key: "trades", href: "/quant/trades", lock: false },
] as const;

export type AccountTab = (typeof ACCOUNT_TABS)[number]["key"];

export function AccountTabs({ current, t }: { current: AccountTab; t: Dict }) {
  return (
    // 탭 5개 (PT-스윙 추가, 2026-11-29) — 폰에서 '관심종/목' · 'PT 거래로/그' 처럼 낱말 중간에서 끊기지 않게 글자 길이만큼 (--fit)
    <nav aria-label={t.nav.acctMenu} className="sub-tabs sub-tabs--fit">
      {ACCOUNT_TABS.map((tab) => (
        // 관리자 페이지는 미리 읽지 않는다 · 실제 돈(앞 둘)은 자물쇠로 구분
        <Link key={tab.key} href={tab.href} aria-current={tab.key === current ? "page" : undefined}
          prefetch={tab.lock ? false : undefined}>
          {t.nav.acctTabs[tab.key]}
          {tab.lock && (
            <svg className="sub-tabs__lock" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" fill="none"
              stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          )}
        </Link>
      ))}
    </nav>
  );
}
