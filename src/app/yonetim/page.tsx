import type { Metadata } from "next";
import Link from "next/link";
import { EventList } from "@/components/event-list";
import { getDb } from "@/lib/db";
import { listPastEvents, listUpcomingEvents } from "@/lib/events";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Yönetim" };

export default async function AdminPage() {
  const user = await requireAdmin();
  const db = await getDb();
  const [upcoming, past] = await Promise.all([listUpcomingEvents(db), listPastEvents(db)]);
  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Etkinlik yönetimi</h1>
          <p className="mt-2 text-soluk">Merhaba {user.full_name}. Düzenlemek ya da katılımcıları görmek için bir etkinlik seç.</p>
        </div>
        <Link href="/yonetim/yeni" className="dugme">Yeni etkinlik</Link>
      </div>
      {upcoming.length > 0 ? (
        <EventList events={upcoming} basePath="/yonetim" />
      ) : (
        <p className="border-y border-cizgi py-8 text-soluk">Yaklaşan etkinlik yok. Yeni bir etkinlik ilan et.</p>
      )}
      {past.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-bold">Geçmiş etkinlikler</h2>
          <EventList events={past} basePath="/yonetim" past />
        </section>
      )}
    </>
  );
}
