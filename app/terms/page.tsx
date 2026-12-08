import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata = { title: "Terms · Meeting Planner" };

export default function Terms() {
  return (
    <main className="narrow stack">
      <h1>Terms of use</h1>
      <p>Meeting Planner lets you request a meeting with {env.adminName}. A request is not a confirmed meeting until you receive a confirmation email. Meetings may be declined, rescheduled or cancelled, and you will be told by email if that happens.</p>
      <p>Please give accurate details and a genuine agenda. Do not use this site to send spam or abusive content.</p>
      <p>The service is provided as is, free of charge. Questions: {env.adminEmail}.</p>
    </main>
  );
}
