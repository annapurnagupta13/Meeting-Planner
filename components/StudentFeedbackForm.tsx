"use client";
import { useState } from "react";

const words = ["", "Poor", "Below expectations", "Okay", "Good", "Excellent"];

export default function StudentFeedbackForm({ token }: { token: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setError("Please choose a star rating.");
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/feedback/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rating, comment }) });
      const j = await res.json();
      if (!j.ok) setError(j.error || "Something went wrong."); else setDone(true);
    } catch { setError("Network problem. Please try again."); }
    setBusy(false);
  }

  if (done) return <div className="ok">Thank you! Your feedback has been sent.</div>;
  return (
    <form onSubmit={submit} className="card stack" style={{ gap: 18 }}>
      <div className="stack-sm">
        <span className="bold">Your rating *</span>
        <div className="stars" role="group" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" className="star" aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={n <= rating} onClick={() => setRating(n)}>★</button>
          ))}
        </div>
        <span className="small muted">{rating ? `${rating} of 5 · ${words[rating]}` : "Tap a star"}</span>
      </div>
      <label className="label">What worked, and what could be better?
        <textarea className="textarea" rows={5} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Be as honest as you like…" />
      </label>
      {error && <div className="alert" role="alert">{error}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send feedback"}</button>
    </form>
  );
}
