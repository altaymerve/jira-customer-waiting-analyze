import { currentStatus, segments } from "./analytics";
import { HOUR } from "./generate";
import type { Ticket } from "./types";

/** Tamamlanmış bir işin aşama süreleri (saat, takvim saati). */
export interface Durations {
  /** İlk dönüş: Waiting for Support'ta geçen süre */
  firstResponseH: number;
  /** Analiz: In Analyze'da geçen toplam süre */
  analysisH: number;
  /** Geliştirme: In Development'ta geçen toplam süre (geri dönüşler dâhil) */
  devH: number;
  /** Test: Ready For Test + In Test */
  testH: number;
  /** Açılıştan Done'a toplam süre */
  totalH: number;
}

/** Yalnızca Done talepler için; açık ya da iptal talepte null (süre henüz oluşmadı). */
export function ticketDurations(t: Ticket, now: number): Durations | null {
  if (currentStatus(t) !== "Done") return null;
  const segs = segments(t, now);
  const sum = (...names: string[]) => segs.filter((s) => names.includes(s.status)).reduce((a, s) => a + s.hours, 0);
  const done = t.transitions.find((x) => x.to === "Done")!.at;
  return {
    firstResponseH: sum("Waiting for Support"),
    analysisH: sum("In Analyze"),
    devH: sum("In Development"),
    testH: sum("Ready For Test", "In Test"),
    totalH: (done - t.created) / HOUR,
  };
}

export function durationsByKey(tickets: Ticket[], now: number): Record<string, Durations> {
  const out: Record<string, Durations> = {};
  for (const t of tickets) {
    const d = ticketDurations(t, now);
    if (d) out[t.key] = d;
  }
  return out;
}
