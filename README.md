# Meeting Planner

Annapurna Gupta's private booking site. It's like Calendly, plus a dashboard, Google Calendar, a two-way Google Sheet and Gmail emails.

**Public pages**
- `/` is the booking page. Students choose a slot and the number of people, add each member's name, email and WhatsApp, pick online or offline, and write an agenda of at least 20 words.
- `/f/<token>` is a private link for booking a follow-up or a new time.
- `/feedback/<token>` is the student feedback form, with stars and a comment. It's saved with the student's email.
- `/privacy` and `/terms`

**Admin pages** (sign in with Google)
- `/admin`: dashboard with counts, pending requests, upcoming meetings, your feedback and student feedback
- `/admin/calendar`: week view with each meeting's full details, plus Reschedule, Cancel, Edit and Mark done
- `/admin/meetings/<id>`: review, accept (every field is editable, and you can add or remove members), decline, edit, reschedule, cancel, and mark done with feedback and a follow-up
- `/admin/availability`: weekly hours, one-off slots, blocked dates and slot settings
- `/admin/new`: schedule a meeting yourself

## Going live

1. **Supabase.** Open SQL Editor, click New query, paste `supabase/schema.sql`, and click Run.
2. **GitHub.** Create a new private repository called `meeting-planner` and upload all the files from this folder.
3. **Vercel.** Click Add New, then Project, and import `meeting-planner`. Add the environment variables listed in `.env.example`, then click Deploy.
4. Set `APP_URL` to the address Vercel gives you, then redeploy.
5. **Google Cloud.** Under Clients, open Meeting Planner web and add:
   - Authorized JavaScript origin: `https://<your-site>`
   - Redirect URI: `https://<your-site>/api/auth/callback/google`
6. Open `https://<your-site>/admin` and sign in with Google. Allow every permission it asks for.
7. **Two-way Sheet sync.** In the Sheet, open Extensions, then Apps Script. Paste `google-apps-script/Code.gs`, fill in `APP_URL` and `SECRET`, then run `setup`.

## How data flows

- A booking is saved as **pending**. You and the student both get an email.
- When you **accept** it, the app creates a Google Calendar event that invites every member, with a Meet link if the meeting is online. It also adds a row to the Sheet and emails everyone a confirmation.
- **Reschedule, cancel and edit** each update the calendar event, the Sheet and the emails.
- **Mark done** saves your rating and notes. Every member is emailed a feedback link, and the email can include your action items and a follow-up link if you want. You can also schedule the follow-up straight away.
- **Sheet edits** to the Location, Agenda, My private note, My rating, My notes and Action items columns flow back into the app. The app keeps the other columns up to date.
- Times are always in India time (IST).
