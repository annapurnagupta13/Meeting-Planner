import "server-only";
import { env } from "./env";
import { db, loadMeeting, setSetting, getSetting, Meeting, StudentFeedback } from "./db";
import { sheetMeta, sheetBatchUpdate, sheetGet, sheetUpdate, sheetAppend } from "./google";
import { fmtDay, fmtTime, istDateInput } from "./time";

export const MEETINGS_TAB = "Meetings";
export const STUDENT_TAB = "Student Feedback";

export const MEETING_HEADERS = [
  "ID", "Status", "Date", "Time (IST)", "Duration (min)", "Mode", "Location",
  "Main contact", "Contact email", "WhatsApp", "Members", "People", "Agenda",
  "Follow-up of", "Requested by", "Booked on", "Calendar link", "Meet link",
  "My private note", "My rating", "Outcome", "My notes", "Action items", "Last updated",
];

/** Columns you can edit in the Sheet; edits flow back into the app. */
export const EDITABLE_COLUMNS: Record<string, { table: "meetings" | "admin_feedback"; field: string; kind?: "rating" }> = {
  "Location": { table: "meetings", field: "location" },
  "Agenda": { table: "meetings", field: "agenda" },
  "My private note": { table: "meetings", field: "private_note" },
  "My rating": { table: "admin_feedback", field: "rating", kind: "rating" },
  "My notes": { table: "admin_feedback", field: "notes" },
  "Action items": { table: "admin_feedback", field: "action_items" },
};

const STUDENT_HEADERS = ["Submitted", "Meeting ID", "Meeting date", "Email", "Stars", "Comment"];

const colLetter = (n: number) => { let s = ""; n++; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };

async function ensureTabs() {
  const ready = await getSetting<boolean>("sheet_ready_v1", false);
  if (ready) return;
  const meta = await sheetMeta(env.sheetId);
  const titles: string[] = (meta?.sheets || []).map((s: any) => s.properties.title);
  const reqs: unknown[] = [];
  for (const t of [MEETINGS_TAB, STUDENT_TAB]) if (!titles.includes(t)) reqs.push({ addSheet: { properties: { title: t, gridProperties: { frozenRowCount: 1 } } } });
  if (reqs.length) await sheetBatchUpdate(env.sheetId, reqs);
  await sheetUpdate(env.sheetId, `'${MEETINGS_TAB}'!A1:${colLetter(MEETING_HEADERS.length - 1)}1`, [MEETING_HEADERS]);
  await sheetUpdate(env.sheetId, `'${STUDENT_TAB}'!A1:F1`, [STUDENT_HEADERS]);
  await setSetting("sheet_ready_v1", true);
}

function meetingRow(m: Meeting, parentLabel: string): string[] {
  const s = new Date(m.starts_at);
  const fb = m.admin_feedback;
  return [
    m.id, m.status, istDateInput(s), fmtTime(s), String(m.duration_min), m.mode, m.location || "",
    m.contact_name, m.contact_email, m.contact_whatsapp,
    (m.members || []).map((x) => `${x.name} <${x.email}>${x.whatsapp ? " " + x.whatsapp : ""}`).join("; "),
    String(m.members?.length || 0), m.agenda, parentLabel, m.requested_by,
    new Date(m.created_at).toISOString().slice(0, 10), m.calendar_link || "", m.meet_link || "",
    m.private_note || "", fb?.rating ? String(fb.rating) : "", fb?.outcome || "", fb?.notes || "", fb?.action_items || "",
    new Date().toISOString().replace("T", " ").slice(0, 16) + " UTC",
  ];
}

/** Add or update this meeting's row. Never throws: errors are saved and shown on the dashboard. */
export async function syncMeetingToSheet(meetingId: string): Promise<void> {
  if (!env.sheetId) return;
  try {
    const m = await loadMeeting(meetingId);
    if (!m) return;
    if (m.status === "pending" || m.status === "declined") return; // only accepted meetings go on the Sheet
    await ensureTabs();
    let parentLabel = "";
    if (m.parent_meeting_id) {
      const { data: p } = await db().from("meetings").select("starts_at, contact_name").eq("id", m.parent_meeting_id).maybeSingle();
      if (p) parentLabel = `${p.contact_name} · ${fmtDay(p.starts_at)}`;
    }
    const row = meetingRow(m, parentLabel);
    const ids = await sheetGet(env.sheetId, `'${MEETINGS_TAB}'!A:A`);
    const idx = ids.findIndex((r) => r[0] === m.id);
    const last = colLetter(MEETING_HEADERS.length - 1);
    if (idx >= 1) await sheetUpdate(env.sheetId, `'${MEETINGS_TAB}'!A${idx + 1}:${last}${idx + 1}`, [row]);
    else await sheetAppend(env.sheetId, `'${MEETINGS_TAB}'!A1`, [row]);
    await setSetting("sheet_status", { ok: true, at: new Date().toISOString() });
  } catch (err: any) {
    await setSetting("sheet_status", { ok: false, at: new Date().toISOString(), message: String(err?.message || err).slice(0, 300) });
  }
}

export async function appendStudentFeedback(f: StudentFeedback, meetingStart: string) {
  if (!env.sheetId) return;
  try {
    await ensureTabs();
    await sheetAppend(env.sheetId, `'${STUDENT_TAB}'!A1`, [[
      new Date().toISOString().slice(0, 10), f.meeting_id, istDateInput(new Date(meetingStart)), f.email, String(f.rating ?? ""), f.comment || "",
    ]]);
  } catch (err: any) {
    await setSetting("sheet_status", { ok: false, at: new Date().toISOString(), message: String(err?.message || err).slice(0, 300) });
  }
}
