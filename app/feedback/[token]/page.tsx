import { notFound } from "next/navigation";
import StudentFeedbackForm from "@/components/StudentFeedbackForm";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDayLong } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function FeedbackPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const { data: f } = await db().from("student_feedback").select("email, submitted_at, expires_at, meetings(starts_at)").eq("token", token).maybeSingle();
  if (!f) notFound();
  const meeting: any = Array.isArray(f.meetings) ? f.meetings[0] : f.meetings;
  const expired = new Date(f.expires_at) < new Date();

  return (
    <main className="narrow stack" style={{ gap: 18 }}>
      <div><div className="bold">{env.adminName}</div><div className="small muted">Meeting on {meeting ? fmtDayLong(meeting.starts_at) : ""}</div></div>
      <h1>How was the meeting?</h1>
      <div className="ok small">Your feedback goes only to {env.adminName}. It is saved with your email ({f.email}) so she can follow up if needed, and it is never shared publicly.</div>
      {f.submitted_at ? <div className="panel">You&apos;ve already sent feedback from this link. Thank you!</div>
        : expired ? <div className="alert">This feedback link has expired.</div>
        : <StudentFeedbackForm token={token} />}
      <div className="small muted" style={{ textAlign: "center" }}>This link works once and expires 7 days after the meeting.</div>
    </main>
  );
}
