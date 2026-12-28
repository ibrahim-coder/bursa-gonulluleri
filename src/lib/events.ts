import type { Db } from "./db-core.ts";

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

/**
 * Gönüllüyü etkinliğe kaydeder.
 *
 * FOR UPDATE etkinlik satırını kilitler: son yer için aynı anda gelen iki
 * istek sıraya girer, ikincisi COUNT'u ilk kayıt eklendikten sonra görür.
 */
export function registerForEvent(db: Db, eventId: number, userId: number): Promise<RegisterResult> {
  return db.transaction(async (query) => {
    const [event] = await query<{ capacity: number; past: boolean }>(
      "SELECT capacity, starts_at <= now() AS past FROM events WHERE id = $1 FOR UPDATE",
      [eventId],
    );
    if (!event) return "missing";
    if (event.past) return "past";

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

/** Geçmiş etkinliklerin katılım kaydı değişmez. */
export async function cancelRegistration(db: Db, eventId: number, userId: number) {
  const rows = await db.query(
    `DELETE FROM registrations r USING events e
     WHERE e.id = r.event_id AND r.event_id = $1 AND r.user_id = $2 AND e.starts_at > now()
     RETURNING r.id`,
    [eventId, userId],
  );
  return rows.length > 0;
}

export async function createEvent(db: Db, input: EventInput) {
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO events (title, description, location, starts_at, capacity)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [input.title, input.description, input.location, input.starts_at, input.capacity],
  );
  return row.id;
}

/** Kontenjan, mevcut kayıt sayısının altına indirilemez. */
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
    return { status: "ok" };
  });
}

export async function deleteEvent(db: Db, id: number) {
  await db.query("DELETE FROM events WHERE id = $1", [id]);
}
