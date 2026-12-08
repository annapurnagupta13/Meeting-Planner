import { NextRequest, NextResponse } from "next/server";
import { db, loadMeeting } from "@/lib/db";
import { openSlots } from "@/lib/slots";
import { createRequest, UserError } from "@/lib/meetings";
import { wordsIn, MIN_AGENDA_WORDS } from "@/lib/rules";

export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await ctx.params;
    const { data: row } = await db().from("meetings").select("id,status").eq("followup_token", token).maybeSingle();
    if (!row || ["pending", "declined"].includes(row.status)) throw new UserError("This link isn't valid any more.");
    const parent = await loadMeeting(row.id);
    if (!parent) throw new UserError("This link isn't valid any more.");

    const b = await req.json();
    const { slots, rules } = await openSlots();
    if (!slots.includes(b.slot)) throw new UserError("Sorry, that time was just taken. Please pick another slot.");
    if (b.mode !== "online" && b.mode !== "offline") throw new UserError("Choose online or offline.");
    if (wordsIn(b.agenda) < MIN_AGENDA_WORDS) throw new UserError(`Please write at least ${MIN_AGENDA_WORDS} words.`);

    const keep = new Set<string>(Array.isArray(b.keep) ? b.keep : []);
    const members = (parent.members || []).filter((m) => keep.has(m.id!));
    if (!members.length) throw new UserError("Choose at least one person from your last meeting.");
    if (b.newName || b.newEmail) members.push({ name: String(b.newName || ""), email: String(b.newEmail || ""), whatsapp: String(b.newWhatsapp || ""), is_primary: false, position: 99 });
    // The main contact must keep a WhatsApp number
    if (!members[0].whatsapp) members[0].whatsapp = parent.contact_whatsapp;
    if (b.newWhatsapp && !b.newName) throw new UserError("Add a name for the new member.");

    const isReschedule = b.reason === "reschedule";
    const m = await createRequest({
      starts_at: new Date(b.slot),
      mode: b.mode,
      duration_min: rules.slot_minutes,
      agenda: String(b.agenda).slice(0, 5000),
      members,
      parent_meeting_id: parent.id,
      is_followup: !isReschedule,
    });
    return NextResponse.json({ ok: true, id: m.id });
  } catch (err: any) {
    if (err instanceof UserError) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
