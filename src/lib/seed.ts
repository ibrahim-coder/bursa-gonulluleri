import type { Db } from "./db-core.ts";
import { hashPassword } from "./password.ts";

const FIRST_NAMES = ["Elif", "Mert", "Zeynep", "Emre", "Derya", "Can", "Ece", "Burak"];
const LAST_NAMES = ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik"];

// İlk iki etkinlik müşteri dosyasından; diğerleri aynı içerikten çoğaltıldı.
const EVENTS = [
  {
    title: "Uludağ yamacında fidan dikimi",
    description:
      "Uludağ'ın eteğindeki alana birlikte fidan dikiyoruz. Fidan, kürek ve eldiven bizden. Kalın tabanlı ayakkabı giy, yanına su al. Daha önce fidan dikmemiş olman sorun değil, başlamadan önce gösteriyoruz.",
    location: "Uludağ yamacı, Bursa",
    startsAt: "2027-11-16T09:30:00+03:00",
    capacity: 40,
    registered: 31,
  },
  {
    title: "Sokak hayvanlarına mama dağıtımı",
    description:
      "Küçük gruplara ayrılıp mahallelerdeki beslenme noktalarına mama ve su bırakıyoruz. Mamalar dernek tarafından karşılanıyor. Yürüyüş yaklaşık iki saat sürüyor.",
    location: "Osmangazi, Bursa",
    startsAt: "2027-11-09T10:00:00+03:00",
    capacity: 15,
    registered: 15,
  },
  {
    title: "Nilüfer Çayı kıyı temizliği",
    description:
      "Çay kıyısındaki atıkları topluyor, geri dönüşüme gidecekleri ayırıyoruz. Eldiven ve çöp torbası bizden, çizme ya da eski bir ayakkabı senden.",
    location: "Nilüfer, Bursa",
    startsAt: "2027-01-17T10:00:00+03:00",
    capacity: 25,
    registered: 11,
  },
  {
    title: "Barınakta kulübe onarımı",
    description:
      "Kışa dayanamayan kulübelerin çatılarını yeniliyor, içlerini yalıtıyoruz. Çekiç tutabilen herkes gelebilir. Malzemeler hazır olacak.",
    location: "Yıldırım, Bursa",
    startsAt: "2027-02-06T11:00:00+03:00",
    capacity: 12,
    registered: 11,
  },
];

/** Boş veritabanına başkan hesabını ve örnek içeriği ekler; doluysa dokunmaz. */
export async function seed(db: Db, options: { adminEmail?: string; adminPassword?: string }) {
  const [{ total }] = await db.query<{ total: number }>("SELECT COUNT(*)::int AS total FROM users");
  if (total > 0) return false;

  const { adminEmail, adminPassword } = options;
  if (!adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_EMAIL ve ADMIN_PASSWORD tanımlı değil. .env.example dosyasını .env.local olarak kopyalayın.",
    );
  }
  const passwordHash = await hashPassword(adminPassword);

  await db.transaction(async (query) => {
    await query(
      "INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, 'baskan')",
      ["Seda Hanım", adminEmail.trim().toLowerCase(), passwordHash],
    );

    // Hayali gönüllüler: parola özetleri geçersiz olduğu için bu hesaplarla giriş yapılamaz.
    const volunteerIds: number[] = [];
    for (let i = 0; i < 40; i++) {
      const name = `${FIRST_NAMES[i % 8]} ${LAST_NAMES[Math.floor(i / 8)]}`;
      const [user] = await query<{ id: number }>(
        "INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, '!') RETURNING id",
        [name, `gonullu${i + 1}@ornek.test`],
      );
      volunteerIds.push(user.id);
    }

    for (const [index, event] of EVENTS.entries()) {
      const [{ id }] = await query<{ id: number }>(
        `INSERT INTO events (title, description, location, starts_at, capacity)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [event.title, event.description, event.location, event.startsAt, event.capacity],
      );
      for (let i = 0; i < event.registered; i++) {
        await query("INSERT INTO registrations (event_id, user_id) VALUES ($1, $2)", [
          id,
          volunteerIds[(i + index * 7) % volunteerIds.length],
        ]);
      }
    }
  });
  return true;
}
