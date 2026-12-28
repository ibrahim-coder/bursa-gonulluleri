"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, className = "dugme" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending}>
      {pending ? "Bekle…" : children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  return (
    <div role="alert" className="empty:absolute">
      {message && (
        <p className="rounded-md border border-mercan/40 bg-mercan/8 px-4 py-3 font-medium text-mercan">{message}</p>
      )}
    </div>
  );
}

export function Field({ label, hint, name, children }: { label: string; hint?: string; name: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block font-semibold">{label}</label>
      {children}
      {hint && <p id={`${name}-ipucu`} className="mt-1.5 text-sm text-soluk">{hint}</p>}
    </div>
  );
}
