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
| `npm run db:kur` | Canlı veritabanında tabloları oluşturur, boşsa örnek etkinlikleri ekler |
| `npm run db:baskan` | Canlı veritabanında başkan hesabını açar |

## Vercel'de yayınlama

1. Repoyu Vercel'de içe aktarın ve projeye Neon (PostgreSQL) veritabanı bağlayın; `DATABASE_URL` kendiliğinden eklenir. Yalnızca Production ortamına bağlayın ki denemeler canlı veriyi değiştirmesin.
2. Klasörü projeye bağlayın: `vercel link`
3. Tabloları ve örnek etkinlikleri yükleyin: `vercel env run -e production -- npm run db:kur`
4. Başkan hesabını açın: `vercel env run -e production -- npm run db:baskan`. Komut e-postayı ve parolayı sorar, parola ekranda görünmez.

Şemaya yeni tablo eklendiğinde 3. adım yeniden çalıştırılır; mevcut veriler silinmez.

## Teknolojiler

Next.js (App Router, Server Actions), TypeScript, Tailwind CSS, PostgreSQL.
