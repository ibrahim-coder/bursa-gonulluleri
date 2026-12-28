import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-4xl font-bold">Bu sayfa yok</h1>
      <p className="mt-3 mb-6 text-soluk">Etkinlik kaldırılmış ya da adres yanlış yazılmış olabilir.</p>
      <Link href="/" className="dugme">Etkinliklere dön</Link>
    </>
  );
}
