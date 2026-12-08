import { notFound } from "next/navigation";
import FollowupForm from "@/components/FollowupForm";
import { db, loadMeeting } from "@/lib/db";
import { openSlots } from "@/lib/slots";
import { env } from "@/lib/env";
import { fmtDayLong } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function FollowupPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ reason?: string }> }) {
  const { token } = await params;
  const { reason = "" } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const { data: row } = await db().from("meetings").select("id,status").eq("followup_token", token).maybeSingle();
  if (!row || ["pending", "declined"].includes(row.status)) notFound();
  const m = await loadMeeting(row.id);
  if (!m) notFound();
  const { data: fb } = await db().from("admin_feedback").select("action_items").eq("meeting_id", m.id).maybeSingle();
  const { slots } = await openSlots();
  const resched = reason === "reschedule";

  return (
    <main className="narrow stack" style={{ gap: 18 }}>
      <div className="small muted">Private link · only for {m.contact_name}{(m.members?.length || 1) > 1 ? " and team" : ""}</div>
      <h1>{resched ? `Pick a new time with ${env.adminName}` : `Book your follow-up with ${env.adminName}`}</h1>
      <div className="card stack-sm">
        <div className="bold">{resched ? "Original meeting" : "Last meeting"} · {fmtDayLong(m.starts_at)}</div>
        {fb?.action_items && !resched ? (<><div className="muted small">Action items you were given:</div><div style={{ whiteSpace: "pre-line" }}>{fb.action_items}</div></>) : <div className="muted small clamp">{m.agenda}</div>}
      </div>
      <FollowupForm token={token} slots={slots} reason={reason} defaultMode={m.mode}
        members={(m.members || []).map((x) => ({ id: x.id!, name: x.name, primary: x.is_primary }))} />
      <div className="small muted" style={{ textAlign: "center" }}>{env.adminName} reviews every request. You&apos;ll get an email when it&apos;s confirmed.</div>
    </main>
  );
}
