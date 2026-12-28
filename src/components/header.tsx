import Link from "next/link";
import { signOut } from "@/app/actions";
import { getUser } from "@/lib/session";

export async function Header() {
  const user = await getUser();
  const link = "inline-flex min-h-11 items-center font-medium hover:underline underline-offset-4";
  return (
    <header className="border-b border-cizgi bg-kagit">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-5 py-2 sm:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 font-baslik text-lg font-bold">
          <span aria-hidden className="grid grid-cols-2 gap-0.5">
            <i className="size-2 rounded-xs bg-cini" />
            <i className="size-2 rounded-xs bg-turkuaz" />
            <i className="size-2 rounded-xs bg-turkuaz" />
            <i className="size-2 rounded-xs bg-mercan" />
          </span>
          Bursa Gönüllüleri
        </Link>
        <nav aria-label="Ana menü" className="flex flex-wrap items-center gap-x-5 text-[0.95rem]">
          {user ? (
            <>
              {user.role === "baskan" ? (
                <Link href="/yonetim" className={link}>Yönetim</Link>
              ) : (
                <Link href="/kayitlarim" className={link}>Kayıtlarım</Link>
              )}
              <form action={signOut}>
                <button className={link}>Çıkış yap</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/giris" className={link}>Giriş yap</Link>
              <Link href="/uye-ol" className={`${link} text-cini`}>Üye ol</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
