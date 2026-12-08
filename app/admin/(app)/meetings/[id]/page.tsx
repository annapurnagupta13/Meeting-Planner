import { notFound } from "next/navigation";
import { db, loadMeeting, StudentFeedback } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDateTime, fmtDayLong, fmtTime, addMinutes, istDateInput, istTimeInput } from "@/lib/time";
import MeetingFields from "@/components/MeetingFields";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";
import { acceptAction, declineAction, updateAction, rescheduleAction, cancelAction, completeAction } from "@/app/admin/actions";
import { statusLabel } from "@/lib/labels";

export const dynamic = "force-dynamic";

const waLink = (n: string) => `https://wa.me/${n.replace(/[^\d]/g, "")}`;

export default async function MeetingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const m = await loadMeeting(id);
  if (!m) notFound();
  const { data: sfData } = await db().from("student_feedback").select("*").eq("meeting_id", id).order("created_at");
  const sfs = (sfData || []) as StudentFeedback[];
  let parent: { id: string; contact_name: string; starts_at: string } | null = null;
  if (m.parent_meeting_id) {
    const { data } = await db().from("meetings").select("id, contact_name, starts_at").eq("id", m.parent_meeting_id).maybeSingle();
    parent = data;
  }
  const tab = sp.tab || "details";
  const end = addMinutes(m.starts_at, m.duration_min);
  const isPast = end.getTime() < Date.now();
  const fb = m.admin_feedback;

  const Tab = ({ k, label }: { k: string; label: string }) => (
    <a className={`btn btn-sm ${tab === k ? "btn-primary" : ""}`} href={`/admin/meetings/${id}?tab=${k}`}>{label}</a>
  );

  return (
    <>
      <div className="row between">
        <div className="stack-sm" style={{ gap: 4 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className={`chip ${m.status === "pending" ? "chip-warn" : m.status === "accepted" ? "chip-accent" : ""}`}>{statusLabel[m.status]}</span>
            {m.is_followup && <span className="chip chip-accent">Follow-up</span>}
            <span className="small muted">Booked {fmtDateTime(m.created_at)}{m.requested_by === "admin" ? " by you" : ""}</span>
          </div>
          <h1 style={{ fontSize: 28 }}>{m.contact_name}{(m.members?.length || 1) > 1 ? ` + ${m.members!.length - 1}` : ""}</h1>
          <div className="muted">{fmtDayLong(m.starts_at)} · {fmtTime(m.starts_at)} – {fmtTime(end)} · {m.mode === "online" ? "Online" : "Offline"}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn" href={waLink(m.contact_whatsapp)} target="_blank">WhatsApp {m.contact_name.split(" ")[0]}</a>
          {m.calendar_link && <a className="btn" href={m.calendar_link} target="_blank">Google Calendar ↗</a>}
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      {m.status_message && <div className="panel small">{m.status_message}</div>}

      {m.status === "accepted" && (
        <div className="row" style={{ gap: 6 }}>
          <Tab k="details" label="Details" /><Tab k="edit" label="Edit details" /><Tab k="reschedule" label="Reschedule" /><Tab k="cancel" label="Cancel" /><Tab k="done" label={isPast ? "Mark done ●" : "Mark done"} />
        </div>
      )}
      {(m.status === "completed" || m.status === "no_show") && (
        <div className="row" style={{ gap: 6 }}><Tab k="details" label="Details" /><Tab k="done" label="Edit my feedback" /></div>
      )}

      {/* ---------- Pending: review & accept ---------- */}
      {m.status === "pending" && (
        <div className="cols">
          <form action={acceptAction} className="card main stack" style={{ gap: 20 }}>
            <input type="hidden" name="id" value={m.id} />
            <h2>Review and accept</h2>
            <p className="muted small" style={{ margin: 0 }}>Edit anything before accepting. Attendees see the final version.</p>
            <MeetingFields m={m} />
            <div className="panel small stack-sm" style={{ gap: 2 }}>
              <b>When you accept:</b>
              <span>✓ A Google Calendar event is created with every member invited{m.mode === "online" ? " (plus a Meet link)" : ""}</span>
              <span>✓ A row is added to your Google Sheet</span>
              <span>✓ Everyone gets a confirmation email</span>
            </div>
            <SubmitButton style={{ alignSelf: "flex-end" }} pendingText="Scheduling…">Accept &amp; schedule</SubmitButton>
          </form>
          <form action={declineAction} className="card side stack">
            <input type="hidden" name="id" value={m.id} />
            <h2>Decline</h2>
            <label className="label">Message to {m.contact_name.split(" ")[0]} <span className="hint">Optional. Sent by email.</span>
              <textarea className="textarea" name="message" rows={3} placeholder="Sorry, I'm travelling that week. Could you pick a slot after the 20th?" />
            </label>
            <SubmitButton className="btn btn-warn" pendingText="Declining…">Decline with message</SubmitButton>
          </form>
        </div>
      )}

      {/* ---------- Details ---------- */}
      {m.status !== "pending" && tab === "details" && (
        <div className="cols">
          <section className="card main stack">
            <div className="stack-sm"><b>Where</b><div>{m.mode === "online" ? (m.meet_link ? <a href={m.meet_link} target="_blank">{m.meet_link}</a> : "Google Meet") : m.location || <span className="muted">Not set yet. Agree it on WhatsApp, then add it under Edit details.</span>}</div></div>
            <div className="stack-sm"><b>Members ({m.members?.length})</b>
              {m.members?.map((x) => (
                <div key={x.id} className="panel" style={{ padding: "10px 12px" }}>
                  <div className="bold">{x.name} {x.is_primary && <span className="small muted" style={{ fontWeight: 400 }}>· main contact</span>}</div>
                  <div className="small"><a href={`mailto:${x.email}`}>{x.email}</a>{x.whatsapp && <> · <a href={waLink(x.whatsapp)} target="_blank">WhatsApp {x.whatsapp}</a></>}</div>
                </div>
              ))}
            </div>
            <div className="stack-sm"><b>Agenda (from student)</b><div style={{ whiteSpace: "pre-line" }}>{m.agenda}</div></div>
            <div className="stack-sm"><b>My private note</b><div style={{ whiteSpace: "pre-line" }} className={m.private_note ? "" : "muted"}>{m.private_note || "None"}</div></div>
            {parent && <div className="small">Follow-up of <a href={`/admin/meetings/${parent.id}`}>{parent.contact_name} · {fmtDateTime(parent.starts_at)}</a></div>}
          </section>
          <section className="card side stack">
            <h2>Feedback</h2>
            {fb ? (
              <div className="stack-sm">
                <div><b>My rating:</b> {fb.rating ? "★".repeat(fb.rating) + "☆".repeat(5 - fb.rating) : "—"} · {fb.outcome === "no_show" ? "No-show" : "Completed"}</div>
                {fb.notes && <div style={{ whiteSpace: "pre-line" }}>{fb.notes}</div>}
                {fb.action_items && <><b className="small">Action items</b><div style={{ whiteSpace: "pre-line" }}>{fb.action_items}</div></>}
              </div>
            ) : <div className="muted">{m.status === "accepted" ? "After the meeting, click Mark done to add your feedback." : "No feedback."}</div>}
            <b>From students</b>
            {sfs.length === 0 && <div className="muted small">Feedback links are emailed when you mark the meeting done.</div>}
            {sfs.map((f) => (
              <div key={f.id} className="panel small stack-sm" style={{ gap: 2 }}>
                <div className="row between"><span>{f.email}</span><span style={{ color: "var(--accent)" }}>{f.rating ? "★".repeat(f.rating) : f.submitted_at ? "" : "Not answered yet"}</span></div>
                {f.comment && <div style={{ color: "var(--ink-2)" }}>{f.comment}</div>}
              </div>
            ))}
          </section>
        </div>
      )}

      {/* ---------- Edit ---------- */}
      {m.status === "accepted" && tab === "edit" && (
        <form action={updateAction} className="card stack" style={{ gap: 20, maxWidth: 900 }}>
          <input type="hidden" name="id" value={m.id} />
          <h2>Edit details</h2>
          <MeetingFields m={m} />
          <div className="small muted">Saving updates the calendar invite for everyone (added or removed members get notified by Google) and the Sheet. To move the time and email a note, use Reschedule instead.</div>
          <SubmitButton style={{ alignSelf: "flex-end" }}>Save changes</SubmitButton>
        </form>
      )}

      {/* ---------- Reschedule ---------- */}
      {m.status === "accepted" && tab === "reschedule" && (
        <form action={rescheduleAction} className="card stack" style={{ maxWidth: 640 }}>
          <input type="hidden" name="id" value={m.id} />
          <h2>Reschedule</h2>
          <div className="grid2">
            <label className="label">New date<input className="input" type="date" name="date" defaultValue={istDateInput(new Date(m.starts_at))} /></label>
            <label className="label">New time (IST)<input className="input" type="time" name="time" defaultValue={istTimeInput(new Date(m.starts_at))} /></label>
          </div>
          <label className="row" style={{ gap: 10 }}><input type="checkbox" name="let_choose" style={{ width: 20, height: 20, accentColor: "var(--accent)" }} />Let them choose instead (cancels this time and emails a link with my open slots)</label>
          <label className="label">Message to attendees<textarea className="textarea" name="message" rows={3} placeholder="Something urgent came up at my end. Sorry for the short notice!" /></label>
          <div className="panel small">This moves the Google Calendar event, updates the Sheet and emails all {m.members?.length} members.</div>
          <SubmitButton style={{ alignSelf: "flex-end" }} pendingText="Rescheduling…">Reschedule &amp; notify</SubmitButton>
        </form>
      )}

      {/* ---------- Cancel ---------- */}
      {m.status === "accepted" && tab === "cancel" && (
        <form action={cancelAction} className="card stack" style={{ maxWidth: 640 }}>
          <input type="hidden" name="id" value={m.id} />
          <h2>Cancel meeting</h2>
          <label className="label">Message to attendees<textarea className="textarea" name="message" rows={3} placeholder="I'm sorry, I have to cancel. Please book a new time that suits you." /></label>
          <div className="panel small">This cancels the Google Calendar event, marks it cancelled in the Sheet and emails all {m.members?.length} members with a link to book again.</div>
          <SubmitButton className="btn btn-danger" style={{ alignSelf: "flex-end" }} pendingText="Cancelling…">Cancel meeting &amp; notify</SubmitButton>
        </form>
      )}

      {/* ---------- Mark done / feedback ---------- */}
      {["accepted", "completed", "no_show"].includes(m.status) && tab === "done" && (
        <form action={completeAction} className="card stack" style={{ maxWidth: 760, gap: 20 }}>
          <input type="hidden" name="id" value={m.id} />
          <h2>{m.status === "accepted" ? "Mark as done" : "Edit my feedback"}</h2>
          <div className="grid2">
            <label className="label">How did it go?
              <select className="select" name="rating" defaultValue={String(fb?.rating || "")}>
                <option value="">No rating</option>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
              </select>
            </label>
            <label className="label">Outcome
              <select className="select" name="outcome" defaultValue={fb?.outcome || "completed"}>
                <option value="completed">Completed</option>
                <option value="no_show">No-show</option>
              </select>
            </label>
          </div>
          <label className="label">My feedback / notes <span className="hint">Private. Synced to the Sheet.</span><textarea className="textarea" name="notes" rows={4} defaultValue={fb?.notes || ""} /></label>
          <label className="label">Action items for them<textarea className="textarea" name="action_items" rows={3} defaultValue={fb?.action_items || ""} placeholder={"1. Interview 15 students this week\n2. Draft a one-page vendor pitch"} /></label>
          {m.status === "accepted" && (<>
            <label className="row" style={{ gap: 10 }}><input type="checkbox" name="email_attendees" defaultChecked style={{ width: 20, height: 20, accentColor: "var(--accent)" }} />Include the action items in the email to attendees (my notes stay private)</label>
            <div className="panel small">Each attendee also gets a feedback link (stars and a comment, saved with their email).</div>
          </>)}
          <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="bold" style={{ marginBottom: 8 }}>Follow-up</legend>
            <label className="choice" style={{ flexDirection: "row", gap: 10 }}><input type="radio" name="followup" value="none" defaultChecked style={{ accentColor: "var(--accent)" }} /> No follow-up</label>
            <label className="choice" style={{ flexDirection: "row", gap: 10 }}><input type="radio" name="followup" value="link" style={{ accentColor: "var(--accent)" }} /><span><b>Let them pick a slot</b><br /><span className="small muted">Email their private follow-up link. You still approve it.</span></span></label>
            <label className="choice" style={{ flexDirection: "row", gap: 10 }}><input type="radio" name="followup" value="now" style={{ accentColor: "var(--accent)" }} /><span><b>Schedule it now</b><br /><span className="small muted">Same members. Goes straight to Calendar and the Sheet.</span></span></label>
            <div className="grid3" style={{ paddingLeft: 4 }}>
              <input className="input" type="date" name="fu_date" aria-label="Follow-up date" />
              <input className="input" type="time" name="fu_time" aria-label="Follow-up time" />
              <select className="select" name="fu_mode" aria-label="Follow-up mode" defaultValue={m.mode}><option value="online">Online</option><option value="offline">Offline</option></select>
            </div>
          </fieldset>
          <SubmitButton style={{ alignSelf: "flex-end" }}>Save &amp; sync to Sheet</SubmitButton>
        </form>
      )}
      <p className="small muted">Meeting ID {m.id} · <a href={`${env.appUrl}/f/${m.followup_token}`} target="_blank">their private follow-up link</a></p>
    </>
  );
}
