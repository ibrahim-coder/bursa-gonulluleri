import type { Db, Query } from "./db-core.ts";

export type EventRow = {
  id: number;
  title: string;
  description: string;
  location: string;
  starts_at: Date;
  capacity: number;
  /** COUNT ile o an hesaplanan kayıt sayısı. */
  registered: number;
};

export type EventInput = Pick<
  EventRow,
  "title" | "description" | "location" | "starts_at" | "capacity"
>;

export type Participant = { id: number; full_name: string; email: string; registered_at: Date };

export type RegisterResult = "ok" | "full" | "already" | "past" | "missing";

export type WaitlistEntry = Pick<Participant, "id" | "full_name" | "email">;

export type JoinWaitlistResult = "ok" | "open" | "registered" | "already" | "past" | "missing";

const EVENT_WITH_COUNT = `
  SELECT e.id, e.title, e.description, e.location, e.starts_at, e.capacity,
         COUNT(r.id)::int AS registered
  FROM events e
  LEFT JOIN registrations r ON r.event_id = e.id`;

export function listUpcomingEvents(db: Db) {
  return db.query<EventRow>(
    `${EVENT_WITH_COUNT} WHERE e.starts_at > now() GROUP BY e.id ORDER BY e.starts_at, e.id`,
  );
}

export function listPastEvents(db: Db, limit = 20) {
  return db.query<EventRow>(
    `${EVENT_WITH_COUNT} WHERE e.starts_at <= now() GROUP BY e.id ORDER BY e.starts_at DESC LIMIT $1`,
    [limit],
  );
}

export async function getEvent(db: Db, id: number): Promise<EventRow | undefined> {
  const rows = await db.query<EventRow>(`${EVENT_WITH_COUNT} WHERE e.id = $1 GROUP BY e.id`, [id]);
  return rows[0];
}

export function listEventsOfUser(db: Db, userId: number) {
  return db.query<EventRow>(
    `${EVENT_WITH_COUNT}
     WHERE e.id IN (SELECT event_id FROM registrations WHERE user_id = $1)
     GROUP BY e.id ORDER BY e.starts_at`,
    [userId],
  );
}

export function listParticipants(db: Db, eventId: number) {
  return db.query<Participant>(
    `SELECT u.id, u.full_name, u.email, r.created_at AS registered_at
     FROM registrations r JOIN users u ON u.id = r.user_id
     WHERE r.event_id = $1 ORDER BY r.created_at, r.id`,
    [eventId],
  );
}

export async function isRegistered(db: Db, eventId: number, userId: number) {
  const rows = await db.query(
    "SELECT 1 FROM registrations WHERE event_id = $1 AND user_id = $2",
    [eventId, userId],
  );
  return rows.length > 0;
}

/** Kişinin yedek listedeki sırası (1'den başlar); listede değilse 0. */
export async function getWaitlistPosition(db: Db, eventId: number, userId: number) {
  const [{ position }] = await db.query<{ position: number }>(
    `SELECT COUNT(w.id)::int AS position
     FROM waitlist me JOIN waitlist w ON w.event_id = me.event_id AND w.id <= me.id
     WHERE me.event_id = $1 AND me.user_id = $2`,
    [eventId, userId],
  );
  return position;
}

export function listWaitlist(db: Db, eventId: number) {
  return db.query<WaitlistEntry>(
    `SELECT u.id, u.full_name, u.email
     FROM waitlist w JOIN users u ON u.id = w.user_id
     WHERE w.event_id = $1 ORDER BY w.id`,
    [eventId],
  );
}

/**
 * Boş yerleri sırayla yedeklerle doldurur. Etkinlik satırı çağıran
 * transaction içinde FOR UPDATE ile kilitlenmiş olmalıdır.
 */
async function promoteFromWaitlist(query: Query, eventId: number, capacity: number) {
  await query(
    `WITH promoted AS (
       DELETE FROM waitlist WHERE id IN (
         SELECT id FROM waitlist WHERE event_id = $1 ORDER BY id
         LIMIT GREATEST(0, $2::int - (SELECT COUNT(*) FROM registrations WHERE event_id = $1))
       ) RETURNING id, event_id, user_id
     )
     INSERT INTO registrations (event_id, user_id)
     SELECT event_id, user_id FROM promoted ORDER BY id`,
    [eventId, capacity],
  );
}

/**
 * Gönüllüyü etkinliğe kaydeder.
 *
 * FOR UPDATE etkinlik satırını kilitler: son yer için aynı anda gelen iki
 * istek sıraya girer, ikincisi COUNT'u ilk kayıt eklendikten sonra görür.
 * Boş yer varsa önce yedekler yerleşir; yeni gelen onların önüne geçemez.
 */
export function registerForEvent(db: Db, eventId: number, userId: number): Promise<RegisterResult> {
  return db.transaction(async (query) => {
    const [event] = await query<{ capacity: number; past: boolean }>(
      "SELECT capacity, starts_at <= now() AS past FROM events WHERE id = $1 FOR UPDATE",
      [eventId],
    );
    if (!event) return "missing";
    if (event.past) return "past";
    await promoteFromWaitlist(query, eventId, event.capacity);

    const [{ registered, mine }] = await query<{ registered: number; mine: number }>(
      `SELECT COUNT(*)::int AS registered,
              COUNT(*) FILTER (WHERE user_id = $2)::int AS mine
       FROM registrations WHERE event_id = $1`,
      [eventId, userId],
    );
    if (mine > 0) return "already";
    if (registered >= event.capacity) return "full";

    await query("INSERT INTO registrations (event_id, user_id) VALUES ($1, $2)", [eventId, userId]);
    return "ok";
  });
}

/** Kaydı siler, açılan yere ilk yedeği yerleştirir. Geçmiş etkinliklerin katılım kaydı değişmez. */
export function cancelRegistration(db: Db, eventId: number, userId: number): Promise<boolean> {
  return db.transaction(async (query) => {
    const [event] = await query<{ capacity: number }>(
      "SELECT capacity FROM events WHERE id = $1 AND starts_at > now() FOR UPDATE",
      [eventId],
    );
    if (!event) return false;

    const removed = await query(
      "DELETE FROM registrations WHERE event_id = $1 AND user_id = $2 RETURNING id",
      [eventId, userId],
    );
    if (removed.length === 0) return false;

    await promoteFromWaitlist(query, eventId, event.capacity);
    return true;
  });
}

/** Kontenjan doluysa gönüllüyü yedek listenin sonuna ekler. */
export function joinWaitlist(db: Db, eventId: number, userId: number): Promise<JoinWaitlistResult> {
  return db.transaction(async (query) => {
    const [event] = await query<{ capacity: number; past: boolean }>(
      "SELECT capacity, starts_at <= now() AS past FROM events WHERE id = $1 FOR UPDATE",
      [eventId],
    );
    if (!event) return "missing";
    if (event.past) return "past";
    await promoteFromWaitlist(query, eventId, event.capacity);

    const [{ registered, mine, waiting }] = await query<{ registered: number; mine: number; waiting: number }>(
      `SELECT COUNT(*)::int AS registered,
              COUNT(*) FILTER (WHERE user_id = $2)::int AS mine,
              (SELECT COUNT(*) FROM waitlist WHERE event_id = $1 AND user_id = $2)::int AS waiting
       FROM registrations WHERE event_id = $1`,
      [eventId, userId],
    );
    if (mine > 0) return "registered";
    if (waiting > 0) return "already";
    if (registered < event.capacity) return "open";

    await query("INSERT INTO waitlist (event_id, user_id) VALUES ($1, $2)", [eventId, userId]);
    return "ok";
  });
}

export function leaveWaitlist(db: Db, eventId: number, userId: number): Promise<boolean> {
  return db.transaction(async (query) => {
    await query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [eventId]);
    const removed = await query(
      "DELETE FROM waitlist WHERE event_id = $1 AND user_id = $2 RETURNING id",
      [eventId, userId],
    );
    return removed.length > 0;
  });
}

export async function createEvent(db: Db, input: EventInput) {
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO events (title, description, location, starts_at, capacity)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [input.title, input.description, input.location, input.starts_at, input.capacity],
  );
  return row.id;
}

/** Kontenjan, mevcut kayıt sayısının altına indirilemez; artarsa açılan yerlere yedekler yerleşir. */
export function updateEvent(
  db: Db,
  id: number,
  input: EventInput,
): Promise<{ status: "ok" | "missing" } | { status: "too_small"; registered: number }> {
  return db.transaction(async (query) => {
    const locked = await query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [id]);
    if (locked.length === 0) return { status: "missing" };

    const [{ registered }] = await query<{ registered: number }>(
      "SELECT COUNT(*)::int AS registered FROM registrations WHERE event_id = $1",
      [id],
    );
    if (input.capacity < registered) return { status: "too_small", registered };

    await query(
      `UPDATE events SET title = $2, description = $3, location = $4, starts_at = $5, capacity = $6
       WHERE id = $1`,
      [id, input.title, input.description, input.location, input.starts_at, input.capacity],
    );
    if (input.starts_at > new Date()) await promoteFromWaitlist(query, id, input.capacity);
    return { status: "ok" };
  });
}

export async function deleteEvent(db: Db, id: number) {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}
