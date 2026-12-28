import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/lib/params";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Üye ol" };

export default async function SignUpPage({ searchParams }: PageProps<"/uye-ol">) {
  const returnTo = safeReturnPath((await searchParams).sonra);
  if (await getUser()) redirect(returnTo);
  return <AuthForm mode="uye-ol" returnTo={returnTo} />;
}
