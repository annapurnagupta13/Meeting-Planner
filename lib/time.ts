// Everything in this app is shown in India time (IST, UTC+05:30, no daylight saving).
export const TZ = "Asia/Kolkata";
const OFFSET_MS = 330 * 60 * 1000;

export interface IstParts { y: number; m: number; d: number; h: number; min: number; weekday: number }

export function istParts(date: Date): IstParts {
  const t = new Date(date.getTime() + OFFSET_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), min: t.getUTCMinutes(), weekday: t.getUTCDay() };
}

/** Build a real moment from an IST wall-clock date and time. */
export function fromIst(y: number, m: number, d: number, h = 0, min = 0): Date {
  return new Date(Date.UTC(y, m - 1, d, h, min) - OFFSET_MS);
}

/** "2026-12-10" + "17:00" (IST) → Date */
export function parseIstInput(dateStr: string, timeStr: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || "");
  const tm = /^(\d{1,2}):(\d{2})/.exec(timeStr || "");
  if (!dm || !tm) return null;
  return fromIst(+dm[1], +dm[2], +dm[3], +tm[1], +tm[2]);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Date → "2026-12-10" in IST (for <input type=date>) */
export function istDateInput(date: Date): string {
  const p = istParts(date);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** Date → "17:00" in IST (for <input type=time>) */
export function istTimeInput(date: Date): string {
  const p = istParts(date);
  return `${pad(p.h)}:${pad(p.min)}`;
}

export function hhmmToMinutes(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fmtTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(date)).replace(/\s?(am|pm)$/i, (x) => " " + x.trim().toLowerCase());
}

export function fmtDay(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(new Date(date));
}

export function fmtDayLong(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(date));
}

export function fmtDateTime(date: Date | string): string {
  return `${fmtDay(date)} · ${fmtTime(date)}`;
}

export function addMinutes(date: Date | string, mins: number): Date {
  return new Date(new Date(date).getTime() + mins * 60000);
}

/** Monday 00:00 IST of the week containing `date`. */
export function weekStartIst(date: Date): Date {
  const p = istParts(date);
  const back = (p.weekday + 6) % 7;
  const start = fromIst(p.y, p.m, p.d);
  return new Date(start.getTime() - back * 86400000);
}

export function wordCount(s: string): number {
  return (s.trim().match(/\S+/g) || []).length;
}
