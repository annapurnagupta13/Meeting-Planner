import BookingForm from "@/components/BookingForm";
import { openSlots } from "@/lib/slots";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function Home() {
  let slots: string[] = [];
  let len = 30;
  try {
    const r = await openSlots();
    slots = r.slots;
    len = r.rules.slot_minutes;
  } catch (err) {
    console.error(err);
  }
  return (
    <main className="container stack" style={{ gap: 28 }}>
      <header className="row between">
        <div>
          <div className="bold">{env.adminName}</div>
          <div className="small muted">Mentorship &amp; project review calls</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip">{len} min</span>
          <span className="chip">Times in IST</span>
        </div>
      </header>
      <div className="stack-sm">
        <h1>Request a meeting</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 620 }}>
          Pick an open slot and tell me what you want to discuss. Every request is reviewed, and you&apos;ll get an email and a calendar invite once it&apos;s accepted.
        </p>
      </div>
      <BookingForm slots={slots} adminName={env.adminName} />
      <footer className="small muted"><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer>
    </main>
  );
}
