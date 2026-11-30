import type { Person, TimeOff } from "./types";

/**
 * Müsaitlik takvimi: kişinin önümüzdeki iş günlerinde izin, toplantı ya da eğitimde olup olmadığı.
 * Atama puanındaki müsaitlik, sprint kapasitesi ve "uygun tarih" bu takvimden etkilenir.
 * Saf fonksiyonlar; günler UTC olarak hesaplanır (aynı veri, her yerde aynı sonuç). Hafta sonu iş günü değildir.
 */

const DAY = 86_400_000;
/** Bir sprint penceresi: bugünden başlayarak 10 iş günü. */
export const SPRINT_DAYS = 10;

const dayStart = (ms: number) => Math.floor(ms / DAY) * DAY;
export const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const isWorkday = (ms: number) => {
  const d = new Date(ms).getUTCDay();
  return d !== 0 && d !== 6;
};

/** `nowMs` gününden başlayan `n` iş günü (bugün iş günüyse bugün dahil). */
export function workdaysFrom(nowMs: number, n: number = SPRINT_DAYS): number[] {
  const out: number[] = [];
  for (let t = dayStart(nowMs); out.length < n; t += DAY) if (isWorkday(t)) out.push(t);
  return out;
}

/** O gün kişi müsait değilse nedeni. */
export function offOn(p: Pick<Person, "calendar">, ms: number): TimeOff | undefined {
  const iso = isoOf(ms);
  return p.calendar?.find((o) => o.from <= iso && iso <= o.to);
}

export type DayState = "musait" | "izin" | "toplanti" | "egitim";
export interface AgendaDay {
  iso: string;
  ms: number;
  /** "17 Kas Sal" */
  label: string;
  /** "Sal" */
  weekday: string;
  /** "17" */
  day: string;
  state: DayState;
  /** Müsait değilse neden: "Yıllık izin" */
  note?: string;
}

const STATE: Record<TimeOff["kind"], DayState> = { izin: "izin", toplantı: "toplanti", eğitim: "egitim" };
const LABEL = new Intl.DateTimeFormat("tr-TR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const WEEKDAY = new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" });
const DAYNUM = new Intl.DateTimeFormat("tr-TR", { day: "numeric", timeZone: "UTC" });

/** Önümüzdeki `n` iş günü: her biri müsait ya da neden müsait değil. */
export function agenda(p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS): AgendaDay[] {
  return workdaysFrom(nowMs, n).map((ms) => {
    const off = offOn(p, ms);
    return { iso: isoOf(ms), ms, label: LABEL.format(ms), weekday: WEEKDAY.format(ms), day: DAYNUM.format(ms), state: off ? STATE[off.kind] : "musait", note: off?.label };
  });
}

/** Penceredeki müsait olmayan iş günü sayısı. */
export const offDays = (p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS) =>
  agenda(p, nowMs, n).filter((d) => d.state !== "musait").length;

/** Takvim çarpanı, 0–1: pencerenin ne kadarı müsait. Kapasiteyi bununla çarparız. */
export const capacityFactor = (p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS) =>
  1 - offDays(p, nowMs, n) / n;

/** Kapasiteyi takvime göre düşürür (0,1'e yuvarlanır). */
export const adjustCapacity = (base: number, p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS) =>
  Math.round(base * capacityFactor(p, nowMs, n) * 10) / 10;

/** Penceredeki ilk müsait gün (yoksa null). */
export const nextFreeDay = (p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS): AgendaDay | null =>
  agenda(p, nowMs, n).find((d) => d.state === "musait") ?? null;

/**
 * "Uygun tarih"i takvime göre kaydırır: `waitDays` gün sonrası hafta sonuna ya da izne denk geliyorsa sonraki müsait güne atar.
 * `extraDays` kayma miktarıdır (0 = tarih değişmedi).
 */
export function shiftWait(p: Pick<Person, "calendar">, nowMs: number, waitDays: number): { atMs: number; extraDays: number } {
  if (!Number.isFinite(waitDays)) return { atMs: nowMs, extraDays: 0 };
  const start = dayStart(nowMs) + Math.max(0, waitDays) * DAY;
  let t = start;
  for (let i = 0; i < 60 && (!isWorkday(t) || offOn(p, t)); i++) t += DAY;
  return { atMs: t, extraDays: Math.round((t - start) / DAY) };
}

const SHORT = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });

/** Takvimin tek cümlelik özeti: "10 iş gününün 8'i müsait (23–24 Kas Yıllık izin)". */
export function availabilitySentence(p: Pick<Person, "calendar">, nowMs: number, n: number = SPRINT_DAYS): string {
  const days = agenda(p, nowMs, n);
  const off = days.filter((d) => d.state !== "musait");
  if (off.length === 0) return `${n} iş gününün hepsi müsait.`;
  // Ardışık izinli günleri aralık olarak yaz: "23–24 Kas Yıllık izin"
  const groups: { from: AgendaDay; to: AgendaDay; note?: string }[] = [];
  for (const d of off) {
    const g = groups.at(-1);
    if (g && g.note === d.note && d.ms - g.to.ms <= 3 * DAY) g.to = d;
    else groups.push({ from: d, to: d, note: d.note });
  }
  const parts = groups.map((g) => {
    const a = SHORT.format(g.from.ms);
    const b = SHORT.format(g.to.ms);
    return `${g.from.ms === g.to.ms ? a : `${a.split(" ")[0]}–${b}`} ${g.note ?? ""}`.trim();
  });
  return `${n} iş gününün ${n - off.length}'i müsait (${parts.join(", ")}).`;
}
