"use client";
import { useMemo, useState } from "react";

const TZ = "Asia/Kolkata";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o }).format(new Date(iso));
export const timeLabel = (iso: string) => fmt(iso, { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?(am|pm)$/i, (x) => " " + x.trim().toLowerCase());
export const dayLabel = (iso: string) => fmt(iso, { weekday: "short", day: "numeric", month: "short" });

export default function SlotPicker({ slots, value, onChange }: { slots: string[]; value: string; onChange: (iso: string) => void }) {
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of slots) { const k = dayKey(s); map.set(k, [...(map.get(k) || []), s]); }
    return [...map.entries()];
  }, [slots]);
  const [day, setDay] = useState<string>(() => (value ? dayKey(value) : days[0]?.[0] || ""));
  const times = days.find(([k]) => k === day)?.[1] || [];

  if (!slots.length) {
    return <div className="panel muted">No open slots right now. Please check back soon.</div>;
  }
  return (
    <div className="stack">
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }} role="group" aria-label="Choose a day">
        {days.map(([k, list]) => {
          const on = k === day;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => { setDay(k); onChange(""); }}
              style={{ flex: "0 0 auto", width: 68, minHeight: 66, borderRadius: 12, border: `1px solid ${on ? "var(--accent)" : "var(--line)"}`, background: on ? "var(--accent)" : "#fff", color: on ? "#fff" : "var(--ink)", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 12 }}>{fmt(list[0], { weekday: "short" })}</span>
              <span style={{ fontFamily: "var(--head)", fontSize: 18, fontWeight: 600 }}>{fmt(list[0], { day: "numeric" })}</span>
              <span style={{ fontSize: 11 }}>{fmt(list[0], { month: "short" })}</span>
            </button>
          );
        })}
      </div>
      <div className="bold small">{times[0] ? `${fmt(times[0], { weekday: "long", day: "numeric", month: "long" })} · ${times.length} open` : ""}</div>
      <div className="grid2" style={{ gap: 8 }}>
        {times.map((t) => (
          <button key={t} type="button" className="pill" aria-pressed={t === value} onClick={() => onChange(t)}>{timeLabel(t)}</button>
        ))}
      </div>
      <div className="small muted">All times are India time (IST).</div>
    </div>
  );
}
