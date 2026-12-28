import type { Metadata } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import { Header } from "@/components/header";
import "./globals.css";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin", "latin-ext"] });
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "Bursa Gönüllüleri", template: "%s · Bursa Gönüllüleri" },
  description: "Bursa'da fidan dikimi, mama dağıtımı ve temizlik etkinliklerine gönüllü ol.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${figtree.variable} ${bricolage.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-8 pb-20 sm:px-8 sm:pt-12">
          {children}
        </main>
        <footer className="border-t border-cizgi">
          <p className="mx-auto max-w-5xl px-5 py-6 text-sm text-soluk sm:px-8">
            Bursa Gönüllüleri hayali bir dernektir. Bu site İnternet Programcılığı dersinin takım
            projesi olarak hazırlandı.
          </p>
        </footer>
      </body>
    </html>
  );
}
