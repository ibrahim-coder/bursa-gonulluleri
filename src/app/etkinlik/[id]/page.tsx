import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Quota } from "@/components/quota";
import { FullNotice, RegistrationForm } from "@/components/registration-form";
import { getDb } from "@/lib/db";
import { getEvent, getWaitlistPosition, isRegistered } from "@/lib/events";
import { formatLong, formatTime } from "@/lib/format";
import { parseId } from "@/lib/params";
import { getUser } from "@/lib/session";

const load = cache(async (rawId: string) => {
  const id = parseId(rawId);
  const event = id ? await getEvent(await getDb(), id) : undefined;
  if (!event) notFound();
  return { event, past: event.starts_at.getTime() <= Date.now() };
});

export async function generateMetadata({ params }: PageProps<"/etkinlik/[id]">): Promise<Metadata> {
  const { event } = await load((await params).id);
  return { title: event.title };
}

export default async function EventPage({ params }: PageProps<"/etkinlik/[id]">) {
  const { event, past } = await load((await params).id);
  const user = await getUser();
  const mine = user ? await isRegistered(await getDb(), event.id, user.id) : false;
  const position = user ? await getWaitlistPosition(await getDb(), event.id, user.id) : 0;
  const full = event.registered >= event.capacity;

  return (
    <>
      <Link href="/" className="baglanti">Tüm etkinlikler</Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-14">
        <article className="min-w-0">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight wrap-anywhere sm:text-5xl">
            {event.title}
          </h1>
          <dl className="mt-6 grid gap-4 border-y border-cizgi py-5 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-soluk">Ne zaman</dt>
              <dd className="font-semibold">{formatLong(event.starts_at)}, {formatTime(event.starts_at)}</dd>
            </div>
            <div>
              <dt className="text-sm text-soluk">Nerede</dt>
              <dd className="font-semibold wrap-anywhere">{event.location}</dd>
            </div>
          </dl>
          <p className="mt-6 max-w-prose text-lg leading-relaxed whitespace-pre-line wrap-anywhere">
            {event.description}
          </p>
        </article>

        <aside aria-label="Kayıt" className="grid gap-6 self-start rounded-lg border border-cizgi bg-kagit p-6">
          <Quota capacity={event.capacity} registered={event.registered} />
          {past ? (
            <p className="font-medium">Bu etkinlik geçti, kayıt kapalı.</p>
          ) : user?.role === "baskan" ? (
            <Link href={`/yonetim/${event.id}`} className="dugme">Etkinliği yönet</Link>
          ) : user ? (
            <RegistrationForm eventId={event.id} registered={mine} full={full} position={position} />
          ) : (
            <div className="grid gap-3">
              {full && <FullNotice />}
              <Link href={`/uye-ol?sonra=/etkinlik/${event.id}`} className="dugme">
                {full ? "Üye ol" : "Üye ol ve kaydol"}
              </Link>
              <Link href={`/giris?sonra=/etkinlik/${event.id}`} className="dugme-acik">Giriş yap</Link>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
