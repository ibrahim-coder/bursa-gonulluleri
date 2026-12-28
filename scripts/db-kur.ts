// Canlı (Neon) veritabanını kurar: tabloları açar, başkan hesabını ve örnek etkinlikleri ekler.
// Kullanım: DATABASE_URL, ADMIN_EMAIL ve ADMIN_PASSWORD tanımlıyken `npm run db:kur`
import { readFile } from "node:fs/promises";
import { createPgDb, installSchema } from "../src/lib/db-core.ts";
import { seed } from "../src/lib/seed.ts";

const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!DATABASE_URL) {
  console.error("DATABASE_URL tanımlı değil. Yerel geliştirmede bu komuta gerek yok: npm run dev yeterli.");
  process.exit(1);
}
const example = await readFile(".env.example", "utf8");
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10 || example.includes(`ADMIN_PASSWORD=${ADMIN_PASSWORD}`)) {
  console.error("ADMIN_PASSWORD en az 10 karakter olmalı ve .env.example içindeki örnek parola olmamalı.");
  process.exit(1);
}

const db = await createPgDb(DATABASE_URL);
try {
  await installSchema(db);
  const added = await seed(db, { adminEmail: ADMIN_EMAIL, adminPassword: ADMIN_PASSWORD });
  console.log(added ? "Tablolar ve örnek içerik hazır." : "Tablolar hazır; veritabanı dolu olduğu için içerik eklenmedi.");
} finally {
  await db.close();
}
