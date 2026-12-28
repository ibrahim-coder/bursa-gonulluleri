import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/lib/params";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Giriş yap" };

export default async function SignInPage({ searchParams }: PageProps<"/giris">) {
  const returnTo = safeReturnPath((await searchParams).sonra);
  if (await getUser()) redirect(returnTo);
  return <AuthForm mode="giris" returnTo={returnTo} />;
}
