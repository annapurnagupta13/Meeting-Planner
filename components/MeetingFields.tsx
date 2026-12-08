import MembersEditor from "./MembersEditor";
import { Meeting } from "@/lib/db";
import { istDateInput, istTimeInput } from "@/lib/time";

/** Editable fields shared by Accept, Edit and New meeting forms. */
export default function MeetingFields({ m, showNote = true }: { m?: Partial<Meeting>; showNote?: boolean }) {
  const start = m?.starts_at ? new Date(m.starts_at) : null;
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="grid4">
        <label className="label">Date<input className="input" type="date" name="date" required defaultValue={start ? istDateInput(start) : ""} /></label>
        <label className="label">Start (IST)<input className="input" type="time" name="time" required defaultValue={start ? istTimeInput(start) : ""} /></label>
        <label className="label">Duration
          <select className="select" name="duration" defaultValue={String(m?.duration_min || 30)}>
            {[15, 20, 30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} min</option>)}
          </select>
        </label>
        <label className="label">Mode
          <select className="select" name="mode" defaultValue={m?.mode || "online"}>
            <option value="online">Online · Google Meet</option>
            <option value="offline">Offline</option>
          </select>
        </label>
      </div>
      <label className="label">Location / meeting note
        <span className="hint">Online: a Meet link is added automatically. Offline: fill this in once you&apos;ve agreed a place on WhatsApp.</span>
        <input className="input" name="location" defaultValue={m?.location || ""} placeholder="e.g. Third Wave Coffee, Indiranagar" />
      </label>
      <MembersEditor initial={(m?.members || []).map((x) => ({ name: x.name, email: x.email, whatsapp: x.whatsapp }))} />
      <label className="label">Agenda<textarea className="textarea" name="agenda" rows={4} required defaultValue={m?.agenda || ""} /></label>
      {showNote && (
        <label className="label">Private prep note <span className="hint">Only you see this. Synced to the Sheet.</span>
          <textarea className="textarea" name="private_note" rows={2} defaultValue={m?.private_note || ""} placeholder="Things to check before the call…" />
        </label>
      )}
    </div>
  );
}
