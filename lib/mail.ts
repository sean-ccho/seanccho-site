import "server-only";
import nodemailer from "nodemailer";

/**
 * 가입 신청 알림 메일 (2026-11-29, 사용자: 알림은 "gmail 로") — Gmail SMTP + 앱 비밀번호 (Project_1 알림 메일과 같은 방식).
 *
 * Vercel 환경변수 (공개 repo 라 주소 · 비밀번호는 코드에 안 적는다):
 *   GMAIL_USER          보내는 Gmail 주소
 *   GMAIL_APP_PASSWORD  그 계정의 앱 비밀번호 (Google 계정 › 보안 › 2단계 인증 › 앱 비밀번호)
 *   SIGNUP_NOTIFY_TO    받는 주소 (없으면 GMAIL_USER 로)
 *   SMTP_HOST / SMTP_PORT  보통 비워 둔다 (smtp.gmail.com:465). 내 Mac 확인 때만 가짜 메일 서버로.
 * 없으면 메일은 건너뛰고 로그만 남긴다 — 신청 목록은 관리 › 회원 에 그대로 보인다.
 */

type MailEnv = { user: string; pass: string; to: string; host: string; port: number };

function mailEnv(): MailEnv | null {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  const port = Number(process.env.SMTP_PORT || 465);
  return {
    user,
    pass,
    to: process.env.SIGNUP_NOTIFY_TO?.trim() || user,
    host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number.isFinite(port) && port > 0 ? port : 465,
  };
}

/** 메일 제목 · 본문에 넣는 남의 이름 — 줄바꿈 · 제어 문자를 빼고 짧게. */
function clean(value: string, max = 120): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
}

const TORONTO = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short",
});

/** 새 가입 신청 알림 — 보냈으면 true. 실패해도 로그인은 그대로 끝난다 (부르는 쪽이 after() 로 부른다). */
export async function sendSignupNotice(who: { name: string; email: string }, origin: string): Promise<boolean> {
  const env = mailEnv();
  if (!env) {
    console.warn("[mail] GMAIL_USER / GMAIL_APP_PASSWORD not set — signup notice skipped");
    return false;
  }
  const name = clean(who.name) || "(이름 없음)";
  const email = clean(who.email, 200);
  const link = `${origin}/quant/admin/users`;
  try {
    const transport = nodemailer.createTransport({
      host: env.host,
      port: env.port,
      secure: env.port === 465,
      auth: { user: env.user, pass: env.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    await transport.sendMail({
      from: { name: "SC Quant", address: env.user },
      to: env.to,
      subject: `[SC Quant] 새 가입 신청 — ${name}`,
      text: [
        "새 가입 신청이 들어왔어요.",
        "",
        `이름: ${name}`,
        `이메일: ${email}`,
        `신청 시각: ${TORONTO.format(new Date())} (토론토)`,
        "",
        `승인 · 거절: ${link}`,
        "승인하기 전까지 이 사람은 '승인 대기' 화면만 봐요. 거절하면 계정이 지워져요.",
      ].join("\n"),
    });
    return true;
  } catch (e) {
    console.error("[mail] signup notice failed", e instanceof Error ? e.message : e);
    return false;
  }
}
