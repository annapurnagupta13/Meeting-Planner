import { db, normalize, Meeting } from "@/lib/db";
import { fmtTime, fmtDayLong, addMinutes, istParts, weekStartIst, parseIstInput, istDateInput } from "@/lib/time";
import { statusLabel } from "@/lib/labels";

export const dynamic = "force-dynamic";

const HOUR_PX = 56;
const waLink = (n: string) => `https://wa.me/${n.replace(/[^\d]/g, "")}`;

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string; id?: string }> }) {
  const sp = await searchParams;
  const base = sp.week ? parseIstInput(sp.week, "12:00") : null;
  const start = weekStartIst(base || new Date());
  const end = new Date(start.getTime() + 7 * 86400000);
  const { data } = await db().from("meetings").select("*, members(*)")
    .in("status", ["accepted", "completed", "no_show"])
    .gte("starts_at", start.toISOString()).lt("starts_at", end.toISOString()).order("starts_at");
  const meetings = (data || []).map(normalize) as Meeting[];

  // Visible hours: 8 am – 9 pm, widened if a meeting falls outside.
  let firstH = 8, lastH = 21;
  for (const m of meetings) {
    const p = istParts(new Date(m.starts_at));
    firstH = Math.min(firstH, p.h);
    lastH = Math.max(lastH, Math.ceil(p.h + (p.min + m.duration_min) / 60));
  }
  const hours = Array.from({ length: lastH - firstH }, (_, i) => firstH + i);
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
  const todayKey = istDateInput(new Date());
  const sel = meetings.find((m) => m.id === sp.id) || meetings.find((m) => m.status === "accepted" && new Date(m.starts_at) > new Date()) || meetings[0];
  const weekParam = istDateInput(start);
  const prev = istDateInput(new Date(start.getTime() - 7 * 86400000));
  const next = istDateInput(new Date(start.getTime() + 7 * 86400000));
  const fmtRange = `${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" }).format(start)} – ${new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(end.getTime() - 1))}`;

  return (
    <>
      <header className="row between">
        <h1 style={{ fontSize: 28 }}>Calendar</h1>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn btn-sm" href={`/admin/calendar?week=${prev}`} aria-label="Previous week">←</a>
          <span className="bold" style={{ minWidth: 170, textAlign: "center" }}>{fmtRange}</span>
          <a className="btn btn-sm" href={`/admin/calendar?week=${next}`} aria-label="Next week">→</a>
          <a className="btn btn-sm" href="/admin/calendar">This week</a>
        </div>
      </header>

      <div className="cols">
        <section className="cal main" aria-label="Week view">
          <div className="cal-grid">
            <div style={{ borderBottom: "1px solid var(--line)" }} />
            {days.map((d) => {
              const today = istDateInput(d) === todayKey;
              return (
                <div key={d.toISOString()} className="cal-head">
                  <div className="small muted">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(d)}</div>
                  <div style={{ fontFamily: "var(--head)", fontSize: 18, fontWeight: 600, color: today ? "var(--accent)" : undefined }}>{istParts(d).d}</div>
                </div>
              );
            })}
            <div>{hours.map((h) => <div key={h} className="small muted" style={{ height: HOUR_PX, textAlign: "right", paddingRight: 8, fontSize: 12 }}>{h === 12 ? "12 pm" : h > 12 ? `${h - 12} pm` : `${h} am`}</div>)}</div>
            {days.map((d) => {
              const key = istDateInput(d);
              const evs = meetings.filter((m) => istDateInput(new Date(m.starts_at)) === key);
              return (
                <div key={key} className="cal-col" style={{ height: hours.length * HOUR_PX }}>
                  {evs.map((m) => {
                    const p = istParts(new Date(m.starts_at));
                    const top = (p.h - firstH + p.min / 60) * HOUR_PX + 2;
                    const height = Math.max((m.duration_min / 60) * HOUR_PX - 4, 44);
                    const bg = m.status !== "accepted" ? "#C9C6BE" : m.mode === "online" ? "var(--accent)" : "var(--offline)";
                    return (
                      <a key={m.id} href={`/admin/calendar?week=${weekParam}&id=${m.id}`} className={`cal-ev ${sel?.id === m.id ? "sel" : ""}`}
                        style={{ top, height, background: bg, color: m.status !== "accepted" ? "var(--ink)" : "#fff" }}>
                        <div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.contact_name}{(m.members?.length || 1) > 1 ? ` +${m.members!.length - 1}` : ""}</div>
                        <div>{fmtTime(m.starts_at)} · {m.mode === "online" ? "Online" : "Offline"}</div>
                      </a>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="row small" style={{ padding: "12px 16px", borderTop: "1px solid var(--line)", gap: 16 }}>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: "var(--accent)" }} />Online</span>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: "var(--offline)" }} />Offline</span>
            <span className="row" style={{ gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 3, background: "#C9C6BE" }} />Done</span>
            <span className="muted" style={{ marginLeft: "auto" }}>Only accepted meetings show here. Pending requests are on the dashboard.</span>
          </div>
        </section>

        <aside className="card side stack" aria-label="Meeting details">
          {!sel ? <div className="muted">No meetings this week.</div> : (<>
            <div>
              <div className="row" style={{ gap: 8 }}><span className={`chip ${sel.status === "accepted" ? "chip-accent" : ""}`}>{statusLabel[sel.status]}</span>{sel.is_followup && <span className="chip chip-accent">Follow-up</span>}</div>
              <h2 style={{ fontSize: 22, marginTop: 6 }}>{sel.contact_name}{(sel.members?.length || 1) > 1 ? ` + ${sel.members!.length - 1}` : ""}</h2>
              <div>{fmtDayLong(sel.starts_at)}</div>
              <div>{fmtTime(sel.starts_at)} – {fmtTime(addMinutes(sel.starts_at, sel.duration_min))}</div>
              <div>{sel.mode === "online" ? (sel.meet_link ? <a href={sel.meet_link} target="_blank">Google Meet</a> : "Online") : `Offline · ${sel.location || "location on WhatsApp"}`}</div>
            </div>
            <div className="stack-sm"><b>Members ({sel.members?.length})</b>
              {sel.members?.map((x) => (
                <div key={x.id} className="panel" style={{ padding: "10px 12px" }}>
                  <div className="bold">{x.name} {x.is_primary && <span className="small muted" style={{ fontWeight: 400 }}>main contact</span>}</div>
                  <div className="small">{x.email}</div>
                  {x.whatsapp && <div className="small"><a href={waLink(x.whatsapp)} target="_blank">WhatsApp {x.whatsapp}</a></div>}
                </div>
              ))}
            </div>
            <div className="stack-sm"><b>Agenda (from student)</b><div style={{ color: "var(--ink-2)", whiteSpace: "pre-line" }}>{sel.agenda}</div></div>
            {sel.private_note && <div className="stack-sm"><b>My prep note</b><div style={{ color: "var(--ink-2)" }}>{sel.private_note}</div></div>}
            <div className="row" style={{ gap: 8, paddingTop: 14, borderTop: "1px solid var(--line)" }}>
              {sel.status === "accepted" ? (<>
                <a className="btn btn-primary" style={{ flex: "1 1 140px" }} href={`/admin/meetings/${sel.id}?tab=reschedule`}>Reschedule</a>
                <a className="btn btn-warn" style={{ flex: "1 1 140px" }} href={`/admin/meetings/${sel.id}?tab=cancel`}>Cancel meeting</a>
                <a className="btn" style={{ flex: "1 1 140px" }} href={`/admin/meetings/${sel.id}?tab=edit`}>Edit details</a>
                <a className="btn" style={{ flex: "1 1 140px" }} href={`/admin/meetings/${sel.id}?tab=done`}>Mark done</a>
              </>) : <a className="btn" style={{ flex: 1 }} href={`/admin/meetings/${sel.id}`}>Open meeting</a>}
            </div>
          </>)}
        </aside>
      </div>
    </>
  );
}
