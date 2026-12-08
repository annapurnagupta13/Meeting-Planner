import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; reconnect?: string }> }) {
  const { error, reconnect } = await searchParams;
  if (!reconnect && !error && (await isAdmin())) redirect("/admin");
  return (
    <main className="narrow stack" style={{ paddingTop: 80 }}>
      <h1>Meeting Planner</h1>
      <p className="muted" style={{ margin: 0 }}>Sign in with {env.adminEmail}. This also connects your Google Calendar, Sheet and Gmail.</p>
      {error && <div className="alert" role="alert">{error}</div>}
      <a className="btn btn-primary" href="/api/auth/google" style={{ alignSelf: "flex-start" }}>Sign in with Google</a>
      <p className="small muted">If Google shows &quot;Google hasn&apos;t verified this app&quot;, click <b>Advanced</b> → <b>Go to Meeting Planner</b>, then tick every box so the app can use your calendar, sheet and email.</p>
    </main>
  );
}
