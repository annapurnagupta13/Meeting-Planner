"use client";
import { useState } from "react";
import SlotPicker, { dayLabel, timeLabel } from "./SlotPicker";
import PhoneInput from "./PhoneInput";
import { MIN_AGENDA_WORDS, wordsIn, normalizePhone, PHONE_ERROR } from "@/lib/rules";


export default function FollowupForm({ token, slots, members, defaultMode, reason }: {
  token: string; slots: string[]; members: { id: string; name: string; primary: boolean }[];
  defaultMode: "online" | "offline"; reason: string;
}) {
  const [slot, setSlot] = useState("");
  const [mode, setMode] = useState(defaultMode);
  const [agenda, setAgenda] = useState("");
  const [keep, setKeep] = useState<string[]>(members.map((m) => m.id));
  const [nw, setNw] = useState({ name: "", email: "", whatsapp: "" });
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const wc = wordsIn(agenda);
  const need = MIN_AGENDA_WORDS;
  const resched = reason === "reschedule";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!slot) return setError("Please choose a time.");
    if (wc < need) return setError(`Please write at least ${need} words.`);
    if (nw.whatsapp && !normalizePhone(nw.whatsapp)) return setError(`New member's WhatsApp: ${PHONE_ERROR}`);
    setBusy(true);
    try {
      const res = await fetch(`/api/followup/${token}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, mode, agenda, keep, reason, newName: nw.name, newEmail: nw.email, newWhatsapp: nw.whatsapp }),
      });
      const j = await res.json();
      if (!j.ok) setError(j.error || "Something went wrong.");
      else setDone(true);
    } catch { setError("Network problem. Please try again."); }
    setBusy(false);
  }

  if (done) return <div className="ok">Request sent for {dayLabel(slot)}, {timeLabel(slot)}. You&apos;ll get an email once it&apos;s confirmed.</div>;

  return (
    <form onSubmit={submit} className="stack" style={{ gap: 20 }}>
      <div className="card stack"><h2>Pick a time</h2><SlotPicker slots={slots} value={slot} onChange={setSlot} /></div>
      <div className="card stack">
        <div className="label">Online or offline?
          <div className="row">
            <button type="button" className="choice" style={{ flex: 1 }} aria-pressed={mode === "online"} onClick={() => setMode("online")}><b>Online</b></button>
            <button type="button" className="choice" style={{ flex: 1 }} aria-pressed={mode === "offline"} onClick={() => setMode("offline")}><b>Offline</b></button>
          </div>
        </div>
        <label className="label">{resched ? "Anything to add for the new meeting?" : "What's happened since?"} <span className="hint">At least {need} words.</span>
          <textarea className="textarea" rows={4} value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder={resched ? "We'd still like to cover…" : "We spoke to 12 students and found…"} />
          <span className="small bold" style={{ color: wc >= need ? "var(--accent)" : "var(--warn)" }}>{wc >= need ? `${wc} words ✓` : `${wc} / ${need} words`}</span>
        </label>
        <div className="stack-sm">
          <span className="bold">Who&apos;s joining?</span>
          {members.map((m) => (
            <label key={m.id} className="row" style={{ gap: 10 }}>
              <input type="checkbox" style={{ width: 20, height: 20, accentColor: "var(--accent)" }} checked={keep.includes(m.id)} onChange={(e) => setKeep((k) => e.target.checked ? [...k, m.id] : k.filter((x) => x !== m.id))} />
              {m.name}{m.primary ? " (main contact)" : ""}
            </label>
          ))}
          {!showNew ? <button type="button" className="btn btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setShowNew(true)}>+ Add someone new</button> : (
            <div className="grid3" style={{ gap: 8 }}>
              <input className="input" placeholder="Name" aria-label="New member name" value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} />
              <input className="input" placeholder="Email" type="email" aria-label="New member email" value={nw.email} onChange={(e) => setNw({ ...nw, email: e.target.value })} />
              <PhoneInput ariaLabel="New member WhatsApp" placeholder="WhatsApp (optional)" value={nw.whatsapp} onChange={(v) => setNw({ ...nw, whatsapp: v })} />
            </div>
          )}
        </div>
        {error && <div className="alert" role="alert">{error}</div>}
        <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : resched ? "Request new time" : "Request follow-up"}</button>
      </div>
    </form>
  );
}
