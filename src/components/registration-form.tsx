"use client";

import { useActionState } from "react";
import { joinEvent, joinWaitlist, leaveEvent, leaveWaitlist } from "@/app/actions";
import { FormError, SubmitButton } from "./form-bits";

type Props = {
  eventId: number;
  registered: boolean;
  full: boolean;
  /** Yedek listedeki sıra; listede değilse 0. */
  position: number;
};

export function RegistrationForm({ eventId, registered, full, position }: Props) {
  const [joinState, join] = useActionState(joinEvent, {});
  const [leaveState, leave] = useActionState(leaveEvent, {});
  const [enterState, enter] = useActionState(joinWaitlist, {});
  const [exitState, exit] = useActionState(leaveWaitlist, {});
  const error = registered
    ? leaveState.error
    : position > 0
      ? exitState.error
      : (enterState.error ?? joinState.error);
  return (
    <div className="grid gap-4">
      <FormError message={error} />
      {registered ? (
        <form action={leave} className="grid gap-4">
          <input type="hidden" name="event_id" value={eventId} />
          <p role="status" className="font-semibold text-turkuaz">Kaydın alındı, yerin ayrıldı.</p>
          <SubmitButton className="dugme-acik">Kaydımı sil</SubmitButton>
        </form>
      ) : position > 0 ? (
        <form action={exit} className="grid gap-4">
          <input type="hidden" name="event_id" value={eventId} />
          <div role="status">
            <p className="font-semibold text-turkuaz">Yedek listede {position}. sıradasın.</p>
            <p className="mt-1 text-sm text-soluk">Sıran gelince kaydın kendiliğinden yapılır.</p>
          </div>
          <SubmitButton className="dugme-acik">Yedek listeden çık</SubmitButton>
        </form>
      ) : full ? (
        <form action={enter} className="grid gap-4">
          <input type="hidden" name="event_id" value={eventId} />
          <FullNotice />
          <SubmitButton>Yedek listeye gir</SubmitButton>
        </form>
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
  return <p className="font-medium">Kontenjan doldu. Yer açılırsa yedek listedekiler sırayla kaydolur.</p>;
}
