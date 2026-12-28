"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp } from "@/app/actions";
import { Field, FormError, SubmitButton } from "./form-bits";

export function AuthForm({ mode, returnTo }: { mode: "giris" | "uye-ol"; returnTo: string }) {
  const isSignUp = mode === "uye-ol";
  const [state, action] = useActionState(isSignUp ? signUp : signIn, {});
  const query = returnTo === "/" ? "" : `?sonra=${encodeURIComponent(returnTo)}`;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-4xl font-bold">{isSignUp ? "Üye ol" : "Giriş yap"}</h1>
      <p className="mt-2 text-soluk">
        {isSignUp ? "Üye olduktan sonra etkinliklere tek tıkla kaydolursun." : "Kayıtlarını görmek ve yeni etkinliğe katılmak için."}
      </p>
      <form action={action} className="mt-8 grid gap-5">
        <input type="hidden" name="sonra" value={returnTo} />
        <FormError message={state.error} />
        {isSignUp && (
          <Field label="Ad soyad" name="full_name">
            <input id="full_name" name="full_name" className="alan" autoComplete="name" required minLength={3} maxLength={80} defaultValue={state.values?.full_name} />
          </Field>
        )}
        <Field label="E-posta" name="email">
          <input id="email" name="email" type="email" className="alan" autoComplete="email" required maxLength={200} defaultValue={state.values?.email} />
        </Field>
        <Field label="Parola" name="password" hint={isSignUp ? "En az 8 karakter." : undefined}>
          <input id="password" name="password" type="password" className="alan" autoComplete={isSignUp ? "new-password" : "current-password"} aria-describedby={isSignUp ? "password-ipucu" : undefined} required minLength={isSignUp ? 8 : undefined} maxLength={200} />
        </Field>
        <SubmitButton>{isSignUp ? "Üye ol" : "Giriş yap"}</SubmitButton>
      </form>
      <p className="mt-6">
        {isSignUp ? "Üyeliğin var mı? " : "Üyeliğin yok mu? "}
        <Link className="baglanti" href={`${isSignUp ? "/giris" : "/uye-ol"}${query}`}>
          {isSignUp ? "Giriş yap" : "Üye ol"}
        </Link>
      </p>
    </div>
  );
}
