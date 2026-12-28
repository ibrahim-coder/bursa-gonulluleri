import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "./db.ts";

const COOKIE = "oturum";
const DAYS = 30;

export type User = { id: number; full_name: string; email: string; role: "gonullu" | "baskan" };

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function startSession(userId: number) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 24 * 3600 * 1000);
  await db.query("DELETE FROM sessions WHERE expires_at < now()");
  // Veritabanında yalnızca özet durur; tablo sızsa bile oturumlar ele geçmez.
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)", [
    digest(token),
    userId,
    expires,
  ]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.query("DELETE FROM sessions WHERE token_hash = $1", [digest(token)]);
  }
  store.delete(COOKIE);
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [user] = await db.query<User>(
    `SELECT u.id, u.full_name, u.email, u.role FROM sessions s
     JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [digest(token)],
  );
  return user ?? null;
});

export async function requireUser(returnTo: string) {
  const user = await getUser();
  if (!user) redirect(`/giris?sonra=${encodeURIComponent(returnTo)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/yonetim");
  if (user.role !== "baskan") redirect("/");
  return user;
}
