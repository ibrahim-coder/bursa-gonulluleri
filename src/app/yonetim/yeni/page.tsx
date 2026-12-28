import type { Metadata } from "next";
import Link from "next/link";
import { EventForm } from "@/components/event-form";
import { requireAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Yeni etkinlik" };

export default async function NewEventPage() {
  await requireAdmin();
  return (
    <>
      <Link href="/yonetim" className="baglanti">Etkinlik yönetimi</Link>
      <h1 className="mt-6 mb-8 text-4xl font-bold">Yeni etkinlik</h1>
      <EventForm />
    </>
  );
}
