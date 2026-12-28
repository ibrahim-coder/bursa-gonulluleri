import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createPgDb, createPgliteDb, installSchema, type Db } from "../src/lib/db-core.ts";
import * as events from "../src/lib/events.ts";

let db: Db;
const future = new Date(Date.now() + 7 * 24 * 3600 * 1000);
const past = new Date(Date.now() - 24 * 3600 * 1000);
const details = { title: "Deneme", description: "Açıklama", location: "Bursa", starts_at: future };

before(async () => {
  // TEST_DATABASE_URL verilirse testler gerçek PostgreSQL üzerinde koşar.
  const url = process.env.TEST_DATABASE_URL;
  db = url ? await createPgDb(url) : await createPgliteDb();
  await installSchema(db);
});
after(() => db.close());
beforeEach(() => db.exec("TRUNCATE users, sessions, events, registrations, waitlist RESTART IDENTITY CASCADE"));

async function addUsers(count: number) {
  const rows = await db.query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash)
     SELECT 'Kişi ' || n, 'k' || n || '@ornek.test', '!' FROM generate_series(1, $1::int) n RETURNING id`,
    [count],
  );
  return rows.map((row) => row.id);
}

/** İlk `capacity` kişi kayıtlı, kalanlar sırayla yedekte olan bir etkinlik kurar. */
async function fullEvent(capacity: number, waiting: number) {
  const event = await events.createEvent(db, { ...details, capacity });
  const users = await addUsers(capacity + waiting);
  for (const id of users.slice(0, capacity)) assert.equal(await events.registerForEvent(db, event, id), "ok");
  for (const id of users.slice(capacity)) assert.equal(await events.joinWaitlist(db, event, id), "ok");
  return { event, users };
}

const registeredIds = async (event: number) => (await events.listParticipants(db, event)).map((p) => p.id);
const waitingIds = async (event: number) => (await events.listWaitlist(db, event)).map((p) => p.id);

test("dolu etkinlikte yedekler geliş sırasıyla dizilir", async () => {
  const { event, users: [a, b, c] } = await fullEvent(1, 2);
  assert.deepEqual(await waitingIds(event), [b, c]);
  assert.equal(await events.getWaitlistPosition(db, event, b), 1);
  assert.equal(await events.getWaitlistPosition(db, event, c), 2);
  assert.equal(await events.getWaitlistPosition(db, event, a), 0);
});

test("yer varken, kayıtlıyken ya da ikinci kez yedek listeye girilmez", async () => {
  const event = await events.createEvent(db, { ...details, capacity: 1 });
  const [a, b] = await addUsers(2);
  assert.equal(await events.joinWaitlist(db, event, a), "open");
  await events.registerForEvent(db, event, a);
  assert.equal(await events.joinWaitlist(db, event, a), "registered");

  const results = await Promise.all([1, 2].map(() => events.joinWaitlist(db, event, b)));
  assert.deepEqual(results.sort(), ["already", "ok"]);
  assert.deepEqual(await waitingIds(event), [b]);
});

test("geçmiş ve olmayan etkinliğin yedek listesine girilmez", async () => {
  const event = await events.createEvent(db, { ...details, starts_at: past, capacity: 1 });
  const [a] = await addUsers(1);
  assert.equal(await events.joinWaitlist(db, event, a), "past");
  assert.equal(await events.joinWaitlist(db, 9999, a), "missing");
});

test("listeden çıkanın arkasındakiler bir sıra öne geçer", async () => {
  const { event, users: [, b, c, d] } = await fullEvent(1, 3);
  assert.equal(await events.leaveWaitlist(db, event, b), true);
  assert.equal(await events.leaveWaitlist(db, event, b), false);
  assert.equal(await events.getWaitlistPosition(db, event, c), 1);
  assert.equal(await events.getWaitlistPosition(db, event, d), 2);

  assert.equal(await events.joinWaitlist(db, event, b), "ok");
  assert.deepEqual(await waitingIds(event), [c, d, b]);
});

test("kayıt silinince yedekteki ilk kişi kaydolur", async () => {
  const { event, users: [a, b, c, d] } = await fullEvent(2, 2);
  assert.equal(await events.cancelRegistration(db, event, a), true);
  assert.deepEqual(await registeredIds(event), [b, c]);
  assert.deepEqual(await waitingIds(event), [d]);
  assert.equal(await events.getWaitlistPosition(db, event, d), 1);
});

test("kaydı olmayanın silme isteği yedek listeyi ilerletmez", async () => {
  const { event, users: [a, b] } = await fullEvent(1, 1);
  assert.equal(await events.cancelRegistration(db, event, b), false);
  assert.deepEqual(await registeredIds(event), [a]);
  assert.deepEqual(await waitingIds(event), [b]);
});

test("geçmiş etkinlikte kayıt silinmez, yedekler yerleşmez", async () => {
  const { event, users: [a, b] } = await fullEvent(1, 1);
  await db.query("UPDATE events SET starts_at = $2 WHERE id = $1", [event, past]);
  assert.equal(await events.cancelRegistration(db, event, a), false);
  assert.deepEqual(await registeredIds(event), [a]);
  assert.deepEqual(await waitingIds(event), [b]);
});

test("kontenjan artınca açılan yerler sırayla yedeklerle dolar", async () => {
  const { event, users: [a, b, c, d] } = await fullEvent(1, 3);
  assert.deepEqual(await events.updateEvent(db, event, { ...details, capacity: 3 }), { status: "ok" });
  assert.deepEqual(await registeredIds(event), [a, b, c]);
  assert.deepEqual(await waitingIds(event), [d]);
});

test("kontenjan yedek sayısından çok artarsa liste boşalır, kalan yer açık olur", async () => {
  const { event } = await fullEvent(1, 1);
  const [{ id: late }] = await db.query<{ id: number }>(
    "INSERT INTO users (full_name, email, password_hash) VALUES ('Geç Gelen', 'gec@ornek.test', '!') RETURNING id",
  );
  await events.updateEvent(db, event, { ...details, capacity: 3 });
  assert.deepEqual(await waitingIds(event), []);
  assert.equal(await events.registerForEvent(db, event, late), "ok");
  assert.equal((await events.getEvent(db, event))?.registered, 3);
});

test("yedekte bekleyen varken yeni gelen sırayı atlayamaz", async () => {
  const { event, users: [a, b, c] } = await fullEvent(1, 2);
  assert.equal(await events.registerForEvent(db, event, c), "full");
  await events.cancelRegistration(db, event, a);
  assert.equal(await events.registerForEvent(db, event, a), "full");
  assert.deepEqual(await registeredIds(event), [b]);

  // Yer başka bir yoldan açılmış olsa bile önce sıradaki yedek yerleşir.
  await db.query("UPDATE events SET capacity = 2 WHERE id = $1", [event]);
  assert.equal(await events.registerForEvent(db, event, a), "full");
  assert.deepEqual(await registeredIds(event), [b, c]);
});

test("aynı anda silinen kayıtlar ve yeni istekler sırayı bozmaz", async () => {
  const { event, users } = await fullEvent(3, 5);
  const newcomers = (
    await db.query<{ id: number }>(
      `INSERT INTO users (full_name, email, password_hash)
       SELECT 'Yeni ' || n, 'y' || n || '@ornek.test', '!' FROM generate_series(1, 5) n RETURNING id`,
    )
  ).map((row) => row.id);

  const [removed, joined] = await Promise.all([
    Promise.all(users.slice(0, 3).map((id) => events.cancelRegistration(db, event, id))),
    Promise.all(newcomers.map((id) => events.registerForEvent(db, event, id))),
  ]);
  assert.deepEqual(removed, [true, true, true]);
  assert.ok(joined.every((result) => result === "full"));
  assert.deepEqual((await registeredIds(event)).sort((x, y) => x - y), users.slice(3, 6));
  assert.deepEqual(await waitingIds(event), users.slice(6));
});

test("etkinlik silinince yedek listesi de silinir", async () => {
  const { event } = await fullEvent(1, 2);
  await events.deleteEvent(db, event);
  assert.equal((await db.query("SELECT 1 FROM waitlist")).length, 0);
});
