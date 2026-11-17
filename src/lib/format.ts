const nf1 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1, minimumFractionDigits: 0 });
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
