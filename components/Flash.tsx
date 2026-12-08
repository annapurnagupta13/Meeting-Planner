export default function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <div className="alert" role="alert">{error}</div>;
  if (ok) return <div className="ok" role="status">{ok}</div>;
  return null;
}
