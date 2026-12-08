import "server-only";
import { db, getSetting } from "./db";
import { busyTimes } from "./google";
import { fromIst, istParts, hhmmToMinutes, istDateInput } from "./time";

export interface SlotRules { slot_minutes: number; gap_minutes: number; horizon_days: number; min_notice_hours: number }
export const DEFAULT_RULES: SlotRules = { slot_minutes: 30, gap_minutes: 0, horizon_days: 21, min_notice_hours: 12 };

export interface Rule { weekday: number; start_time: string; end_time: string }
export interface Block { start_date: string; end_date: string }
export interface Busy { start: Date; end: Date }

/** Pure slot generator (easy to test). Returns ISO start times. */
export function generateSlots(args: {
  now: Date; rules: SlotRules; weekly: Rule[]; extras: Date[]; blocks: Block[]; busy: Busy[];
}): string[] {
  const { now, rules, weekly, extras, blocks, busy } = args;
  const len = rules.slot_minutes * 60000;
  const earliest = now.getTime() + rules.min_notice_hours * 3600000;
  const today = istParts(now);
  const candidates = new Map<number, Date>();

  const isBlocked = (d: Date) => {
    const key = istDateInput(d);
    return blocks.some((b) => key >= b.start_date && key <= b.end_date);
  };

  for (let i = 0; i <= rules.horizon_days; i++) {
    const dayStart = new Date(fromIst(today.y, today.m, today.d).getTime() + i * 86400000);
    if (isBlocked(dayStart)) continue;
    const wd = istParts(dayStart).weekday;
    for (const r of weekly.filter((w) => w.weekday === wd)) {
      const endMin = hhmmToMinutes(r.end_time);
      for (let t = hhmmToMinutes(r.start_time); t + rules.slot_minutes <= endMin; t += rules.slot_minutes + rules.gap_minutes) {
        const s = new Date(dayStart.getTime() + t * 60000);
        candidates.set(s.getTime(), s);
      }
    }
  }
  const horizonEnd = fromIst(today.y, today.m, today.d).getTime() + (rules.horizon_days + 1) * 86400000;
  for (const e of extras) if (e.getTime() < horizonEnd) candidates.set(e.getTime(), e);

  return [...candidates.values()]
    .filter((s) => s.getTime() >= earliest)
    .filter((s) => !busy.some((b) => s.getTime() < b.end.getTime() && s.getTime() + len > b.start.getTime()))
    .sort((a, b) => a.getTime() - b.getTime())
    .map((s) => s.toISOString());
}

/** Open slots right now, using your rules, existing bookings and your Google Calendar. */
export async function openSlots(): Promise<{ slots: string[]; rules: SlotRules }> {
  const now = new Date();
  const rules = { ...DEFAULT_RULES, ...(await getSetting<Partial<SlotRules>>("slot_rules", {})) };
  const to = new Date(now.getTime() + (rules.horizon_days + 2) * 86400000);
  const [w, x, b, m, gBusy] = await Promise.all([
    db().from("availability_rules").select("weekday,start_time,end_time"),
    db().from("extra_slots").select("starts_at").gte("starts_at", now.toISOString()),
    db().from("blocked_dates").select("start_date,end_date"),
    db().from("meetings").select("starts_at,duration_min").in("status", ["pending", "accepted"]).gte("starts_at", new Date(now.getTime() - 86400000).toISOString()),
    busyTimes(now, to),
  ]);
  const booked: Busy[] = (m.data || []).map((r: any) => ({ start: new Date(r.starts_at), end: new Date(new Date(r.starts_at).getTime() + r.duration_min * 60000) }));
  const slots = generateSlots({
    now, rules,
    weekly: (w.data || []) as Rule[],
    extras: (x.data || []).map((r: any) => new Date(r.starts_at)),
    blocks: (b.data || []) as Block[],
    busy: [...booked, ...gBusy],
  });
  return { slots, rules };
}
