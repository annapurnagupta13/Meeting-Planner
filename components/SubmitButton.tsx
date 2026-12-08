"use client";
import { useFormStatus } from "react-dom";

/** A submit button that disables itself and shows "Saving…" while the form is being sent. */
export default function SubmitButton({ children, className = "btn btn-primary", style, pendingText = "Saving…" }: {
  children: React.ReactNode; className?: string; style?: React.CSSProperties; pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return <button className={className} style={style} disabled={pending} aria-busy={pending}>{pending ? pendingText : children}</button>;
}
