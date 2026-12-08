"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db, setSetting, Member } from "@/lib/db";
import { parseIstInput } from "@/lib/time";
import * as ops from "@/lib/meetings";
import { DEFAULT_RULES } from "@/lib/slots";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function back(path: string, msg: { error?: string; ok?: string }): never {
  const q = new URLSearchParams(msg as Record<string, string>);
  redirect(`${path}${path.includes("?") ? "&" : "?"}${q}`);
}

function errMsg(err: unknown): string {
  if (err instanceof ops.UserError) return err.message;
  const m = String((err as any)?.message || err);
  if (m.includes("Google is not connected") || m.includes("token refresh failed")) return "Google isn't connected. Sign out and sign in again with Google.";
  console.error(err);
  return "Something went wrong: " + m.slice(0, 160);
}

function parseEdits(f: FormData): ops.MeetingEdits {
  const start = parseIstInput(str(f, "date"), str(f, "time"));
  if (!start) throw new ops.UserError("Choose a valid date and time.");
  const names = f.getAll("m_name").map(String);
  const emails = f.getAll("m_email").map(String);
  const was = f.getAll("m_whatsapp").map(String);
  const members: Member[] = names.map((name, i) => ({ name, email: emails[i] || "", whatsapp: was[i] || "", is_primary: i === 0, position: i }));
  const mode = str(f, "mode") === "offline" ? "offline" : "online";
  return {
    starts_at: start,
    duration_min: Math.min(240, Math.max(10, Number(str(f, "duration")) || 30)),
    mode,
    location: str(f, "location") || null,
    agenda: str(f, "agenda"),
    private_note: str(f, "private_note") || null,
    members,
  };
}

async function run(path: string, okMsg: string, fn: () => Promise<string | void>) {
  await requireAdmin();
  let target = path;
  try {
    const next = await fn();
    if (next) target = next;
  } catch (err) {
    back(path, { error: errMsg(err) });
  }
  revalidatePath("/admin", "layout");
  back(target, { ok: okMsg });
}

// ---------- Meetings ----------
export async function acceptAction(f: FormData) {
  const id = str(f, "id");
  await run(`/admin/meetings/${id}`, "Accepted. It's on your calendar and the Sheet, and the student has been emailed.", () => ops.acceptMeeting(id, parseEdits(f)));
}
export async function declineAction(f: FormData) {
  const id = str(f, "id");
  await run(`/admin/meetings/${id}`, "Declined. The student has been emailed.", () => ops.declineMeeting(id, str(f, "message")));
}
export async function updateAction(f: FormData) {
  const id = str(f, "id");
  await run(`/admin/meetings/${id}`, "Saved. Calendar invites and the Sheet are updated.", () => ops.updateAcceptedMeeting(id, parseEdits(f)));
}
export async function rescheduleAction(f: FormData) {
  const id = str(f, "id");
  const choose = str(f, "let_choose") === "on";
  await run(`/admin/meetings/${id}?tab=reschedule`, choose ? "Cancelled and emailed them a link to pick a new time." : "Rescheduled. Everyone has been emailed.", async () => {
    const start = choose ? null : parseIstInput(str(f, "date"), str(f, "time"));
    if (!choose && !start) throw new ops.UserError("Choose the new date and time.");
    await ops.rescheduleMeeting(id, start, str(f, "message"));
    return `/admin/meetings/${id}`;
  });
}
export async function cancelAction(f: FormData) {
  const id = str(f, "id");
  await run(`/admin/meetings/${id}?tab=cancel`, "Cancelled. Everyone has been emailed.", async () => {
    await ops.cancelMeeting(id, str(f, "message"));
    return `/admin/meetings/${id}`;
  });
}
export async function completeAction(f: FormData) {
  const id = str(f, "id");
  await run(`/admin/meetings/${id}?tab=done`, "Saved to the dashboard and the Sheet.", async () => {
    const followup = (["none", "link", "now"].includes(str(f, "followup")) ? str(f, "followup") : "none") as "none" | "link" | "now";
    const newId = await ops.completeMeeting(id, {
      outcome: str(f, "outcome") === "no_show" ? "no_show" : "completed",
      rating: Number(str(f, "rating")) || null,
      notes: str(f, "notes"),
      action_items: str(f, "action_items"),
      email_attendees: str(f, "email_attendees") === "on",
      followup,
      followup_start: followup === "now" ? parseIstInput(str(f, "fu_date"), str(f, "fu_time")) : null,
      followup_mode: str(f, "fu_mode") === "offline" ? "offline" : "online",
    });
    return newId ? `/admin/meetings/${newId}` : `/admin/meetings/${id}`;
  });
}
export async function createAction(f: FormData) {
  await run("/admin/new", "Scheduled. It's on your calendar and everyone has been emailed.", async () => {
    const id = await ops.createAdminMeeting(parseEdits(f), null);
    return `/admin/meetings/${id}`;
  });
}

// ---------- Availability ----------
export async function addRuleAction(f: FormData) {
  await run("/admin/availability", "Weekly hours added.", async () => {
    const days = f.getAll("weekday").map(Number).filter((d) => d >= 0 && d <= 6);
    const s = str(f, "start"), e = str(f, "end");
    if (!days.length) throw new ops.UserError("Pick at least one day.");
    if (!/^\d{2}:\d{2}$/.test(s) || !/^\d{2}:\d{2}$/.test(e) || s >= e) throw new ops.UserError("The end time must be after the start time.");
    const { data: existing } = await db().from("availability_rules").select("weekday").in("weekday", days).eq("start_time", s).eq("end_time", e);
    const have = new Set((existing || []).map((r: any) => r.weekday));
    const fresh = days.filter((d) => !have.has(d));
    if (!fresh.length) throw new ops.UserError("Those hours are already added.");
    const { error } = await db().from("availability_rules").insert(fresh.map((d) => ({ weekday: d, start_time: s, end_time: e })));
    if (error) throw error;
  });
}
export async function deleteRuleAction(f: FormData) {
  await run("/admin/availability", "Removed.", async () => { const ids = str(f, "id").split(",").filter((x) => /^[0-9a-f-]{36}$/i.test(x));
    if (ids.length) await db().from("availability_rules").delete().in("id", ids); });
}
export async function addExtraAction(f: FormData) {
  await run("/admin/availability", "Extra slot added.", async () => {
    const d = parseIstInput(str(f, "date"), str(f, "time"));
    if (!d) throw new ops.UserError("Choose a date and time.");
    await db().from("extra_slots").upsert({ starts_at: d.toISOString() }, { onConflict: "starts_at" });
  });
}
export async function deleteExtraAction(f: FormData) {
  await run("/admin/availability", "Removed.", async () => { await db().from("extra_slots").delete().eq("id", str(f, "id")); });
}
export async function addBlockAction(f: FormData) {
  await run("/admin/availability", "Dates blocked.", async () => {
    const s = str(f, "start_date"), e = str(f, "end_date") || s;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || e < s) throw new ops.UserError("Choose valid dates.");
    const { data: dup } = await db().from("blocked_dates").select("id").eq("start_date", s).eq("end_date", e).limit(1);
    if (dup && dup.length) throw new ops.UserError("Those dates are already blocked.");
    await db().from("blocked_dates").insert({ start_date: s, end_date: e, note: str(f, "note") || null });
  });
}
export async function deleteBlockAction(f: FormData) {
  await run("/admin/availability", "Unblocked.", async () => { await db().from("blocked_dates").delete().eq("id", str(f, "id")); });
}
export async function saveRulesAction(f: FormData) {
  await run("/admin/availability", "Settings saved.", async () => {
    const n = (k: string, d: number, min: number, max: number) => Math.min(max, Math.max(min, Number(str(f, k)) || d));
    await setSetting("slot_rules", {
      slot_minutes: n("slot_minutes", DEFAULT_RULES.slot_minutes, 10, 240),
      gap_minutes: n("gap_minutes", DEFAULT_RULES.gap_minutes, 0, 120),
      horizon_days: n("horizon_days", DEFAULT_RULES.horizon_days, 1, 90),
      min_notice_hours: n("min_notice_hours", DEFAULT_RULES.min_notice_hours, 0, 168),
    });
  });
}
