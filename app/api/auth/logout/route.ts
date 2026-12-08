import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { sessionCookie } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.redirect(`${env.appUrl}/admin/login`, 303);
  res.cookies.delete(sessionCookie.name);
  return res;
}
