// 개인정보처리방침 · 이용약관 · 내 정보(회원 탈퇴) 글 (2026-11-29) — 구글 로그인 앱을 '게시'하려면 로그인 없이 열리는
// 방침 · 약관 주소가 필요하다 (/quant/privacy · /quant/terms, lib/authPaths.ts PUBLIC_PATHS).
// 문의 이메일은 넣지 않는다 (사용자가 고름: "3번으로 진행하자" — 연락처 대신 회원이 직접 탈퇴).
// 사이트가 실제로 저장하는 것과 맞아야 한다 — 저장하는 것이 바뀌면 여기와 UPDATED 를 같이 고친다
// (회원: supabase/migrations · lib/viewer.ts, 방문 기록: lib/visits.ts, 쿠키: lib/supabase/env.ts · lib/langCode.ts).

import type { Lang } from "@/lib/langCode";

export const LEGAL_UPDATED = "2026-11-29";

export type LegalSection = { h: string; items: string[] };
export type LegalDoc = { title: string; lead: string; updated: (d: string) => string; sections: LegalSection[] };

export const PRIVACY: Record<Lang, LegalDoc> = {
  ko: {
    title: "개인정보처리방침",
    lead: "SC · Quant (seancho.vercel.app)는 개인이 만들어 운영하는 주식 퀀트 대시보드예요. 운영자가 승인한 회원만 볼 수 있어요. 이 페이지는 사이트가 어떤 정보를 받고, 어디에 두고, 어떻게 지우는지 적은 거예요.",
    updated: (d) => `마지막으로 고친 날: ${d}`,
    sections: [
      {
        h: "구글 로그인으로 받는 정보",
        items: [
          "구글이 알려 주는 이메일 주소 · 이름 · 프로필 사진 주소만 받아요.",
          "Gmail · 드라이브 · 연락처 · 캘린더 같은 다른 구글 데이터는 요청하지 않고 볼 수도 없어요.",
          "비밀번호는 구글이 확인하고, 이 사이트로는 오지 않아요.",
        ],
      },
      {
        h: "회원 정보로 저장하는 것",
        items: [
          "이메일 · 이름 · 프로필 사진 주소 · 가입한 시각 · 마지막으로 로그인한 시각 · 등급(승인 대기 · 회원 · 관리자).",
          "처음 로그인하면 '가입 신청'(승인 대기)으로 저장되고, 운영자가 승인해야 사이트를 볼 수 있어요.",
          "저장 위치: Supabase (미국 동부 서버).",
          "쓰는 곳: 로그인 확인, 오른쪽 위 계정 메뉴에 이름 · 사진 보여 주기, 관리자의 회원 목록, 가입 신청이 오면 운영자에게 가는 알림 메일(이름 · 이메일).",
          "팔지 않고, 광고에 쓰지 않고, 다른 곳에 넘기지 않아요.",
        ],
      },
      {
        h: "방문 기록",
        items: [
          "어떤 화면을 언제 봤는지, 접속 위치로 짐작한 나라 · 지역 · 도시, 기기 · 브라우저 종류, 브라우저 언어 · 시간대 · 화면 크기, 어느 사이트에서 들어왔는지를 남겨요.",
          "회원 계정과 연결하지 않아요 — 브라우저에 저장된 무작위 번호로만 묶어요. 방문 기록에는 IP 주소를 저장하지 않아요.",
          "최근 5,000건과 날짜별 합계(최대 400일)만 남고 나머지는 지워져요. 저장 위치: Upstash (Vercel 연동).",
          "Vercel Web Analytics 의 쿠키 없는 방문 통계도 써요.",
        ],
      },
      {
        h: "쿠키와 브라우저 저장소",
        items: [
          "로그인 유지 쿠키 — 로그인한 동안만, 브라우저 스크립트가 못 읽게 막아 둬요.",
          "언어 선택 쿠키 (1년).",
          "화면 설정(필터 · 정렬 등)과 방문 기록용 무작위 번호는 브라우저 저장소(localStorage)에 — 브라우저에서 지우면 사라져요.",
        ],
      },
      {
        h: "함께 쓰는 서비스",
        items: [
          "Google — 로그인 · 가입 신청 알림 메일 (Gmail).",
          "Supabase — 로그인 처리 · 회원 정보 저장. 보안을 위해 로그인 기록(시각 · 접속 IP · 브라우저 정보)을 남겨요.",
          "Vercel — 사이트 호스팅 · 방문 통계. 서버 운영 기록에 요청 정보가 잠깐 남아요.",
          "Upstash — 방문 기록 저장.",
        ],
      },
      {
        h: "탈퇴와 정보 삭제",
        items: [
          "오른쪽 위 계정 메뉴 › 내 정보 › 회원 탈퇴 를 누르면 회원 정보가 바로 지워져요. 승인 전이면 가입 신청이 취소돼요.",
          "운영자가 가입 신청을 거절하면 그 계정 정보도 바로 지워져요.",
          "방문 기록은 계정과 연결돼 있지 않아 따로 지울 게 없어요. Supabase 의 보안용 로그인 기록은 Supabase 가 정한 기간 동안 남을 수 있어요.",
          "같은 구글 계정으로 다시 로그인하면 새 가입 신청이 돼요.",
        ],
      },
      {
        h: "바뀌면",
        items: ["이 페이지를 고치고 위 날짜를 바꿔요."],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    lead: "SC · Quant (seancho.vercel.app) is a stock quant dashboard built and run by one person. Only members approved by the operator can see it. This page explains what the site receives, where it is kept and how it is deleted.",
    updated: (d) => `Last updated: ${d}`,
    sections: [
      {
        h: "What Google sign-in gives us",
        items: [
          "Only the email address, name and profile picture link that Google shares.",
          "We never ask for, and cannot see, other Google data such as Gmail, Drive, Contacts or Calendar.",
          "Google checks your password; it never reaches this site.",
        ],
      },
      {
        h: "What we keep for members",
        items: [
          "Email, name, profile picture link, when you joined, when you last signed in, and your role (pending, member or admin).",
          "Your first sign-in is saved as a membership request (pending); you can see the site once the operator approves it.",
          "Where: Supabase (US East servers).",
          "Used for: checking sign-in, showing your name and picture in the account menu, the admin's member list, and a notice email (name and email) sent to the operator when you request membership.",
          "We don't sell it, use it for ads or pass it to anyone else.",
        ],
      },
      {
        h: "Visit logs",
        items: [
          "Which page was viewed and when, country / region / city guessed from the connection, device and browser type, browser language, time zone and screen size, and the site you came from.",
          "Not linked to your account — only to a random number stored in your browser. Visit logs don't store IP addresses.",
          "Only the latest 5,000 events and daily totals (up to 400 days) are kept. Where: Upstash (via Vercel).",
          "We also use Vercel Web Analytics, which counts visits without cookies.",
        ],
      },
      {
        h: "Cookies and browser storage",
        items: [
          "Sign-in cookies — only while you are signed in, and hidden from page scripts.",
          "A language cookie (1 year).",
          "View settings (filters, sorting, etc.) and the random visit number live in your browser's localStorage — clearing your browser data removes them.",
        ],
      },
      {
        h: "Services we use",
        items: [
          "Google — sign-in and membership-request notice emails (Gmail).",
          "Supabase — sign-in and member records. For security it keeps sign-in logs (time, IP address, browser details).",
          "Vercel — hosting and visit statistics. Its server logs briefly keep request details.",
          "Upstash — visit log storage.",
        ],
      },
      {
        h: "Leaving and deleting your data",
        items: [
          "Account menu (top right) › My info › Delete account removes your member record right away; before approval it cancels your request.",
          "If the operator declines your request, that account record is deleted right away too.",
          "Visit logs aren't linked to accounts, so there is nothing else to delete. Supabase's security sign-in logs may remain for the period Supabase sets.",
          "Signing in again with the same Google account sends a new membership request.",
        ],
      },
      {
        h: "Changes",
        items: ["We update this page and the date above."],
      },
    ],
  },
};

export const TERMS: Record<Lang, LegalDoc> = {
  ko: {
    title: "이용약관",
    lead: "이 사이트를 쓰면 아래 내용에 동의한 걸로 봐요.",
    updated: (d) => `마지막으로 고친 날: ${d}`,
    sections: [
      {
        h: "어떤 사이트인가",
        items: ["미국 · 캐나다 주식 자료를 모아 점수 · 차트 · 모델로 보여 주는 개인 연구용 사이트예요."],
      },
      {
        h: "투자 조언이 아니에요",
        items: [
          "화면의 점수 · 매수 후보 · 예측 모델 · 페이퍼 트레이딩은 연구 결과일 뿐, 사거나 팔라는 권유가 아니에요.",
          "투자 결정과 그 결과(손실 포함)는 본인 책임이에요.",
        ],
      },
      {
        h: "자료는 틀릴 수 있어요",
        items: [
          "Yahoo Finance · SEC · FINRA 같은 공개 자료로 만들어서 늦거나 빠지거나 틀릴 수 있어요.",
          "자료와 사이트는 아무 보장 없이 있는 그대로 제공해요.",
        ],
      },
      {
        h: "쓰는 법",
        items: [
          "개인적으로 보는 용도로만 써 주세요.",
          "화면이나 자료를 자동으로 대량으로 긁어 가거나, 다른 곳에 다시 올리거나 팔면 안 돼요 — 원래 자료에도 각자의 이용 조건이 있어요.",
        ],
      },
      {
        h: "계정",
        items: [
          "구글 계정으로 로그인하면 가입 신청이 되고, 운영자가 승인하면 회원이 돼요. 운영자는 이유를 밝히지 않고 신청을 거절할 수 있어요.",
          "운영자는 미리 알리지 않고 사이트를 바꾸거나 멈출 수 있고, 회원의 이용을 막거나 계정을 지울 수 있어요.",
          "언제든 내 정보 › 회원 탈퇴 로 직접 탈퇴할 수 있어요.",
        ],
      },
      {
        h: "책임",
        items: ["법이 허용하는 범위에서, 운영자는 이 사이트를 쓰다 생긴 손해에 책임지지 않아요."],
      },
      {
        h: "바뀌면",
        items: ["이 페이지를 고치고 위 날짜를 바꿔요. 바뀐 뒤에도 계속 쓰면 바뀐 약관에 동의한 걸로 봐요."],
      },
    ],
  },
  en: {
    title: "Terms of Use",
    lead: "By using this site you agree to the following.",
    updated: (d) => `Last updated: ${d}`,
    sections: [
      {
        h: "What this site is",
        items: ["A personal research site that collects US and Canadian stock data and shows it as scores, charts and models."],
      },
      {
        h: "Not investment advice",
        items: [
          "Scores, buy candidates, value models and paper trading on this site are research output, not a recommendation to buy or sell.",
          "Your investment decisions and their results, including losses, are your own responsibility.",
        ],
      },
      {
        h: "Data may be wrong",
        items: [
          "It is built from public sources such as Yahoo Finance, the SEC and FINRA, so it can be late, missing or wrong.",
          "The data and the site are provided as is, without any warranty.",
        ],
      },
      {
        h: "How you may use it",
        items: [
          "For your own personal viewing only.",
          "Don't scrape pages or data in bulk, republish or sell them — the original sources have their own terms too.",
        ],
      },
      {
        h: "Accounts",
        items: [
          "Signing in with a Google account sends a membership request; you become a member once the operator approves it. The operator may decline a request without giving a reason.",
          "The operator may change or stop the site, or restrict or delete any account, without notice.",
          "You can leave at any time from My info › Delete account.",
        ],
      },
      {
        h: "Liability",
        items: ["To the extent the law allows, the operator is not liable for any loss from using this site."],
      },
      {
        h: "Changes",
        items: ["We update this page and the date above. Using the site after a change means you accept the new terms."],
      },
    ],
  },
};

/** 내 정보 화면 · 계정 메뉴 · 로그인 화면 · 바닥글에 쓰는 짧은 글. */
export const ME_TEXT = {
  ko: {
    menu: "내 정보",
    back: "사이트로",
    privacy: "개인정보처리방침",
    terms: "이용약관",
    title: "내 정보",
    lead: "이 사이트가 내 계정에 대해 가진 정보예요.",
    email: "이메일",
    name: "이름",
    role: "등급",
    stored: "그 밖에 가입한 시각 · 마지막으로 로그인한 시각과 프로필 사진 주소를 저장해요. 방문 기록은 계정과 연결하지 않아요.",
    privacyLink: "개인정보처리방침 전체 보기 →",
    deleteTitle: "회원 탈퇴",
    deleteBody: "탈퇴하면 위 정보가 바로 지워지고 되돌릴 수 없어요 (승인 전이면 가입 신청이 취소돼요). 같은 구글 계정으로 다시 로그인하면 새 가입 신청이 돼요.",
    deleteCheck: "되돌릴 수 없다는 걸 알고 탈퇴할게요",
    deleteBtn: "회원 탈퇴",
    deleteConfirm: "정말 탈퇴할까요? 되돌릴 수 없어요.",
    adminNote: "관리자 계정은 여기서 탈퇴할 수 없어요 (사이트를 관리할 사람이 없어질 수 있어서). 먼저 관리 › 회원 에서 다른 관리자를 두고 이 계정을 회원으로 내려 주세요.",
    msg: {
      admin: "관리자 계정은 여기서 탈퇴할 수 없어요.",
      check: "확인 칸을 눌러 주세요.",
      notready: "탈퇴 기능이 아직 준비되지 않았어요 (Supabase 설정 전). 잠시 뒤 다시 해 주세요.",
      fail: "탈퇴하지 못했어요. 잠시 뒤 다시 해 주세요.",
    } as Record<string, string>,
    bye: "탈퇴했어요. 회원 정보가 지워졌어요.",
    pendingTitle: "가입 신청을 받았어요",
    pendingBody: (who: string) => `${who} 계정으로 가입을 신청했어요. 운영자가 승인하면 모든 화면을 볼 수 있어요.`,
    pendingNext: "승인되면 아래 '다시 확인'을 누르거나 이 화면을 새로 고쳐 주세요. 그 전까지는 이 화면만 보여요.",
    pendingCheck: "다시 확인",
    pendingCancel: "신청 취소 (내 정보 › 회원 탈퇴)",
  },
  en: {
    menu: "My info",
    back: "Back to the site",
    privacy: "Privacy Policy",
    terms: "Terms of Use",
    title: "My info",
    lead: "What this site keeps about your account.",
    email: "Email",
    name: "Name",
    role: "Role",
    stored: "We also keep when you joined, when you last signed in and your profile picture link. Visit logs aren't linked to your account.",
    privacyLink: "Read the full Privacy Policy →",
    deleteTitle: "Delete account",
    deleteBody: "Deleting removes the information above right away and can't be undone (before approval, it cancels your request). Signing in again with the same Google account sends a new request.",
    deleteCheck: "I understand this can't be undone",
    deleteBtn: "Delete account",
    deleteConfirm: "Delete your account? This can't be undone.",
    adminNote: "Admin accounts can't be deleted here (the site could be left without an admin). Make someone else admin in Admin › Members and demote this account first.",
    msg: {
      admin: "Admin accounts can't be deleted here.",
      check: "Please tick the confirmation box.",
      notready: "Account deletion isn't set up yet (Supabase step pending). Please try again later.",
      fail: "Couldn't delete the account. Please try again later.",
    } as Record<string, string>,
    bye: "Your account has been deleted.",
    pendingTitle: "Membership request received",
    pendingBody: (who: string) => `You requested membership as ${who}. You can see every page once the operator approves it.`,
    pendingNext: "Once approved, press 'Check again' or reload this page. Until then this is the only page you'll see.",
    pendingCheck: "Check again",
    pendingCancel: "Cancel request (My info › Delete account)",
  },
} satisfies Record<Lang, unknown>;
