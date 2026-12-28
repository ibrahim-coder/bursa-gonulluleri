"use client";

import { useActionState } from "react";
import { joinEvent, leaveEvent } from "@/app/actions";
import { FormError, SubmitButton } from "./form-bits";

export function RegistrationForm({ eventId, registered, full }: { eventId: number; registered: boolean; full: boolean }) {
  const [joinState, join] = useActionState(joinEvent, {});
  const [leaveState, leave] = useActionState(leaveEvent, {});
  return (
    <div className="grid gap-4">
      <FormError message={registered ? leaveState.error : joinState.error} />
      {registered ? (
        <form action={leave} className="grid gap-4">
          <input type="hidden" name="event_id" value={eventId} />
          <p role="status" className="font-semibold text-turkuaz">Kaydın alındı, yerin ayrıldı.</p>
          <SubmitButton className="dugme-acik">Kaydımı sil</SubmitButton>
        </form>
      ) : full ? (
        <FullNotice />
      ) : (
        <form action={join} className="grid">
          <input type="hidden" name="event_id" value={eventId} />
          <SubmitButton>Etkinliğe kaydol</SubmitButton>
        </form>
      )}
    </div>
  );
}

export function FullNotice() {
  return <p className="font-medium">Kayıt kapandı. Biri kaydını silerse yer yeniden açılır.</p>;
}
