import BookingForm from "@/components/BookingForm";
import { openSlots } from "@/lib/slots";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

const WHATSAPP = process.env.WHATSAPP_NUMBER || "917003283974";
const waLabel = `+${WHATSAPP.slice(0, 2)} ${WHATSAPP.slice(2, 7)} ${WHATSAPP.slice(7)}`;
const waHref = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent("Hi Annapurna, I'd like to know more about booking a call.")}`;

const TOPICS = [
  { n: "01", title: "GTM plans", desc: "Launch strategy, positioning, pricing and landing your first customers." },
  { n: "02", title: "Marketing", desc: "Channels, campaigns and growth experiments that fit your budget." },
  { n: "03", title: "Branding", desc: "Identity, messaging and how your brand shows up everywhere." },
  { n: "04", title: "Content strategy", desc: "What to post, where, how often, and how to measure it." },
  { n: "05", title: "Personal content", desc: "Building your personal brand on LinkedIn, Instagram and beyond." },
];

function ChatIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z" />
    </svg>
  );
}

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
          <div className="small muted">GTM, marketing, branding &amp; content calls</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <span className="chip">{len} min</span>
          <span className="chip">Times in IST</span>
          <a className="btn btn-primary" href={waHref} target="_blank" rel="noopener" style={{ borderRadius: 999 }}>
            <ChatIcon /> WhatsApp me · {waLabel}
          </a>
        </div>
      </header>
      <div className="stack-sm">
        <h1>Request a meeting</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 620 }}>
          Book a 1:1 call on growth, brand or content. Pick an open slot and tell me what you want to discuss. Every request is reviewed, and you&apos;ll get an email and a calendar invite once it&apos;s accepted.
        </p>
      </div>
      <section className="stack-sm" aria-label="What you can book a call about" style={{ gap: 12 }}>
        <div className="bold">What we can work on together</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
          {TOPICS.map((t) => (
            <div key={t.n} className="stat stack-sm" style={{ gap: 6, padding: 14 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--accent-soft)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--head)", fontWeight: 700 }}>{t.n}</div>
              <div style={{ fontFamily: "var(--head)", fontWeight: 600, fontSize: 16 }}>{t.title}</div>
              <div className="small muted" style={{ lineHeight: 1.45 }}>{t.desc}</div>
            </div>
          ))}
        </div>
        <div className="small" style={{ color: "var(--ink-2)" }}>Not sure if it&apos;s a fit? <a href={waHref} target="_blank" rel="noopener" className="bold">Message me on WhatsApp</a> before booking.</div>
      </section>
      <BookingForm slots={slots} adminName={env.adminName} />
      <footer className="small muted"><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></footer>
    </main>
  );
}
