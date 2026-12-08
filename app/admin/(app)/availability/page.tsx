import { db, getSetting } from "@/lib/db";
import { DEFAULT_RULES, SlotRules, openSlots } from "@/lib/slots";
import { fmtDateTime } from "@/lib/time";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";
import { addRuleAction, deleteRuleAction, addExtraAction, deleteExtraAction, addBlockAction, deleteBlockAction, saveRulesAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const order = [1, 2, 3, 4, 5, 6, 0];
const t12 = (s: string) => { const [h, m] = s.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`; };

export default async function Availability({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const [{ data: rules }, { data: extras }, { data: blocks }, saved, open] = await Promise.all([
    db().from("availability_rules").select("*").order("start_time"),
    db().from("extra_slots").select("*").gte("starts_at", new Date().toISOString()).order("starts_at"),
    db().from("blocked_dates").select("*").gte("end_date", new Date().toISOString().slice(0, 10)).order("start_date"),
    getSetting<Partial<SlotRules>>("slot_rules", {}),
    openSlots().catch(() => ({ slots: [] as string[] })),
  ]);
  const r = { ...DEFAULT_RULES, ...saved };
  const del = (action: (f: FormData) => Promise<void>, id: string, label: string) => (
    <form action={action}><input type="hidden" name="id" value={id} /><SubmitButton className="btn btn-sm" pendingText="…" style={{ minHeight: 32, padding: "0 10px" }}><span aria-label={label}>✕</span></SubmitButton></form>
  );

  return (
    <>
      <div className="row between">
        <div><h1 style={{ fontSize: 28 }}>Availability</h1><div className="muted">Weekly hours become open slots. Busy times on your Google Calendar are hidden automatically.</div></div>
        <span className="chip chip-accent">{open.slots.length} open slots right now</span>
      </div>
      <Flash {...sp} />
      <div className="cols">
        <section className="card main stack">
          <h2>Weekly hours (IST)</h2>
          {order.map((d) => {
            const all = (rules || []).filter((x: any) => x.weekday === d);
            const list = Object.values(all.reduce((acc: Record<string, any>, x: any) => {
              const k = `${x.start_time}-${x.end_time}`;
              acc[k] = acc[k] ? { ...acc[k], ids: [...acc[k].ids, x.id] } : { ...x, ids: [x.id] };
              return acc;
            }, {})) as any[];
            return (
              <div key={d} className="row" style={{ borderTop: "1px solid var(--soft)", paddingTop: 8, minHeight: 48 }}>
                <b style={{ width: 52 }}>{DAYS[d]}</b>
                {list.length === 0 ? <span className="muted">Unavailable</span> : list.map((x: any) => (
                  <span key={x.id} className="row" style={{ gap: 4, padding: "4px 4px 4px 12px", borderRadius: 8, border: "1px solid var(--line-2)", background: "#FAFAF8" }}>
                    {t12(x.start_time)} – {t12(x.end_time)} {del(deleteRuleAction, x.ids.join(","), "Remove hours")}
                  </span>
                ))}
              </div>
            );
          })}
          <form action={addRuleAction} className="panel stack-sm">
            <b className="small">Add hours</b>
            <div className="row" style={{ gap: 6 }}>
              {order.map((d) => <label key={d} className="row" style={{ gap: 4 }}><input type="checkbox" name="weekday" value={d} style={{ width: 18, height: 18, accentColor: "var(--accent)" }} />{DAYS[d]}</label>)}
            </div>
            <div className="row">
              <input className="input" type="time" name="start" required aria-label="From" style={{ width: 140 }} /> to
              <input className="input" type="time" name="end" required aria-label="To" style={{ width: 140 }} />
              <SubmitButton className="btn btn-primary btn-sm" pendingText="Adding…">Add</SubmitButton>
            </div>
          </form>
          <form action={saveRulesAction} className="stack-sm" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>
            <div className="grid4">
              <label className="label">Slot length (min)<input className="input" type="number" name="slot_minutes" min={10} max={240} defaultValue={r.slot_minutes} /></label>
              <label className="label">Gap between (min)<input className="input" type="number" name="gap_minutes" min={0} max={120} defaultValue={r.gap_minutes} /></label>
              <label className="label">Bookable up to (days)<input className="input" type="number" name="horizon_days" min={1} max={90} defaultValue={r.horizon_days} /></label>
              <label className="label">Min. notice (hours)<input className="input" type="number" name="min_notice_hours" min={0} max={168} defaultValue={r.min_notice_hours} /></label>
            </div>
            <SubmitButton className="btn btn-sm" style={{ alignSelf: "flex-start" }}>Save settings</SubmitButton>
          </form>
        </section>

        <div className="side stack" style={{ gap: 20 }}>
          <section className="card stack-sm">
            <h2>One-off extra slots</h2>
            <form action={addExtraAction} className="row" style={{ gap: 8 }}>
              <input className="input" type="date" name="date" required aria-label="Date" style={{ flex: "1 1 140px" }} />
              <input className="input" type="time" name="time" required aria-label="Time" style={{ flex: "1 1 110px" }} />
              <SubmitButton className="btn btn-primary btn-sm" pendingText="Adding…">Add</SubmitButton>
            </form>
            {(extras || []).map((x: any) => (
              <div key={x.id} className="row between" style={{ padding: "6px 6px 6px 12px", borderRadius: 10, background: "var(--accent-soft)" }}>{fmtDateTime(x.starts_at)} {del(deleteExtraAction, x.id, "Remove slot")}</div>
            ))}
          </section>
          <section className="card stack-sm">
            <h2>Blocked dates</h2>
            <div className="small muted">No slots show on these days, even if weekly hours say so.</div>
            <form action={addBlockAction} className="stack-sm">
              <div className="row" style={{ gap: 8 }}>
                <input className="input" type="date" name="start_date" required aria-label="From" style={{ flex: 1 }} />
                <input className="input" type="date" name="end_date" aria-label="To (optional)" style={{ flex: 1 }} />
              </div>
              <div className="row" style={{ gap: 8 }}>
                <input className="input" name="note" placeholder="Note (optional)" aria-label="Note" style={{ flex: 1 }} />
                <SubmitButton className="btn btn-warn btn-sm" pendingText="Blocking…">Block</SubmitButton>
              </div>
            </form>
            {(blocks || []).map((b: any) => (
              <div key={b.id} className="row between" style={{ padding: "6px 6px 6px 12px", borderRadius: 10, background: "var(--warn-soft)", color: "#7A3A05" }}>
                {b.start_date === b.end_date ? b.start_date : `${b.start_date} → ${b.end_date}`}{b.note ? ` · ${b.note}` : ""} {del(deleteBlockAction, b.id, "Unblock")}
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
