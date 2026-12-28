import "server-only";
import { mkdir } from "node:fs/promises";
import { createPgDb, createPgliteDb, installSchema, type Db } from "./db-core.ts";
import { seed } from "./seed.ts";

// Geliştirme sırasında modüller yeniden yüklenir; bağlantı globalThis'te tek kalır.
const store = globalThis as typeof globalThis & { __db?: Promise<Db> };

export function getDb(): Promise<Db> {
  store.__db ??= open().catch((error) => {
    store.__db = undefined;
    throw error;
  });
  return store.__db;
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) return createPgDb(url);

  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL tanımlı değil. Vercel'de projeye bir Neon veritabanı bağlayın.");
  }

  await mkdir(".data", { recursive: true });
  const db = await createPgliteDb(".data/pglite");
  await installSchema(db);
  await seed(db, {
    adminEmail: process.env.ADMIN_EMAIL,
    adminPassword: process.env.ADMIN_PASSWORD,
  });
  return db;
}
