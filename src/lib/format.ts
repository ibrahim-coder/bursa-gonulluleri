// Sunucu nerede çalışırsa çalışsın tarihler Türkiye saatiyle gösterilir.
const timeZone = "Europe/Istanbul";
const make = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("tr-TR", { timeZone, ...options });

const day = make({ day: "numeric" });
const month = make({ month: "short" });
const year = make({ year: "numeric" });
const time = make({ hour: "2-digit", minute: "2-digit" });
const long = make({ day: "numeric", month: "long", year: "numeric", weekday: "long" });

export const formatDay = (date: Date) => day.format(date);
export const formatMonth = (date: Date) => month.format(date);
export const formatYear = (date: Date) => year.format(date);
export const formatTime = (date: Date) => time.format(date);
export const formatLong = (date: Date) => long.format(date);

/** Türkiye 2016'dan beri yıl boyu UTC+3 kullanıyor. */
export function parseLocalInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+03:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const toLocalInput = (date: Date) =>
  new Date(date.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 16);
