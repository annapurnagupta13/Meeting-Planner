import { requireAdmin } from "@/lib/auth";
import { db, getSetting } from "@/lib/db";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

function ago(iso?: string) {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const [{ count }, sheet, inbound, gErr] = await Promise.all([
    db().from("meetings").select("id", { count: "exact", head: true }).eq("status", "pending"),
    getSetting<{ ok: boolean; at: string; message?: string } | null>("sheet_status", null),
    getSetting<{ at: string } | null>("sheet_inbound", null),
    getSetting<{ message: string } | null>("google_error", null),
  ]);
  return (
    <div className="shell">
      <nav className="nav" aria-label="Admin">
        <div className="brand">Meeting Planner</div>
        <a href="/admin">Overview</a>
        <a href="/admin/meetings?status=pending">Requests {count ? <span className="badge">{count}</span> : null}</a>
        <a href="/admin/calendar">Calendar</a>
        <a href="/admin/meetings">All meetings</a>
        <a href="/admin/availability">Availability</a>
        <a href="/" target="_blank">Public page ↗</a>
        <form action="/api/auth/logout" method="post"><button className="link">Sign out</button></form>
        <div className="sync">
          <div className="bold" style={{ color: "#fff", display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: sheet && !sheet.ok ? "#F2B66D" : "#5FD3B5" }} />
            {sheet && !sheet.ok ? "Sheet sync problem" : "Google Sheet"}
          </div>
          <div style={{ color: "#B9B6AE" }}>Sent {ago(sheet?.at)} · received {ago(inbound?.at)}</div>
          {sheet && !sheet.ok && <div style={{ color: "#F2B66D" }}>{sheet.message}</div>}
          {env.sheetId && <a href={`https://docs.google.com/spreadsheets/d/${env.sheetId}/edit`} target="_blank">Open sheet</a>}
        </div>
      </nav>
      <main className="content">
        {gErr?.message && <div className="alert">{gErr.message} <a href="/admin/login?reconnect=1">Reconnect</a></div>}
        {children}
      </main>
    </div>
  );
}
