import MeetingFields from "@/components/MeetingFields";
import Flash from "@/components/Flash";
import SubmitButton from "@/components/SubmitButton";
import { createAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";

export default async function NewMeeting({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <>
      <h1 style={{ fontSize: 28 }}>Schedule a meeting</h1>
      <Flash {...sp} />
      <form action={createAction} className="card stack" style={{ gap: 20, maxWidth: 900 }}>
        <p className="muted small" style={{ margin: 0 }}>This skips the request step: it goes straight onto your calendar and the Sheet, and everyone gets an invite and a confirmation email.</p>
        <MeetingFields />
        <SubmitButton style={{ alignSelf: "flex-end" }} pendingText="Scheduling…">Schedule &amp; invite</SubmitButton>
      </form>
    </>
  );
}
