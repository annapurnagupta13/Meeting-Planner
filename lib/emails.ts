import "server-only";
import { env } from "./env";
import { Meeting } from "./db";
import { fmtDayLong, fmtTime, addMinutes } from "./time";
import { sendEmail } from "./google";

export function esc(s: string | null | undefined): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

const nl2br = (s: string | null | undefined) => esc(s).replace(/\n/g, "<br>");

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F6F5F1;font-family:Arial,Helvetica,sans-serif;color:#16181D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F5F1;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E3E0D8;border-radius:14px">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:bold">${esc(title)}</td></tr>
<tr><td style="padding:8px 28px 28px;font-size:15px;line-height:1.6">${body}
<p style="margin:24px 0 0;color:#5B5F66">— ${esc(env.adminName)}</p></td></tr>
</table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:20px 0"><a href="${esc(href)}" style="display:inline-block;background:#0F6E63;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:10px">${esc(label)}</a></p>`;
}

function whenBox(m: Meeting, opts: { strikeOld?: string } = {}) {
  const start = new Date(m.starts_at);
  const end = addMinutes(start, m.duration_min);
  const where = m.mode === "online"
    ? (m.meet_link ? `Online · <a href="${esc(m.meet_link)}">${esc(m.meet_link)}</a>` : "Online · Google Meet link in your calendar invite")
    : `Offline · ${esc(m.location || "Location will be confirmed on WhatsApp")}`;
  return `<div style="background:#E3F1EE;border-radius:10px;padding:14px 16px;margin:16px 0">
${opts.strikeOld ? `<div style="color:#5B5F66;text-decoration:line-through;font-size:13px">${esc(opts.strikeOld)}</div>` : ""}
<div style="font-weight:bold">${esc(fmtDayLong(start))}</div>
<div>${esc(fmtTime(start))} – ${esc(fmtTime(end))} (IST)</div>
<div style="margin-top:4px">${where}</div></div>`;
}

const allEmails = (m: Meeting) => (m.members || []).map((x) => x.email);
const firstName = (s: string) => s.trim().split(/\s+/)[0] || s;
const greeting = (m: Meeting) => (m.members && m.members.length > 1 ? `Hi ${esc(firstName(m.contact_name))} and team,` : `Hi ${esc(firstName(m.contact_name))},`);

export async function emailRequestReceived(m: Meeting) {
  await sendEmail({
    to: [m.contact_email],
    subject: `Request received: meeting with ${env.adminName}`,
    html: layout("Your request is in", `<p>${greeting(m)}</p>
<p>Thanks for your request. I'll review it and you'll get another email once it's confirmed.</p>
${whenBox(m)}<p style="color:#5B5F66;font-size:13px">This time is requested, not confirmed yet.</p>`),
  });
}

export async function emailAdminNewRequest(m: Meeting) {
  const people = (m.members || []).map((x) => `${esc(x.name)} &lt;${esc(x.email)}&gt;${x.whatsapp ? " · " + esc(x.whatsapp) : ""}`).join("<br>");
  await sendEmail({
    to: [env.adminEmail],
    subject: `New ${m.is_followup ? "follow-up " : ""}request: ${m.contact_name} (${m.members?.length || 1})`,
    html: layout(`New ${m.is_followup ? "follow-up " : ""}meeting request`, `${whenBox(m)}
<p><b>People</b><br>${people}</p><p><b>Agenda</b><br>${nl2br(m.agenda)}</p>
${button(`${env.appUrl}/admin/meetings/${m.id}`, "Review request")}`),
  });
}

export async function emailAccepted(m: Meeting) {
  await sendEmail({
    to: allEmails(m),
    subject: `Confirmed: meeting with ${env.adminName}`,
    html: layout("Your meeting is confirmed", `<p>${greeting(m)}</p><p>Looking forward to it. A calendar invite is on its way too.</p>
${whenBox(m)}${m.mode === "offline" && !m.location ? `<p>I'll message ${esc(m.contact_name)} on WhatsApp to agree the place.</p>` : ""}
<p><b>Agenda</b><br>${nl2br(m.agenda)}</p>`),
  });
}

export async function emailDeclined(m: Meeting, message: string) {
  await sendEmail({
    to: [m.contact_email],
    subject: `About your meeting request with ${env.adminName}`,
    html: layout("I can't take this request", `<p>${greeting(m)}</p><p>Sorry, I'm not able to meet at the time you requested.</p>
${message ? `<p style="font-style:italic">“${nl2br(message)}”</p>` : ""}${button(env.appUrl, "Request another time")}`),
  });
}

export async function emailRescheduled(m: Meeting, oldStart: string, message: string) {
  await sendEmail({
    to: allEmails(m),
    subject: `Rescheduled: your meeting with ${env.adminName}`,
    html: layout("Your meeting has moved", `<p>${greeting(m)}</p><p>I've had to move our meeting. Here's the new time:</p>
${whenBox(m, { strikeOld: `${fmtDayLong(oldStart)} · ${fmtTime(oldStart)}` })}
${message ? `<p style="font-style:italic">“${nl2br(message)}”</p>` : ""}
${button(`${env.appUrl}/f/${m.followup_token}?reason=reschedule`, "Can't make it? Pick another time")}`),
  });
}

export async function emailRescheduleChoose(m: Meeting, message: string) {
  await sendEmail({
    to: allEmails(m),
    subject: `Please pick a new time: meeting with ${env.adminName}`,
    html: layout("Let's find a new time", `<p>${greeting(m)}</p>
<p>I've had to move our meeting on ${esc(fmtDayLong(m.starts_at))} at ${esc(fmtTime(m.starts_at))}. Please pick a new time that works for you.</p>
${message ? `<p style="font-style:italic">“${nl2br(message)}”</p>` : ""}
${button(`${env.appUrl}/f/${m.followup_token}?reason=reschedule`, "Pick a new time")}`),
  });
}

export async function emailCancelled(m: Meeting, message: string) {
  await sendEmail({
    to: allEmails(m),
    subject: `Cancelled: your meeting with ${env.adminName}`,
    html: layout("Your meeting is cancelled", `<p>${greeting(m)}</p>
<p>I'm sorry, I've had to cancel our meeting on <b>${esc(fmtDayLong(m.starts_at))} at ${esc(fmtTime(m.starts_at))}</b>.</p>
${message ? `<p style="font-style:italic">“${nl2br(message)}”</p>` : ""}${button(`${env.appUrl}/f/${m.followup_token}?reason=reschedule`, "Book a new time")}`),
  });
}

export async function emailAfterMeeting(m: Meeting, opts: {
  actionItems: string | null;
  feedbackLinks: { email: string; token: string }[];
  followupLink: boolean;
}) {
  for (const link of opts.feedbackLinks) {
    await sendEmail({
      to: [link.email],
      subject: `Thanks for meeting with ${env.adminName}`,
      html: layout("Thanks for the meeting", `<p>Hi,</p><p>Thanks for meeting on ${esc(fmtDayLong(m.starts_at))}.</p>
${opts.actionItems ? `<p><b>Action items</b><br>${nl2br(opts.actionItems)}</p>` : ""}
<p>I'd love to know how it went. It takes 30 seconds: a star rating and a comment.</p>
${button(`${env.appUrl}/feedback/${link.token}`, "Give feedback")}
<p style="color:#5B5F66;font-size:13px">Your feedback goes only to ${esc(env.adminName)} and is saved with your email address.</p>
${opts.followupLink ? `<p>When you're ready, you can request a follow-up meeting here:</p>${button(`${env.appUrl}/f/${m.followup_token}`, "Request a follow-up")}` : ""}`),
    });
  }
}

export async function emailFollowupLink(m: Meeting) {
  await sendEmail({
    to: allEmails(m),
    subject: `Book a follow-up with ${env.adminName}`,
    html: layout("Book your follow-up", `<p>${greeting(m)}</p><p>When you're ready, pick a time for our follow-up meeting here:</p>
${button(`${env.appUrl}/f/${m.followup_token}`, "Request a follow-up")}`),
  });
}
