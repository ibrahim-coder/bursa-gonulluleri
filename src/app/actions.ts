"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import * as events from "@/lib/events";
import { parseLocalInput } from "@/lib/format";
import { parseId, safeReturnPath } from "@/lib/params";
import { hashPassword, verifyPassword } from "@/lib/password";
import { endSession, requireAdmin, requireUser, startSession } from "@/lib/session";

export type FormState = { error?: string; values?: Record<string, string> };

const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
};

const isUniqueViolation = (error: unknown) =>
  typeof error === "object" && error !== null && "code" in error && error.code === "23505";

export async function signUp(_: FormState, data: FormData): Promise<FormState> {
  const fullName = text(data, "full_name").replace(/\s+/g, " ");
  const email = text(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "");
  const fail = (error: string) => ({ error, values: { full_name: fullName, email } });

  if (fullName.length < 3 || fullName.length > 80) return fail("Adını ve soyadını yaz.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)
    return fail("E-posta adresi geçerli görünmüyor. Örnek: ad@ornek.com");
  if (password.length < 8 || password.length > 200) return fail("Parola en az 8 karakter olmalı.");

  const db = await getDb();
  let userId: number;
  try {
    const [user] = await db.query<{ id: number }>(
      "INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id",
      [fullName, email, await hashPassword(password)],
    );
    userId = user.id;
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Bu e-postayla bir üyelik var. Giriş yapmayı dene.");
    throw error;
  }
  await startSession(userId);
  revalidatePath("/", "layout");
  redirect(safeReturnPath(data.get("sonra")));
}

export async function signIn(_: FormState, data: FormData): Promise<FormState> {
  const email = text(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "").slice(0, 200);
  const db = await getDb();
  const [user] = await db.query<{ id: number; password_hash: string; role: string }>(
    "SELECT id, password_hash, role FROM users WHERE email = $1",
    [email],
  );
  if (!user || !(await verifyPassword(password, user.password_hash)))
    return { error: "E-posta ya da parola yanlış.", values: { email } };

  await startSession(user.id);
  revalidatePath("/", "layout");
  const target = safeReturnPath(data.get("sonra"));
  redirect(target === "/" && user.role === "baskan" ? "/yonetim" : target);
}

export async function signOut() {
  await endSession();
  revalidatePath("/", "layout");
  redirect("/");
}

const REGISTER_ERRORS: Record<Exclude<events.RegisterResult, "ok">, string> = {
  full: "Son yer az önce doldu. Yedek listeye girebilirsin.",
  already: "Bu etkinliğe zaten kayıtlısın.",
  past: "Bu etkinlik başladı, kayıt kapandı.",
  missing: "Bu etkinlik kaldırılmış.",
};

export async function joinEvent(_: FormState, data: FormData): Promise<FormState> {
  const id = parseId(data.get("event_id"));
  if (!id) return { error: REGISTER_ERRORS.missing };
  const user = await requireUser(`/etkinlik/${id}`);
  if (user.role === "baskan") return { error: "Başkan hesabıyla etkinliğe kayıt olunmaz." };

  const result = await events.registerForEvent(await getDb(), id, user.id);
  revalidatePath("/", "layout");
  return result === "ok" ? {} : { error: REGISTER_ERRORS[result] };
}

export async function leaveEvent(_: FormState, data: FormData): Promise<FormState> {
  const id = parseId(data.get("event_id"));
  if (!id) return { error: REGISTER_ERRORS.missing };
  const user = await requireUser(`/etkinlik/${id}`);
  const removed = await events.cancelRegistration(await getDb(), id, user.id);
  revalidatePath("/", "layout");
  return removed ? {} : { error: "Kaydın silinemedi. Etkinlik başlamış olabilir." };
}

const WAITLIST_ERRORS: Record<Exclude<events.JoinWaitlistResult, "ok">, string> = {
  open: "Bu etkinlikte yer açıldı, doğrudan kaydolabilirsin.",
  registered: REGISTER_ERRORS.already,
  already: "Zaten yedek listedesin.",
  past: REGISTER_ERRORS.past,
  missing: REGISTER_ERRORS.missing,
};

export async function joinWaitlist(_: FormState, data: FormData): Promise<FormState> {
  const id = parseId(data.get("event_id"));
  if (!id) return { error: WAITLIST_ERRORS.missing };
  const user = await requireUser(`/etkinlik/${id}`);
  if (user.role === "baskan") return { error: "Başkan hesabıyla yedek listeye girilmez." };

  const result = await events.joinWaitlist(await getDb(), id, user.id);
  revalidatePath("/", "layout");
  return result === "ok" ? {} : { error: WAITLIST_ERRORS[result] };
}

export async function leaveWaitlist(_: FormState, data: FormData): Promise<FormState> {
  const id = parseId(data.get("event_id"));
  if (!id) return { error: WAITLIST_ERRORS.missing };
  const user = await requireUser(`/etkinlik/${id}`);
  const removed = await events.leaveWaitlist(await getDb(), id, user.id);
  revalidatePath("/", "layout");
  return removed ? {} : { error: "Yedek listede değilsin." };
}

export async function saveEvent(_: FormState, data: FormData): Promise<FormState> {
  await requireAdmin();
  const values = {
    title: text(data, "title"),
    description: text(data, "description"),
    location: text(data, "location"),
    starts_at: text(data, "starts_at"),
    capacity: text(data, "capacity"),
  };
  const fail = (error: string) => ({ error, values });

  const startsAt = parseLocalInput(values.starts_at);
  const capacity = Number(values.capacity);
  if (values.title.length < 3 || values.title.length > 120) return fail("Başlık 3 ile 120 karakter arasında olmalı.");
  if (!startsAt) return fail("Tarih ve saati seç.");
  if (startsAt <= new Date()) return fail("Etkinlik tarihi ileride olmalı.");
  if (values.location.length < 2 || values.location.length > 160) return fail("Buluşma yerini yaz.");
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000)
    return fail("Kontenjan 1 ile 1000 arasında bir tam sayı olmalı.");
  if (values.description.length < 10 || values.description.length > 3000)
    return fail("Açıklama 10 ile 3000 karakter arasında olmalı.");

  const db = await getDb();
  const input = { ...values, starts_at: startsAt, capacity };
  let id = parseId(data.get("event_id"));
  if (id) {
    const result = await events.updateEvent(db, id, input);
    if (result.status === "missing") return fail("Bu etkinlik kaldırılmış.");
    if (result.status === "too_small")
      return fail(`Şu an ${result.registered} kişi kayıtlı. Kontenjan bunun altına inemez.`);
  } else {
    id = await events.createEvent(db, input);
  }
  revalidatePath("/", "layout");
  redirect(`/yonetim/${id}?kaydedildi=1`);
}

export async function removeEvent(data: FormData) {
  await requireAdmin();
  const id = parseId(data.get("event_id"));
  if (id) await events.deleteEvent(await getDb(), id);
  revalidatePath("/", "layout");
  redirect("/yonetim");
}
