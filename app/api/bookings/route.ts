import { NextRequest, NextResponse } from "next/server";
import { openSlots } from "@/lib/slots";
import { createRequest, UserError } from "@/lib/meetings";
import { wordsIn, MIN_AGENDA_WORDS } from "@/lib/rules";

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    if (b.website) return NextResponse.json({ ok: true }); // spam trap
    const { slots, rules } = await openSlots();
    if (!slots.includes(b.slot)) throw new UserError("Sorry, that time was just taken. Please pick another slot.");
    if (b.mode !== "online" && b.mode !== "offline") throw new UserError("Choose online or offline.");
    if (wordsIn(b.agenda) < MIN_AGENDA_WORDS) throw new UserError(`Please write at least ${MIN_AGENDA_WORDS} words in the agenda.`);
    const members = Array.isArray(b.members) ? b.members.slice(0, 10) : [];
    if (members.length < 1) throw new UserError("Add your details.");
    const m = await createRequest({
      starts_at: new Date(b.slot),
      mode: b.mode,
      agenda: String(b.agenda).slice(0, 5000),
      duration_min: rules.slot_minutes,
      members: members.map((x: any, i: number) => ({
        name: String(x.name || "").slice(0, 120),
        email: String(x.email || "").slice(0, 200),
        whatsapp: String(x.whatsapp || "").slice(0, 30),
        is_primary: i === 0,
        position: i,
      })),
    });
    return NextResponse.json({ ok: true, id: m.id });
  } catch (err: any) {
    if (err instanceof UserError) return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
