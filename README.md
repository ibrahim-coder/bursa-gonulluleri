# Bursa Gönüllüleri

Gönüllülük derneği için etkinlik ilanı ve kontenjanlı kayıt sitesi. İnternet Programcılığı dersinin takım projesidir; firma ve kişiler hayalidir.

## İstekler ve karşılıkları

| Dernek başkanının isteği | Sitede |
| --- | --- |
| Etkinlikleri tarih ve kontenjanla ilan edeyim | `/yonetim`: etkinlik ekleme, düzenleme, silme ve katılımcı listesi |
| Gönüllü üye olup etkinliğe kaydolsun | `/uye-ol`, `/giris`, `/etkinlik/[id]`, `/kayitlarim` |
| Kontenjan dolunca kayıt otomatik kapansın | Kayıt anında `COUNT` ile denetlenir |

## Kontenjan nasıl çalışıyor?

Kayıt sayısı hiçbir sütunda tutulmaz, her seferinde `registrations` tablosundan `COUNT` ile hesaplanır. Kayıt işlemi tek bir transaction içindedir: önce etkinlik satırı `SELECT ... FOR UPDATE` ile kilitlenir, sonra sayım yapılır, yer varsa kayıt eklenir. Böylece son yere aynı anda iki kişi başvursa bile yalnızca biri kaydolur. Kod: [`src/lib/events.ts`](src/lib/events.ts), tablolar: [`db/schema.sql`](db/schema.sql).

## Yerelde çalıştırma

Node.js 24 veya üstü gerekir. Ayrı bir veritabanı kurmaya gerek yoktur; gömülü PostgreSQL (PGlite) ilk açılışta örnek içerikle hazırlanır.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Site http://localhost:3000 adresinde açılır. Başkan hesabının yerel giriş bilgileri `.env.local` içindedir. Verileri sıfırlamak için sunucuyu durdurup `.data` klasörünü silin.

## Komutlar

| Komut | İşi |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm test` | Kayıt ve kontenjan testleri (`TEST_DATABASE_URL` verilirse o veritabanında koşar ve **tablolarını boşaltır**) |
| `npm run typecheck` | Tip denetimi |
| `npm run lint` | Kod denetimi |
| `npm run build` | Canlı sürüm derlemesi |
| `npm run db:kur` | Canlı veritabanında tabloları ve başkan hesabını oluşturur |

## Vercel'de yayınlama

1. Repoyu Vercel'de içe aktarın.
2. Projeye Storage bölümünden bir Neon (PostgreSQL) veritabanı bağlayın; `DATABASE_URL` kendiliğinden eklenir.
3. `DATABASE_URL`, `ADMIN_EMAIL` ve `ADMIN_PASSWORD` değerleriyle bir kez `npm run db:kur` çalıştırın. Örnek dosyadaki parola canlıda kabul edilmez.

## Teknolojiler

Next.js (App Router, Server Actions), TypeScript, Tailwind CSS, PostgreSQL.
