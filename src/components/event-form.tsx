"use client";

import { useActionState } from "react";
import { saveEvent } from "@/app/actions";
import { Field, FormError, SubmitButton } from "./form-bits";

type Props = { eventId?: number; initial?: Record<string, string> };

export function EventForm({ eventId, initial }: Props) {
  const [state, action] = useActionState(saveEvent, {});
  const values = state.values ?? initial ?? {};
  return (
    <form action={action} className="grid max-w-2xl gap-5">
      {eventId && <input type="hidden" name="event_id" value={eventId} />}
      <FormError message={state.error} />
      <Field label="Başlık" name="title">
        <input id="title" name="title" className="alan" required minLength={3} maxLength={120} defaultValue={values.title} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Tarih ve saat" name="starts_at">
          <input id="starts_at" name="starts_at" type="datetime-local" className="alan" required defaultValue={values.starts_at} />
        </Field>
        <Field label="Kontenjan" name="capacity" hint="Bu sayıya ulaşınca kayıt kendiliğinden kapanır.">
          <input id="capacity" name="capacity" type="number" className="alan" required min={1} max={1000} step={1} aria-describedby="capacity-ipucu" defaultValue={values.capacity} />
        </Field>
      </div>
      <Field label="Buluşma yeri" name="location">
        <input id="location" name="location" className="alan" required minLength={2} maxLength={160} defaultValue={values.location} />
      </Field>
      <Field label="Açıklama" name="description" hint="Ne yapılacak, gönüllü yanında ne getirmeli?">
        <textarea id="description" name="description" className="alan" rows={6} required minLength={10} maxLength={3000} aria-describedby="description-ipucu" defaultValue={values.description} />
      </Field>
      <div>
        <SubmitButton>{eventId ? "Değişiklikleri kaydet" : "Etkinliği ilan et"}</SubmitButton>
      </div>
    </form>
  );
}
