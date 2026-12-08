import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { db, setSetting } from "@/lib/db";
import { env } from "@/lib/env";
import { EDITABLE_COLUMNS } from "@/lib/sheet";

// Called by the Apps Script in your Google Sheet when you edit a cell.
export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const secret = env.sheetWebhookSecret;
  const given = String(b?.secret || "");
  if (!secret || given.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const changes: { id: string; header: string; value: string }[] = Array.isArray(b.changes) ? b.changes.slice(0, 200) : [];
  let applied = 0;
  for (const c of changes) {
    const col = EDITABLE_COLUMNS[c.header];
    if (!col || !/^[0-9a-f-]{36}$/i.test(String(c.id))) continue;
    let value: string | number | null = String(c.value ?? "").trim() || null;
    if (col.kind === "rating") {
      const n = Math.round(Number(value));
      value = n >= 1 && n <= 5 ? n : null;
    }
    if (col.table === "meetings") {
      if (col.field === "agenda" && !value) continue;
      const { error } = await db().from("meetings").update({ [col.field]: value, updated_at: new Date().toISOString() }).eq("id", c.id);
      if (!error) applied++;
    } else {
      const { error } = await db().from("admin_feedback").upsert({ meeting_id: c.id, [col.field]: value, updated_at: new Date().toISOString() });
      if (!error) applied++;
    }
  }
  if (applied) await setSetting("sheet_inbound", { at: new Date().toISOString(), applied });
  return NextResponse.json({ ok: true, applied });
}
