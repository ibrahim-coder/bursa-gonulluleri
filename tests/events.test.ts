import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createPgDb, createPgliteDb, installSchema, type Db } from "../src/lib/db-core.ts";
import * as events from "../src/lib/events.ts";
import { hashPassword, verifyPassword } from "../src/lib/password.ts";
import { ensureAdmin, seed } from "../src/lib/seed.ts";

let db: Db;
const future = new Date(Date.now() + 7 * 24 * 3600 * 1000);
const past = new Date(Date.now() - 24 * 3600 * 1000);

before(async () => {
  // TEST_DATABASE_URL verilirse testler gerçek PostgreSQL üzerinde koşar.
  const url = process.env.TEST_DATABASE_URL;
  db = url ? await createPgDb(url) : await createPgliteDb();
  await installSchema(db);
});
after(() => db.close());
beforeEach(() => db.exec("TRUNCATE users, sessions, events, registrations RESTART IDENTITY CASCADE"));

const addEvent = (capacity: number, starts_at = future) =>
  events.createEvent(db, { title: "Deneme", description: "Açıklama", location: "Bursa", starts_at, capacity });

async function addUsers(count: number) {
  const rows = await db.query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash)
     SELECT 'Kişi ' || n, 'k' || n || '@ornek.test', '!' FROM generate_series(1, $1::int) n RETURNING id`,
    [count],
  );
  return rows.map((row) => row.id);
}

test("kontenjan dolunca yeni kayıt alınmaz", async () => {
  const event = await addEvent(2);
  const [a, b, c] = await addUsers(3);
  assert.equal(await events.registerForEvent(db, event, a), "ok");
  assert.equal(await events.registerForEvent(db, event, b), "ok");
  assert.equal(await events.registerForEvent(db, event, c), "full");
  assert.equal((await events.getEvent(db, event))?.registered, 2);
});

test("aynı anda gelen 20 istekten yalnızca kontenjan kadarı kaydolur", async () => {
  const event = await addEvent(3);
  const users = await addUsers(20);
  const results = await Promise.all(users.map((id) => events.registerForEvent(db, event, id)));
  assert.equal(results.filter((r) => r === "ok").length, 3);
  assert.equal(results.filter((r) => r === "full").length, 17);
  assert.equal((await events.getEvent(db, event))?.registered, 3);
});

test("aynı kişi iki kez kaydolamaz", async () => {
  const event = await addEvent(5);
  const [a] = await addUsers(1);
  const results = await Promise.all([1, 2].map(() => events.registerForEvent(db, event, a)));
  assert.deepEqual(results.sort(), ["already", "ok"]);
});

test("kaydını silen kişinin yeri yeniden açılır", async () => {
  const event = await addEvent(1);
  const [a, b] = await addUsers(2);
  await events.registerForEvent(db, event, a);
  assert.equal(await events.registerForEvent(db, event, b), "full");
  assert.equal(await events.cancelRegistration(db, event, a), true);
  assert.equal(await events.registerForEvent(db, event, b), "ok");
});

test("geçmiş ve olmayan etkinliğe kayıt yapılmaz", async () => {
  const event = await addEvent(5, past);
  const [a] = await addUsers(1);
  assert.equal(await events.registerForEvent(db, event, a), "past");
  assert.equal(await events.registerForEvent(db, 9999, a), "missing");
});

test("kontenjan kayıt sayısının altına indirilemez", async () => {
  const event = await addEvent(3);
  for (const id of await addUsers(2)) await events.registerForEvent(db, event, id);
  const input = { title: "Yeni", description: "Açıklama", location: "Bursa", starts_at: future };
  assert.deepEqual(await events.updateEvent(db, event, { ...input, capacity: 1 }), {
    status: "too_small",
    registered: 2,
  });
  assert.deepEqual(await events.updateEvent(db, event, { ...input, capacity: 2 }), { status: "ok" });
});

test("örnek içerik dosyadaki sayılarla gelir ve ikinci kez eklenmez", async () => {
  const options = { adminEmail: "Seda@ornek.test", adminPassword: "deneme-parolasi" };
  assert.equal(await seed(db, options), true);
  assert.equal(await seed(db, options), false);
  const rows = await db.query<{ capacity: number; registered: number }>(
    `SELECT e.capacity, COUNT(r.id)::int AS registered FROM events e
     LEFT JOIN registrations r ON r.event_id = e.id WHERE e.id IN (1, 2) GROUP BY e.id ORDER BY e.id`,
  );
  assert.deepEqual(rows.map((r) => [r.registered, r.capacity]), [[31, 40], [15, 15]]);
});

test("başkan hesabı bir kez kurulur ve aynı e-postalı üyeliği güvenle devralır", async () => {
  const [{ id }] = await db.query<{ id: number }>(
    "INSERT INTO users (full_name, email, password_hash) VALUES ('Başkası', 'seda@ornek.test', 'eski') RETURNING id",
  );
  await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('x', $1, now() + interval '1 day')", [id]);

  assert.equal(await ensureAdmin(db, { email: "Seda@ornek.test", password: "yeni-parola" }), true);
  assert.equal(await ensureAdmin(db, { email: "baska@ornek.test", password: "yeni-parola" }), false);

  const users = await db.query<{ role: string; password_hash: string }>("SELECT role, password_hash FROM users");
  assert.equal(users.length, 1);
  assert.equal(users[0].role, "baskan");
  assert.equal(await verifyPassword("yeni-parola", users[0].password_hash), true);
  assert.equal((await db.query("SELECT 1 FROM sessions")).length, 0);
});

test("parola özeti doğru parolayı tanır, yanlışı ve geçersiz özeti reddeder", async () => {
  const hash = await hashPassword("dogru-parola");
  assert.equal(await verifyPassword("dogru-parola", hash), true);
  assert.equal(await verifyPassword("yanlis", hash), false);
  assert.equal(await verifyPassword("!", "!"), false);
});
