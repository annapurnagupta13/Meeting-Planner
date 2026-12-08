import { NextRequest, NextResponse } from "next/server";
import { db, StudentFeedback } from "@/lib/db";
import { appendStudentFeedback } from "@/lib/sheet";

export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  const rating = Number(b.rating);
  if (!(rating >= 1 && rating <= 5)) return NextResponse.json({ ok: false, error: "Please choose a star rating." }, { status: 400 });

  const { data: f } = await db().from("student_feedback").select("*").eq("token", token).maybeSingle();
  if (!f) return NextResponse.json({ ok: false, error: "This feedback link isn't valid." }, { status: 404 });
  if (f.submitted_at) return NextResponse.json({ ok: false, error: "Feedback was already sent from this link. Thank you!" }, { status: 400 });
  if (new Date(f.expires_at) < new Date()) return NextResponse.json({ ok: false, error: "This feedback link has expired." }, { status: 400 });

  const { data: saved, error } = await db().from("student_feedback")
    .update({ rating, comment: String(b.comment || "").slice(0, 3000).trim() || null, submitted_at: new Date().toISOString() })
    .eq("id", f.id).is("submitted_at", null).select("*").single();
  if (error || !saved) return NextResponse.json({ ok: false, error: "Could not save. Please try again." }, { status: 500 });

  const { data: m } = await db().from("meetings").select("starts_at").eq("id", f.meeting_id).single();
  await appendStudentFeedback(saved as StudentFeedback, m?.starts_at || new Date().toISOString());
  return NextResponse.json({ ok: true });
}
