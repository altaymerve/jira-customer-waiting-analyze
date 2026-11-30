const nf1 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });
/** Analistin yeni iş alabilmesine kadar gün → "şimdi uygun" / "uygun tarih 18 Kas (1 gün sonra)" / "uygun tarih yok". */
export function availabilityText(days: number, nowMs: number): string {
  if (days === 0) return "şimdi uygun";
  if (!Number.isFinite(days)) return "uygun tarih yok";
  return `uygun tarih ${dateFmt.format(nowMs + days * 86_400_000)} (${days} gün sonra)`;
}
/** Cümle başı için ilk harfi büyütür (Türkçe kurallarıyla). */
export const sentenceCase = (s: string) => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);

export const num = (x: number, d = 1) =>
  new Intl.NumberFormat("tr-TR", { maximumFractionDigits: d, minimumFractionDigits: 0 }).format(x);

/** 48 saate kadar saat, sonrası gün. */
export function dur(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return "Yok";
  if (hours < 1) return "<1 sa";
  if (hours < 48) return `${Math.round(hours)} sa`;
  return `${nf1.format(hours / 24)} gün`;
}

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" });
const dateTimeFmt = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul",
});
export const fmtDate = (ms: number) => dateFmt.format(ms);
export const fmtDateTime = (ms: number) => dateTimeFmt.format(ms);
export const pct = (x: number) => `%${Math.round(x * 100)}`;
