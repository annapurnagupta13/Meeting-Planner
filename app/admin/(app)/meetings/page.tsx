import { db, normalize, Meeting } from "@/lib/db";
import { fmtDateTime } from "@/lib/time";
import { statusLabel } from "@/lib/labels";

export const dynamic = "force-dynamic";

const STATUSES = ["all", "pending", "accepted", "completed", "no_show", "cancelled", "declined"] as const;

export default async function Meetings({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as any) ? sp.status! : "all";
  let q = db().from("meetings").select("*, members(*)").order("starts_at", { ascending: status === "pending" || status === "accepted" }).limit(300);
  if (status !== "all") q = q.eq("status", status);
  if (sp.q) q = q.or(`contact_name.ilike.%${sp.q.replace(/[%,()]/g, "")}%,contact_email.ilike.%${sp.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  const rows = (data || []).map(normalize) as Meeting[];

  return (
    <>
      <h1 style={{ fontSize: 28 }}>{status === "pending" ? "Requests" : "All meetings"}</h1>
      <form className="row" method="get">
        <div className="row" style={{ gap: 6 }}>
          {STATUSES.map((s) => <a key={s} className={`btn btn-sm ${s === status ? "btn-primary" : ""}`} href={`/admin/meetings?status=${s}`}>{s === "all" ? "All" : statusLabel[s]}</a>)}
        </div>
        <input type="hidden" name="status" value={status} />
        <input className="input" name="q" defaultValue={sp.q || ""} placeholder="Search name or email" style={{ maxWidth: 260 }} aria-label="Search" />
      </form>
      <section className="card">
        {rows.length === 0 ? <div className="muted">Nothing here.</div> : (
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>When</th><th>Who</th><th>People</th><th>Mode</th><th>Status</th><th>Agenda</th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id}>
                <td style={{ whiteSpace: "nowrap" }}><a href={`/admin/meetings/${m.id}`}>{fmtDateTime(m.starts_at)}</a></td>
                <td><div className="bold">{m.contact_name}</div><div className="small muted">{m.contact_email}</div></td>
                <td>{m.members?.length}</td>
                <td>{m.mode === "online" ? "Online" : "Offline"}</td>
                <td><span className={`chip ${m.status === "pending" ? "chip-warn" : m.status === "accepted" ? "chip-accent" : ""}`}>{statusLabel[m.status]}</span>{m.is_followup && <span className="chip" style={{ marginLeft: 4 }}>Follow-up</span>}</td>
                <td className="muted" style={{ maxWidth: 320 }}><div className="clamp">{m.agenda}</div></td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
