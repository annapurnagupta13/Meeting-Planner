import "server-only";
import crypto from "node:crypto";
import { env } from "./env";
import { getSetting, setSetting } from "./db";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/gmail.send",
].join(" ");

export const redirectUri = () => `${env.appUrl}/api/auth/callback/google`;

export function authUrl(state: string): string {
  const p = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: GOOGLE_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    login_hint: env.adminEmail,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function exchangeCode(code: string) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Google sign-in failed: ${await res.text()}`);
  return (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function fetchUserEmail(accessToken: string): Promise<{ email: string; verified: boolean }> {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Could not read Google account");
  const j = await res.json();
  return { email: String(j.email || "").toLowerCase(), verified: !!j.email_verified };
}

// ---------- Access token from the saved refresh token ----------
let cached: { token: string; exp: number } | null = null;

export class GoogleNotConnected extends Error {
  constructor() { super("Google is not connected yet. Sign in at /admin/login."); }
}

export async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const refresh = await getSetting<string | null>("google_refresh_token", null);
  if (!refresh) throw new GoogleNotConnected();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    await setSetting("google_error", { at: new Date().toISOString(), message: "Google sign-in expired. Sign out and sign in again." });
    throw new Error(`Google token refresh failed: ${txt}`);
  }
  const j = await res.json();
  cached = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

async function gfetch(url: string, init: RequestInit = {}): Promise<any> {
  const token = await accessToken();
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`Google API ${res.status}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : null;
}

// ---------- Calendar ----------
const CAL = "https://www.googleapis.com/calendar/v3/calendars/primary";

export interface CalendarEventInput {
  summary: string;
  description: string;
  start: Date;
  end: Date;
  attendees: string[];
  location?: string | null;
  withMeet: boolean;
}

function eventBody(e: CalendarEventInput) {
  return {
    summary: e.summary,
    description: e.description,
    location: e.location || undefined,
    start: { dateTime: e.start.toISOString(), timeZone: "Asia/Kolkata" },
    end: { dateTime: e.end.toISOString(), timeZone: "Asia/Kolkata" },
    attendees: e.attendees.map((email) => ({ email })),
    reminders: { useDefault: true },
    ...(e.withMeet
      ? { conferenceData: { createRequest: { requestId: crypto.randomUUID(), conferenceSolutionKey: { type: "hangoutsMeet" } } } }
      : {}),
  };
}

export async function createEvent(e: CalendarEventInput) {
  const ev = await gfetch(`${CAL}/events?conferenceDataVersion=1&sendUpdates=all`, {
    method: "POST",
    body: JSON.stringify(eventBody(e)),
  });
  return { id: ev.id as string, htmlLink: ev.htmlLink as string, meetLink: (ev.hangoutLink as string) || null };
}

export async function updateEvent(eventId: string, e: CalendarEventInput) {
  const body: any = eventBody(e);
  if (!e.withMeet) body.conferenceData = null;
  const ev = await gfetch(`${CAL}/events/${encodeURIComponent(eventId)}?conferenceDataVersion=1&sendUpdates=all`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return { id: ev.id as string, htmlLink: ev.htmlLink as string, meetLink: (ev.hangoutLink as string) || null };
}

export async function deleteEvent(eventId: string) {
  try {
    await gfetch(`${CAL}/events/${encodeURIComponent(eventId)}?sendUpdates=all`, { method: "DELETE" });
  } catch (err: any) {
    if (!String(err?.message).includes("410") && !String(err?.message).includes("404")) throw err;
  }
}

/** Busy periods on your Google Calendar. Returns [] if Google isn't connected. */
export async function busyTimes(from: Date, to: Date): Promise<{ start: Date; end: Date }[]> {
  try {
    const j = await gfetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: "primary" }] }),
    });
    const busy = j?.calendars?.primary?.busy || [];
    return busy.map((b: any) => ({ start: new Date(b.start), end: new Date(b.end) }));
  } catch {
    return [];
  }
}

// ---------- Sheets ----------
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

export async function sheetMeta(sheetId: string) {
  return gfetch(`${SHEETS}/${sheetId}?fields=sheets.properties`);
}
export async function sheetBatchUpdate(sheetId: string, requests: unknown[]) {
  return gfetch(`${SHEETS}/${sheetId}:batchUpdate`, { method: "POST", body: JSON.stringify({ requests }) });
}
export async function sheetGet(sheetId: string, range: string): Promise<string[][]> {
  const j = await gfetch(`${SHEETS}/${sheetId}/values/${encodeURIComponent(range)}`);
  return (j?.values as string[][]) || [];
}
export async function sheetUpdate(sheetId: string, range: string, values: unknown[][]) {
  return gfetch(`${SHEETS}/${sheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values }),
  });
}
export async function sheetAppend(sheetId: string, range: string, values: unknown[][]) {
  return gfetch(`${SHEETS}/${sheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values }),
  });
}

// ---------- Gmail ----------
function encodeHeader(s: string) {
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString("base64")}?=`;
}

export async function sendEmail(opts: { to: string[]; subject: string; html: string; replyTo?: string }) {
  const to = [...new Set(opts.to.map((x) => x.trim()).filter(Boolean))];
  if (!to.length) return;
  const lines = [
    `From: ${encodeHeader(env.adminName)} <${env.adminEmail}>`,
    `To: ${to.join(", ")}`,
    ...(opts.replyTo ? [`Reply-To: ${opts.replyTo}`] : []),
    `Subject: ${encodeHeader(opts.subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(opts.html).toString("base64").replace(/(.{76})/g, "$1\r\n"),
  ];
  const raw = Buffer.from(lines.join("\r\n")).toString("base64url");
  await gfetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    body: JSON.stringify({ raw }),
  });
}
