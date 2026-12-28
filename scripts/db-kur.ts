// Canlı veritabanını hazırlar: tabloları açar, boşsa örnek etkinlikleri ekler.
// Kullanım: vercel env run -e production -- npm run db:kur
import { createPgDb, installSchema } from "../src/lib/db-core.ts";
import { seedSamples } from "../src/lib/seed.ts";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) {
  console.error("DATABASE_URL tanımlı değil. Yerelde bu komuta gerek yok: npm run dev yeterli.");
  process.exit(1);
}

const db = await createPgDb(DATABASE_URL);
try {
  await installSchema(db);
  const added = await seedSamples(db);
  console.log(added ? "Tablolar ve örnek etkinlikler hazır." : "Tablolar hazır; içerik zaten olduğu için ekleme yapılmadı.");
} finally {
  await db.close();
}
