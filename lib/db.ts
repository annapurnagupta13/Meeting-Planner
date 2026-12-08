import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseSecretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export type MeetingStatus = "pending" | "accepted" | "declined" | "cancelled" | "completed" | "no_show";

export interface Member {
  id?: string;
  meeting_id?: string;
  name: string;
  email: string;
  whatsapp: string | null;
  is_primary: boolean;
  position: number;
}

export interface Meeting {
  id: string;
  status: MeetingStatus;
  starts_at: string;
  duration_min: number;
  mode: "online" | "offline";
  location: string | null;
  agenda: string;
  private_note: string | null;
  contact_name: string;
  contact_email: string;
  contact_whatsapp: string;
  is_followup: boolean;
  requested_by: "student" | "admin";
  parent_meeting_id: string | null;
  google_event_id: string | null;
  calendar_link: string | null;
  meet_link: string | null;
  followup_token: string;
  status_message: string | null;
  created_at: string;
  updated_at: string;
  members?: Member[];
  admin_feedback?: AdminFeedback | null;
}

export interface AdminFeedback {
  meeting_id: string;
  rating: number | null;
  outcome: string | null;
  notes: string | null;
  action_items: string | null;
}

export interface StudentFeedback {
  id: string;
  meeting_id: string;
  email: string;
  token: string;
  rating: number | null;
  comment: string | null;
  expires_at: string;
  submitted_at: string | null;
  created_at: string;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await db().from("settings").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db().from("settings").upsert({ key, value, updated_at: new Date().toISOString() });
}

/** Load one meeting with its members and your feedback. */
export async function loadMeeting(id: string): Promise<Meeting | null> {
  const { data, error } = await db()
    .from("meetings")
    .select("*, members(*), admin_feedback(*)")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return normalize(data);
}

export function normalize(row: any): Meeting {
  const members: Member[] = (row.members || []).slice().sort((a: Member, b: Member) => a.position - b.position);
  const fb = Array.isArray(row.admin_feedback) ? row.admin_feedback[0] ?? null : row.admin_feedback ?? null;
  return { ...row, members, admin_feedback: fb };
}
