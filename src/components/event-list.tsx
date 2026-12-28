import Link from "next/link";
import type { EventRow } from "@/lib/events";
import { formatDay, formatMonth, formatTime, formatYear } from "@/lib/format";
import { Quota } from "./quota";

type Props = { events: EventRow[]; basePath?: string; past?: boolean };

export function EventList({ events, basePath = "/etkinlik", past = false }: Props) {
  return (
    <ul className="border-t border-cizgi">
      {events.map((event) => (
        <li
          key={event.id}
          className="relative grid grid-cols-[4rem_1fr] gap-x-5 gap-y-4 border-b border-cizgi py-6 transition-colors hover:bg-kagit sm:grid-cols-[5rem_1fr_20rem] sm:gap-x-8"
        >
          <time dateTime={event.starts_at.toISOString()} className="text-center leading-tight">
            <span className="block font-baslik text-4xl font-bold text-cini">{formatDay(event.starts_at)}</span>
            <span className="block font-semibold">{formatMonth(event.starts_at)}</span>
            <span className="block text-sm text-soluk">{formatYear(event.starts_at)}</span>
          </time>
          <div className="min-w-0">
            <h3 className="text-xl leading-snug font-bold wrap-anywhere">
              <Link href={`${basePath}/${event.id}`} className="after:absolute after:inset-0">
                {event.title}
              </Link>
            </h3>
            <p className="mt-1 text-soluk">
              {formatTime(event.starts_at)}, {event.location}
            </p>
          </div>
          <div className="col-start-2 sm:col-start-3">
            {past ? (
              <p className="text-sm text-soluk">{event.registered} gönüllü katıldı</p>
            ) : (
              <Quota capacity={event.capacity} registered={event.registered} />
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
