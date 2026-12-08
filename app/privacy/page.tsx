import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export const metadata = { title: "Privacy policy · Meeting Planner" };

export default function Privacy() {
  return (
    <main className="narrow stack">
      <h1>Privacy policy</h1>
      <p className="muted small">Last updated: 8 December 2026</p>
      <p>Meeting Planner is a personal booking tool run by {env.adminName} ({env.adminEmail}) for scheduling meetings with students and others.</p>
      <h2>What we collect</h2>
      <p>When you request a meeting: your name, email address, WhatsApp number, the names, emails and (optionally) WhatsApp numbers of anyone joining you, your preferred mode (online or offline), and your agenda. After a meeting, if you choose to give feedback: your star rating, your comment and your email address.</p>
      <h2>How it is used</h2>
      <p>Only to review and schedule meetings, send you confirmation, reschedule, cancellation and follow-up emails, add the meeting to {env.adminName}&apos;s Google Calendar (which sends you a calendar invite), coordinate a location on WhatsApp for offline meetings, and keep a private record of meetings and feedback.</p>
      <h2>Where it is stored</h2>
      <p>In a private database (Supabase) and in {env.adminName}&apos;s private Google Sheet and Google Calendar. It is not sold, shared with advertisers, or made public.</p>
      <h2>Google account data</h2>
      <p>The app connects only to {env.adminName}&apos;s own Google account, to create calendar events, check her availability, update her Google Sheet and send emails from her Gmail. It does not access the Google accounts of people who book meetings. Use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements.</p>
      <h2>Your choices</h2>
      <p>To see, correct or delete your information, email {env.adminEmail}.</p>
    </main>
  );
}
