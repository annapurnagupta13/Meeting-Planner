"use client";
import { useState } from "react";
import PhoneInput from "./PhoneInput";
import { phoneDigits } from "@/lib/rules";

type M = { key: number; name: string; email: string; whatsapp: string };

/** "+91 98765 43210" → "9876543210" so it fits the 10-digit box. */
function localDigits(s: string | null): string {
  let d = String(s || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  return phoneDigits(d);
}

export default function MembersEditor({ initial }: { initial: { name: string; email: string; whatsapp: string | null }[] }) {
  const [rows, setRows] = useState<M[]>(() =>
    (initial.length ? initial : [{ name: "", email: "", whatsapp: "" }]).map((m, i) => ({ key: i, name: m.name, email: m.email, whatsapp: localDigits(m.whatsapp) })));
  const [next, setNext] = useState(initial.length + 1);
  const upd = (key: number, k: keyof M, v: string) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [k]: v } : x)));

  return (
    <div className="stack-sm">
      <div className="row between">
        <span className="bold">Members ({rows.length})</span>
        <button type="button" className="btn btn-sm" onClick={() => { setRows((r) => [...r, { key: next, name: "", email: "", whatsapp: "" }]); setNext(next + 1); }}>+ Add member</button>
      </div>
      {rows.map((m, i) => (
        <div key={m.key} style={{ display: "grid", gridTemplateColumns: "minmax(0,1.1fr) minmax(0,1.4fr) minmax(0,1.1fr) 44px", gap: 8 }}>
          <input className="input" name="m_name" aria-label="Name" placeholder="Name" required value={m.name} onChange={(e) => upd(m.key, "name", e.target.value)} />
          <input className="input" name="m_email" aria-label="Email" type="email" placeholder="Email" required value={m.email} onChange={(e) => upd(m.key, "email", e.target.value)} />
          <PhoneInput name="m_whatsapp" ariaLabel="WhatsApp" placeholder={i === 0 ? "WhatsApp *" : "WhatsApp (optional)"} required={i === 0} value={m.whatsapp} onChange={(v) => upd(m.key, "whatsapp", v)} />
          <button type="button" className="btn btn-sm" aria-label={`Remove ${m.name || "member"}`} disabled={rows.length === 1} onClick={() => setRows((r) => r.filter((x) => x.key !== m.key))} style={{ padding: 0, minHeight: 44 }}>✕</button>
        </div>
      ))}
      <div className="small muted">The first person is the main contact. Their WhatsApp number is required.</div>
    </div>
  );
}
