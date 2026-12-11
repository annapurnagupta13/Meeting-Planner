"use client";
import { useState } from "react";
import SlotPicker, { dayLabel, timeLabel } from "./SlotPicker";
import PhoneInput from "./PhoneInput";
import { MIN_AGENDA_WORDS, wordsIn, normalizePhone, PHONE_ERROR } from "@/lib/rules";

type M = { name: string; email: string; whatsapp: string };
const blank: M = { name: "", email: "", whatsapp: "" };

export default function BookingForm({ slots, adminName }: { slots: string[]; adminName: string }) {
  const [slot, setSlot] = useState("");
  const [count, setCount] = useState(1);
  const [members, setMembers] = useState<M[]>([{ ...blank }]);
  const [mode, setMode] = useState<"online" | "offline" | "">("");
  const [agenda, setAgenda] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const setN = (n: number) => {
    setCount(n);
    setMembers((ms) => Array.from({ length: n }, (_, i) => ms[i] || { ...blank }));
  };
  const upd = (i: number, k: keyof M, v: string) => setMembers((ms) => ms.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const wc = wordsIn(agenda);
  const need = MIN_AGENDA_WORDS;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!slot) return setError("Please choose a time.");
    if (!mode) return setError("Please choose online or offline.");
    if (!normalizePhone(members[0].whatsapp)) return setError(`Your WhatsApp number: ${PHONE_ERROR}`);
    const badMember = members.slice(1).find((m) => m.whatsapp && !normalizePhone(m.whatsapp));
    if (badMember) return setError(`${badMember.name || "A member"}'s WhatsApp: ${PHONE_ERROR}`);
    if (wc < need) return setError(`Please write at least ${need} words in the agenda.`);
    setBusy(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, mode, agenda, members, website: trap }),
      });
      const j = await res.json();
      if (!j.ok) setError(j.error || "Something went wrong.");
      else setDone(true);
    } catch { setError("Network problem. Please try again."); }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="card stack" style={{ maxWidth: 620 }}>
        <h2>Request sent</h2>
        <p style={{ margin: 0 }}>Thanks, {members[0].name.split(" ")[0]}. {adminName} will review it, and you&apos;ll get an email at <b>{members[0].email}</b> once it&apos;s confirmed.</p>
        <div className="ok">{dayLabel(slot)} · {timeLabel(slot)} · {count} {count === 1 ? "person" : "people"} · {mode === "online" ? "Online" : "Offline"}</div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="cols">
      <section className="card side stack">
        <h2>1 · Choose a time</h2>
        <SlotPicker slots={slots} value={slot} onChange={setSlot} />
      </section>

      <section className="card main stack" style={{ gap: 20 }}>
        <h2>2 · Your details</h2>
        <div className="grid2">
          <label className="label">Full name *<input className="input" required value={members[0].name} onChange={(e) => upd(0, "name", e.target.value)} placeholder="Priya Sharma" autoComplete="name" /></label>
          <label className="label">Email *<input className="input" type="email" required value={members[0].email} onChange={(e) => upd(0, "email", e.target.value)} placeholder="you@college.edu" autoComplete="email" /></label>
          <label className="label">WhatsApp number *<PhoneInput required value={members[0].whatsapp} onChange={(v) => upd(0, "whatsapp", v)} /></label>
          <div className="label">How many people will join? *
            <div className="row" style={{ gap: 6 }}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="button" className="pill" style={{ width: 44, padding: 0 }} aria-pressed={count === n} onClick={() => setN(n)}>{n}</button>
              ))}
            </div>
          </div>
        </div>

        {count > 1 && (
          <div className="panel stack-sm">
            <div className="bold small">Other members <span className="hint">· name and email required, WhatsApp optional</span></div>
            {members.slice(1).map((m, i) => (
              <div key={i} className="grid3" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr)", gap: 8 }}>
                <input className="input" aria-label={`Member ${i + 2} name`} required placeholder={`Member ${i + 2} name *`} value={m.name} onChange={(e) => upd(i + 1, "name", e.target.value)} />
                <input className="input" aria-label={`Member ${i + 2} email`} type="email" required placeholder="Email *" value={m.email} onChange={(e) => upd(i + 1, "email", e.target.value)} />
                <PhoneInput ariaLabel={`Member ${i + 2} WhatsApp`} placeholder="WhatsApp (optional)" value={m.whatsapp} onChange={(v) => upd(i + 1, "whatsapp", v)} />
              </div>
            ))}
          </div>
        )}

        <div className="label">Do you prefer online or offline? *
          <div className="row">
            <button type="button" className="choice" style={{ flex: "1 1 220px" }} aria-pressed={mode === "online"} onClick={() => setMode("online")}><b>Online</b><span className="small muted">Google Meet link</span></button>
            <button type="button" className="choice" style={{ flex: "1 1 220px" }} aria-pressed={mode === "offline"} onClick={() => setMode("offline")}><b>Offline</b><span className="small muted">In person · place agreed on WhatsApp</span></button>
          </div>
        </div>

        <label className="label">Agenda * <span className="hint">What do you want to cover? At least {need} words.</span>
          <textarea className="textarea" rows={5} required value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="e.g. We're launching a skincare brand next month and need help with our GTM plan and first content calendar…" />
          <span className="small bold" style={{ color: wc >= need ? "var(--accent)" : "var(--warn)" }}>{wc >= need ? `${wc} words ✓` : `${wc} / ${need} words · ${need - wc} more needed`}</span>
        </label>

        <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />

        {error && <div className="alert" role="alert">{error}</div>}
        <div className="row between" style={{ paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <div className="small muted">{slot ? <>Requesting <b style={{ color: "var(--ink)" }}>{dayLabel(slot)}, {timeLabel(slot)}</b></> : "Pick a time on the left"}</div>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
        </div>
      </section>
    </form>
  );
}
