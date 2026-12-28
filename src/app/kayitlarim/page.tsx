import type { Metadata } from "next";
import Link from "next/link";
import { EventList } from "@/components/event-list";
import { getDb } from "@/lib/db";
import { listEventsOfUser } from "@/lib/events";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Kayıtlarım" };

async function loadMine(userId: number) {
  const events = await listEventsOfUser(await getDb(), userId);
  const now = Date.now();
  return {
    upcoming: events.filter((event) => event.starts_at.getTime() > now),
    past: events.filter((event) => event.starts_at.getTime() <= now).reverse(),
  };
}

export default async function MyEventsPage() {
  const user = await requireUser("/kayitlarim");
  const { upcoming, past } = await loadMine(user.id);
  return (
    <>
      <h1 className="text-4xl font-bold">Kayıtlarım</h1>
      <p className="mt-2 mb-8 text-soluk">Merhaba {user.full_name}, katılacağın etkinlikler burada.</p>
      {upcoming.length > 0 ? (
        <EventList events={upcoming} />
      ) : (
        <p className="border-y border-cizgi py-8">
          Yaklaşan bir kaydın yok. <Link href="/" className="baglanti">Etkinliklere bak</Link>
        </p>
      )}
      {past.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-bold">Katıldıkların</h2>
          <EventList events={past} past />
        </section>
      )}
    </>
  );
}
