"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loginHref } from "@/lib/authPaths";
import { createSupabase } from "@/lib/supabase/server";
import { getViewer } from "@/lib/viewer";

const PAGE = "/quant/admin/users";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 관리자만 · 대상 id 확인 — 아니면 로그인 화면이나 잘못된 요청 안내로. */
async function adminTarget(form: FormData): Promise<string> {
  const me = await getViewer();
  if (!me || me.role !== "admin") redirect(loginHref(PAGE, { denied: !!me }));
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) redirect(`${PAGE}?msg=bad`);
  return id;
}

/**
 * 가입 승인 (2026-11-29) — 승인 대기 → 회원. 승인 대기인 줄만 바꾼다 (그 사이 지워졌거나 이미 승인됐으면 '바뀐 줄 없음').
 * DB 정책(관리자만 role 수정)이 한 번 더 확인한다. 승인된 사람은 다음 화면부터 바로 전체를 본다 (proxy.ts 가 매 요청 DB 등급을 읽는다).
 */
export async function approveAction(form: FormData): Promise<void> {
  const id = await adminTarget(form);
  const supabase = await createSupabase();
  if (!supabase) redirect(`${PAGE}?msg=fail`);
  const { data, error } = await supabase.from("profiles").update({ role: "user" }).eq("id", id).eq("role", "pending").select("id");
  if (error) {
    console.error("[admin/users] approve", error.message);
    redirect(`${PAGE}?msg=fail`);
  }
  if (!data?.length) redirect(`${PAGE}?msg=none`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?msg=approved`);
}

/**
 * 가입 거절 (2026-11-29) — 그 계정을 지운다 (DB 함수 admin_delete_user: 관리자만, 관리자 계정은 거절).
 * 같은 구글 계정으로 다시 로그인하면 새 신청이 된다.
 */
export async function rejectAction(form: FormData): Promise<void> {
  const id = await adminTarget(form);
  const supabase = await createSupabase();
  if (!supabase) redirect(`${PAGE}?msg=fail`);
  const { error } = await supabase.rpc("admin_delete_user", { target: id });
  if (error) {
    const kind = error.hint === "ADMIN" ? "bad" : error.code === "PGRST202" ? "notready" : "fail";
    console.error("[admin/users] reject", error.code, error.message);
    redirect(`${PAGE}?msg=${kind}`);
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?msg=rejected`);
}

/**
 * 등급 바꾸기 (2026-11-20) — 관리자만. 여기서 한 번 확인하고, DB 정책(관리자만 role 수정)이 또 확인하고,
 * 마지막 관리자를 내리면 DB 트리거가 거절한다 (supabase/migrations/20261120_profiles_roles.sql).
 * 결과는 주소의 msg 로 화면 위에 보여 준다.
 */
export async function setRoleAction(form: FormData): Promise<void> {
  const me = await getViewer();
  if (!me || me.role !== "admin") redirect(loginHref(PAGE, { denied: !!me }));
  const id = String(form.get("id") ?? "");
  const role = String(form.get("role") ?? "");
  if (!UUID.test(id) || (role !== "admin" && role !== "user")) redirect(`${PAGE}?msg=bad`);
  const supabase = await createSupabase();
  if (!supabase) redirect(`${PAGE}?msg=fail`);
  const { data, error } = await supabase.from("profiles").update({ role }).eq("id", id).select("id");
  if (error) {
    const last = error.hint === "LAST_ADMIN" || /last admin/i.test(error.message);
    if (!last) console.error("[admin/users] setRole", error.message);
    redirect(`${PAGE}?msg=${last ? "last" : "fail"}`);
  }
  if (!data?.length) redirect(`${PAGE}?msg=none`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?msg=${role === "admin" ? "up" : "down"}`);
}
