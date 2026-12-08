import { db, normalize, Meeting, StudentFeedback } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDay, fmtTime, fmtDateTime, istParts, fromIst } from "@/lib/time";
import Flash from "@/components/Flash";
import CopyLink from "@/components/CopyLink";

export const dynamic = "force-dynamic";

const stars = (n: number | null | undefined) => (n ? "★".repeat(n) + "☆".repeat(5 - n) : "—");

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const now = new Date();
  const p = istParts(now);
  const monthStart = fromIst(p.y, p.m, 1).toISOString();
  const weekAhead = new Date(now.getTime() + 7 * 86400000).toISOString();

  const [pendingQ, upcomingQ, doneQ, followQ, fbQ, sfQ] = await Promise.all([
    db().from("meetings").select("*, members(*)").eq("status", "pending").order("starts_at"),
    db().from("meetings").select("*, members(*)").eq("status", "accepted").gte("starts_at", new Date(now.getTime() - 3 * 3600000).toISOString()).order("starts_at").limit(12),
    db().from("meetings").select("id, starts_at").eq("status", "completed"),
    db().from("meetings").select("id, requested_by").eq("is_followup", true).in("status", ["pending", "accepted", "completed"]),
    db().from("admin_feedback").select("*, meetings(contact_name, starts_at, members(id))").order("updated_at", { ascending: false }).limit(50),
    db().from("student_feedback").select("*").not("submitted_at", "is", null).order("submitted_at", { ascending: false }).limit(200),
  ]);
  const pending = (pendingQ.data || []).map(normalize) as Meeting[];
  const upcoming = (upcomingQ.data || []).map(normalize) as Meeting[];
  const done = doneQ.data || [];
  const doneMonth = done.filter((d) => d.starts_at >= monthStart).length;
  const week = upcoming.filter((m) => m.starts_at <= weekAhead);
  const follows = followQ.data || [];
  const fbs = (fbQ.data || []) as any[];
  const rated = fbs.filter((f) => f.rating);
  const myAvg = rated.length ? (rated.reduce((a, f) => a + f.rating, 0) / rated.length).toFixed(1) : "—";
  const sfs = (sfQ.data || []) as StudentFeedback[];
  const stAvg = sfs.length ? (sfs.reduce((a, f) => a + (f.rating || 0), 0) / sfs.length).toFixed(1) : "—";

  return (
    <>
      <header className="row between">
        <div>
          <h1 style={{ fontSize: 30 }}>Hello, {env.adminName.split(" ")[0]}</h1>
          <div className="muted">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(now)}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn" href="/admin/calendar">Open calendar</a>
          <CopyLink url={env.appUrl} />
          <a className="btn btn-primary" href="/admin/new">+ Schedule meeting</a>
        </div>
      </header>
      <Flash {...sp} />

      <section className="stats" aria-label="Key numbers">
        <div className="stat"><div className="muted">Meetings done</div><div className="n">{done.length}</div><div className="small muted">{doneMonth} this month</div></div>
        <div className="stat"><div className="muted">Pending requests</div><div className="n" style={{ color: pending.length ? "var(--warn)" : undefined }}>{pending.length}</div><div className="small muted">{pending[0] ? `oldest from ${fmtDay(pending.reduce((a, b) => (a.created_at < b.created_at ? a : b)).created_at)}` : "all clear"}</div></div>
        <div className="stat"><div className="muted">Upcoming (7 days)</div><div className="n">{week.length}</div><div className="small muted">{week.filter((m) => m.mode === "online").length} online · {week.filter((m) => m.mode === "offline").length} offline</div></div>
        <div className="stat"><div className="muted">Follow-ups</div><div className="n">{follows.length}</div><div className="small muted">{follows.filter((f) => f.requested_by === "student").length} requested by students</div></div>
        <div className="stat"><div className="muted">My avg. rating</div><div className="n">{myAvg}<span className="small muted"> / 5</span></div><div className="small muted">across {rated.length} meetings</div></div>
        <div className="stat"><div className="muted">Students rate you</div><div className="n" style={{ color: "var(--accent)" }}>{stAvg}<span className="small muted"> / 5</span></div><div className="small muted">{sfs.length} responses</div></div>
      </section>

      <section className="card stack-sm">
        <div className="row between"><h2>Pending requests</h2><a href="/admin/meetings?status=pending">View all</a></div>
        {pending.length === 0 ? <div className="muted">No requests waiting.</div> : (
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>Requested by</th><th>Slot</th><th>People</th><th>Mode</th><th>Agenda</th><th /></tr></thead>
            <tbody>{pending.map((m) => (
              <tr key={m.id}>
                <td><div className="bold">{m.contact_name}{m.is_followup && <span className="chip chip-accent" style={{ marginLeft: 6 }}>Follow-up</span>}</div><div className="small muted">{m.contact_whatsapp}</div></td>
                <td style={{ whiteSpace: "nowrap" }}>{fmtDateTime(m.starts_at)}</td>
                <td>{m.members?.length}</td>
                <td><span className={`chip ${m.mode === "online" ? "chip-accent" : "chip-warn"}`}>{m.mode === "online" ? "Online" : "Offline"}</span></td>
                <td className="muted" style={{ maxWidth: 300 }}><div className="clamp">{m.agenda}</div></td>
                <td style={{ textAlign: "right" }}><a className="btn btn-primary btn-sm" href={`/admin/meetings/${m.id}`}>Review</a></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>

      <div className="cols">
        <section className="card side stack-sm">
          <div className="row between"><h2>Upcoming meetings</h2><a href="/admin/calendar">Calendar</a></div>
          {upcoming.length === 0 && <div className="muted">Nothing scheduled.</div>}
          {upcoming.map((m) => (
            <a key={m.id} href={`/admin/meetings/${m.id}`} className="row" style={{ gap: 14, padding: "10px 0", borderTop: "1px solid var(--soft)", textDecoration: "none", color: "inherit", flexWrap: "nowrap" }}>
              <div style={{ width: 56, textAlign: "center", flexShrink: 0 }}><div className="small muted">{fmtDay(m.starts_at).split(" ")[0]}</div><div style={{ fontFamily: "var(--head)", fontWeight: 600, fontSize: 18 }}>{istParts(new Date(m.starts_at)).d}</div></div>
              <div style={{ flex: 1, minWidth: 0 }}><div className="bold">{m.contact_name}{(m.members?.length || 1) > 1 ? ` +${m.members!.length - 1}` : ""}</div><div className="small muted">{fmtTime(m.starts_at)} · {m.mode === "online" ? "Google Meet" : m.location || "Offline · location on WhatsApp"}</div></div>
              {m.is_followup && <span className="chip chip-accent">Follow-up</span>}
            </a>
          ))}
        </section>
        <section className="card side stack-sm">
          <h2>Recent feedback (mine)</h2>
          {fbs.length === 0 && <div className="muted">After a meeting, open it and click <b>Mark done</b> to add your feedback.</div>}
          {fbs.slice(0, 4).map((f) => (
            <a key={f.meeting_id} href={`/admin/meetings/${f.meeting_id}`} className="panel stack-sm" style={{ textDecoration: "none", color: "inherit", gap: 4 }}>
              <div className="row between"><b>{f.meetings?.contact_name}</b><span style={{ color: "var(--accent)" }}>{stars(f.rating)}</span></div>
              {f.notes && <div className="clamp" style={{ color: "var(--ink-2)" }}>{f.notes}</div>}
              <div className="small muted">{f.meetings ? fmtDay(f.meetings.starts_at) : ""} · {f.outcome === "no_show" ? "No-show" : "Completed"}</div>
            </a>
          ))}
        </section>
      </div>

      <section className="card stack-sm">
        <div className="row between"><h2>What students said <span className="small muted" style={{ fontWeight: 500 }}>· private to you</span></h2><span className="small muted">Sent automatically after each meeting · saved with the sender&apos;s email</span></div>
        {sfs.length === 0 && <div className="muted">No student feedback yet.</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {sfs.slice(0, 6).map((f) => (
            <a key={f.id} href={`/admin/meetings/${f.meeting_id}`} className="stack-sm" style={{ padding: 14, borderRadius: 12, border: "1px solid var(--line)", textDecoration: "none", color: "inherit", gap: 6 }}>
              <span style={{ color: "var(--accent)", fontWeight: 600 }}>{stars(f.rating)}</span>
              <div style={{ color: "var(--ink-2)" }}>{f.comment || <i className="muted">No comment</i>}</div>
              <div className="small muted">{f.email} · {fmtDay(f.submitted_at!)}</div>
            </a>
          ))}
        </div>
      </section>
    </>
  );
}
