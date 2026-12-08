import "server-only";
import { db, loadMeeting, Meeting, Member } from "./db";
import { env } from "./env";
import { createEvent, updateEvent, deleteEvent, CalendarEventInput } from "./google";
import { syncMeetingToSheet } from "./sheet";
import * as mail from "./emails";
import { addMinutes, fmtDateTime } from "./time";
import { normalizePhone, PHONE_ERROR } from "./rules";

export interface MeetingEdits {
  starts_at: Date;
  duration_min: number;
  mode: "online" | "offline";
  location: string | null;
  agenda: string;
  private_note: string | null;
  members: Member[]; // first one is the main contact
}

export class UserError extends Error {}

/** Run a side effect (email etc.) without letting its failure undo the main action. */
async function soft(label: string, fn: () => Promise<unknown>) {
  try { await fn(); } catch (err) { console.error(`[${label}]`, err); }
}

function cleanMembers(members: Member[]): Member[] {
  const out = members
    .map((m, i) => ({ name: m.name.trim(), email: m.email.trim().toLowerCase(), whatsapp: (m.whatsapp || "").trim() || null, is_primary: i === 0, position: i }))
    .filter((m) => m.name || m.email);
  if (!out.length) throw new UserError("Add at least one member.");
  for (const m of out) {
    if (!m.name) throw new UserError("Every member needs a name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) throw new UserError(`"${m.email || m.name}" needs a valid email.`);
  }
  if (!out[0].whatsapp) throw new UserError("The main contact needs a WhatsApp number.");
  for (const m of out) {
    if (!m.whatsapp) continue;
    const p = normalizePhone(m.whatsapp);
    if (!p) throw new UserError(`${m.name}: ${PHONE_ERROR}`);
    m.whatsapp = p;
  }
  return out;
}

async function replaceMembers(meetingId: string, members: Member[]) {
  await db().from("members").delete().eq("meeting_id", meetingId);
  const { error } = await db().from("members").insert(members.map((m) => ({ ...m, meeting_id: meetingId })));
  if (error) throw error;
}

function eventInput(m: Meeting): CalendarEventInput {
  const people = (m.members || []).map((x) => `• ${x.name} <${x.email}>${x.whatsapp ? " · WhatsApp " + x.whatsapp : ""}`).join("\n");
  return {
    summary: `${env.adminName} × ${m.contact_name}${(m.members?.length || 1) > 1 ? ` +${(m.members!.length - 1)}` : ""}${m.is_followup ? " (follow-up)" : ""}`,
    description: `Agenda:\n${m.agenda}\n\nPeople:\n${people}\n\nManage: ${env.appUrl}/admin/meetings/${m.id}`,
    start: new Date(m.starts_at),
    end: addMinutes(m.starts_at, m.duration_min),
    attendees: (m.members || []).map((x) => x.email),
    location: m.mode === "offline" ? m.location : null,
    withMeet: m.mode === "online",
  };
}

async function saveEdits(id: string, e: MeetingEdits) {
  const members = cleanMembers(e.members);
  const { error } = await db().from("meetings").update({
    starts_at: e.starts_at.toISOString(),
    duration_min: e.duration_min,
    mode: e.mode,
    location: e.location?.trim() || null,
    agenda: e.agenda.trim(),
    private_note: e.private_note?.trim() || null,
    contact_name: members[0].name,
    contact_email: members[0].email,
    contact_whatsapp: members[0].whatsapp,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) throw error;
  await replaceMembers(id, members);
}

async function must(id: string): Promise<Meeting> {
  const m = await loadMeeting(id);
  if (!m) throw new UserError("Meeting not found.");
  return m;
}

// ---------------- Student-side ----------------

export async function createRequest(input: {
  starts_at: Date; mode: "online" | "offline"; agenda: string; members: Member[];
  duration_min: number; parent_meeting_id?: string | null; is_followup?: boolean;
}): Promise<Meeting> {
  const members = cleanMembers(input.members);
  const { data, error } = await db().from("meetings").insert({
    status: "pending",
    starts_at: input.starts_at.toISOString(),
    duration_min: input.duration_min,
    mode: input.mode,
    agenda: input.agenda.trim(),
    contact_name: members[0].name,
    contact_email: members[0].email,
    contact_whatsapp: members[0].whatsapp,
    is_followup: !!input.is_followup,
    parent_meeting_id: input.parent_meeting_id || null,
    requested_by: "student",
  }).select("id").single();
  if (error) throw error;
  await replaceMembers(data.id, members);
  const m = await must(data.id);
  await soft("email request received", () => mail.emailRequestReceived(m));
  await soft("email admin alert", () => mail.emailAdminNewRequest(m));
  return m;
}

// ---------------- Admin-side ----------------

async function scheduleOnCalendar(id: string) {
  const m = await must(id);
  const ev = m.google_event_id ? await updateEvent(m.google_event_id, eventInput(m)) : await createEvent(eventInput(m));
  await db().from("meetings").update({ google_event_id: ev.id, calendar_link: ev.htmlLink, meet_link: ev.meetLink }).eq("id", id);
}

export async function acceptMeeting(id: string, edits: MeetingEdits) {
  const before = await must(id);
  if (before.status !== "pending") throw new UserError("This request was already handled.");
  await saveEdits(id, edits);
  await scheduleOnCalendar(id); // if Google fails, the request stays pending so you can retry
  await db().from("meetings").update({ status: "accepted", updated_at: new Date().toISOString() }).eq("id", id);
  const m = await must(id);
  await syncMeetingToSheet(id);
  await soft("email accepted", () => mail.emailAccepted(m));
}

export async function createAdminMeeting(edits: MeetingEdits, parentId: string | null): Promise<string> {
  const members = cleanMembers(edits.members);
  const { data, error } = await db().from("meetings").insert({
    status: "pending",
    starts_at: edits.starts_at.toISOString(),
    duration_min: edits.duration_min,
    mode: edits.mode,
    agenda: edits.agenda.trim() || "Meeting scheduled by Annapurna",
    contact_name: members[0].name,
    contact_email: members[0].email,
    contact_whatsapp: members[0].whatsapp,
    is_followup: !!parentId,
    parent_meeting_id: parentId,
    requested_by: "admin",
  }).select("id").single();
  if (error) throw error;
  await acceptMeeting(data.id, edits);
  return data.id;
}

export async function updateAcceptedMeeting(id: string, edits: MeetingEdits) {
  const before = await must(id);
  if (before.status !== "accepted") throw new UserError("Only upcoming meetings can be edited this way.");
  await saveEdits(id, edits);
  await scheduleOnCalendar(id);
  await syncMeetingToSheet(id);
}

export async function declineMeeting(id: string, message: string) {
  const m = await must(id);
  if (m.status !== "pending") throw new UserError("This request was already handled.");
  await db().from("meetings").update({ status: "declined", status_message: message || null, updated_at: new Date().toISOString() }).eq("id", id);
  await soft("email declined", () => mail.emailDeclined(m, message));
}

export async function rescheduleMeeting(id: string, newStart: Date | null, message: string) {
  const before = await must(id);
  if (before.status !== "accepted") throw new UserError("Only upcoming meetings can be rescheduled.");
  if (!newStart) {
    // Let them choose: cancel this one and email them a link to pick a new slot.
    if (before.google_event_id) await deleteEvent(before.google_event_id);
    await db().from("meetings").update({ status: "cancelled", status_message: `Moved: student asked to pick a new time. ${message}`.trim(), updated_at: new Date().toISOString() }).eq("id", id);
    await syncMeetingToSheet(id);
    await soft("email reschedule choose", () => mail.emailRescheduleChoose(before, message));
    return;
  }
  await db().from("meetings").update({ starts_at: newStart.toISOString(), status_message: message ? `Rescheduled from ${fmtDateTime(before.starts_at)}: ${message}` : `Rescheduled from ${fmtDateTime(before.starts_at)}`, updated_at: new Date().toISOString() }).eq("id", id);
  await scheduleOnCalendar(id);
  const m = await must(id);
  await syncMeetingToSheet(id);
  await soft("email rescheduled", () => mail.emailRescheduled(m, before.starts_at, message));
}

export async function cancelMeeting(id: string, message: string) {
  const m = await must(id);
  if (m.status !== "accepted") throw new UserError("Only upcoming meetings can be cancelled.");
  if (m.google_event_id) await deleteEvent(m.google_event_id);
  await db().from("meetings").update({ status: "cancelled", status_message: message || null, updated_at: new Date().toISOString() }).eq("id", id);
  await syncMeetingToSheet(id);
  await soft("email cancelled", () => mail.emailCancelled(m, message));
}

export async function completeMeeting(id: string, f: {
  outcome: "completed" | "no_show";
  rating: number | null;
  notes: string;
  action_items: string;
  email_attendees: boolean;
  followup: "none" | "link" | "now";
  followup_start: Date | null;
  followup_mode: "online" | "offline";
}): Promise<string | null> {
  const m = await must(id);
  if (!["accepted", "completed", "no_show"].includes(m.status)) throw new UserError("This meeting can't be marked done.");
  const firstTime = m.status === "accepted";
  await db().from("admin_feedback").upsert({
    meeting_id: id, rating: f.rating, outcome: f.outcome, notes: f.notes.trim() || null,
    action_items: f.action_items.trim() || null, updated_at: new Date().toISOString(),
  });
  await db().from("meetings").update({ status: f.outcome, updated_at: new Date().toISOString() }).eq("id", id);
  await syncMeetingToSheet(id);

  let followupId: string | null = null;
  if (f.followup === "now") {
    if (!f.followup_start) throw new UserError("Pick a date and time for the follow-up.");
    followupId = await createAdminMeeting({
      starts_at: f.followup_start, duration_min: m.duration_min, mode: f.followup_mode,
      location: f.followup_mode === "offline" ? m.location : null,
      agenda: `Follow-up to ${fmtDateTime(m.starts_at)}.\n\n${f.action_items ? "Action items:\n" + f.action_items : m.agenda}`,
      private_note: null, members: m.members || [],
    }, id);
  }

  if (f.outcome === "completed" && firstTime) {
    // Every attendee gets a feedback link; action items are included if you ticked the box.
    const rows = (m.members || []).map((x) => ({ meeting_id: id, email: x.email }));
    const { data } = await db().from("student_feedback").insert(rows).select("email, token");
    await soft("email after meeting", () => mail.emailAfterMeeting(m, {
      actionItems: f.email_attendees ? f.action_items.trim() || null : null,
      feedbackLinks: (data || []) as { email: string; token: string }[],
      followupLink: f.followup === "link",
    }));
  } else if (f.followup === "link") {
    await soft("email follow-up link", () => mail.emailFollowupLink(m));
  }
  return followupId;
}
