// Canlı veritabanında dernek başkanının hesabını açar. Parola ekranda gösterilmez.
// Kullanım: vercel env run -e production -- npm run db:baskan
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { createPgDb } from "../src/lib/db-core.ts";
import { ensureAdmin } from "../src/lib/seed.ts";

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const url = process.env.DATABASE_URL ?? fail("DATABASE_URL tanımlı değil.");
if (!process.stdin.isTTY) fail("Bu komutu doğrudan terminalde çalıştırın; parolayı orada sorar.");

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const prompt = createInterface({ input: process.stdin, output, terminal: true });

async function askHidden(question: string) {
  process.stdout.write(question);
  hidden = true;
  const answer = await prompt.question("");
  hidden = false;
  process.stdout.write("\n");
  return answer;
}

const email = (await prompt.question("Başkanın e-postası: ")).trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("E-posta adresi geçerli görünmüyor.");
const password = await askHidden("Parola (en az 10 karakter, yazarken görünmez): ");
if (password.length < 10 || password.length > 200) fail("Parola en az 10 karakter olmalı.");
if ((await askHidden("Parola, bir kez daha: ")) !== password) fail("Parolalar aynı değil.");
prompt.close();

const db = await createPgDb(url);
try {
  const created = await ensureAdmin(db, { email, password });
  console.log(created ? "Başkan hesabı açıldı. Siteden giriş yapabilirsiniz." : "Başkan hesabı zaten var, değişiklik yapılmadı.");
} finally {
  await db.close();
}
