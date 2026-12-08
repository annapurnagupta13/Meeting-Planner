import { NextRequest, NextResponse } from "next/server";
import { exchangeCode, fetchUserEmail } from "@/lib/google";
import { env } from "@/lib/env";
import { setSetting } from "@/lib/db";
import { makeSessionValue, sessionCookie } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const fail = (msg: string) => NextResponse.redirect(`${env.appUrl}/admin/login?error=${encodeURIComponent(msg)}`);
  if (url.searchParams.get("error")) return fail("Google sign-in was cancelled.");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("mp_oauth_state")?.value) return fail("Sign-in expired. Please try again.");

  try {
    const tokens = await exchangeCode(code);
    const user = await fetchUserEmail(tokens.access_token);
    if (!user.verified || user.email !== env.adminEmail) return fail(`${user.email} is not allowed to manage this planner.`);
    if (tokens.refresh_token) await setSetting("google_refresh_token", tokens.refresh_token);
    await setSetting("google_error", null);
    const res = NextResponse.redirect(`${env.appUrl}/admin`);
    res.cookies.set(sessionCookie.name, makeSessionValue(user.email), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: sessionCookie.maxAge });
    res.cookies.delete("mp_oauth_state");
    return res;
  } catch (err) {
    console.error(err);
    return fail("Google sign-in failed. Please try again.");
  }
}
