/** Yalnızca site içi adreslere dönülür; dış adrese yönlendirme engellenir. */
export function safeReturnPath(value: unknown) {
  return typeof value === "string" && /^\/(?![/\\])[^\\\s]*$/.test(value) ? value : "/";
}

export function parseId(value: unknown) {
  const id = typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : 0;
  return id > 0 ? id : null;
}
