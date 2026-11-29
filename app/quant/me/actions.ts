"use server";

import { redirect } from "next/navigation";
import { LOGIN_PATH, loginHref } from "@/lib/authPaths";
import { createSupabase } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

const PAGE = "/quant/me";

/**
 * 회원 탈퇴 (2026-11-29) — 로그인한 본인 계정만. DB 함수 public.delete_me() (supabase/migrations/20261129_delete_me.sql)가
 * auth.uid() 로 본인만 지우고 관리자는 거절한다 — 여기서도 한 번 먼저 거른다. 지운 뒤 이 브라우저의 로그인 쿠키를 지우고
 * 로그인 화면에 '탈퇴했어요' (bye=1). 이미 받아 둔 토큰은 다른 기기에서 길어야 1시간 더 열릴 수 있다 (토큰 만료까지).
 */
export async function deleteMyAccount(form: FormData): Promise<void> {
  const me = await getViewer();
  if (!me) redirect(loginHref(PAGE));
  if (me.role === "admin") redirect(`${PAGE}?msg=admin`);
  if (form.get("confirm") !== "1") redirect(`${PAGE}?msg=check`);
  const supabase = await createSupabase();
  if (!supabase) redirect(`${PAGE}?msg=fail`);
  const { error } = await supabase.rpc("delete_me");
  if (error) {
    // PGRST202 = 함수 없음 (SQL 아직 안 돌림)
    const kind = error.hint === "ADMIN" ? "admin" : error.code === "PGRST202" ? "notready" : "fail";
    console.error("[me] delete_me", error.code, error.message);
    redirect(`${PAGE}?msg=${kind}`);
  }
  const { error: outError } = await supabase.auth.signOut({ scope: "local" });
  if (outError) console.error("[me] signOut after delete", outError.message);
  redirect(`${LOGIN_PATH}?bye=1`);
}
