import { currentStatus, isOpen, median, segments } from "./analytics";
import { DAY } from "./generate";
import { ANALYST_STATUSES } from "./statuses";
import type { StatusName, Ticket } from "./types";

/** Analistin yükü = üzerindeki açık iş SAYISI (BR-02). Müşteri yanıtı bekleyen iş de dâhildir. */
export function analystLoads(tickets: Ticket[], statuses: StatusName[] = ANALYST_STATUSES): Record<string, number> {
  const loads: Record<string, number> = {};
  for (const t of tickets) {
    if (!t.analyst || !isOpen(t) || !statuses.includes(currentStatus(t))) continue;
    loads[t.analyst] = (loads[t.analyst] ?? 0) + 1;
  }
  return loads;
}

export interface Little {
  /** Dönemde tamamlanan (Done) talep sayısı; iptaller sayılmaz */
  doneCount: number;
  /** İlk talebin açılışından "şimdi"ye gün */
  windowDays: number;
  /** λ: günde analist başına kapanan iş */
  lambdaPerAnalyst: number;
  /** W: tamamlanan işlerin analist durumlarında geçirdiği medyan takvim günü */
  medianDays: number;
  /** λ × W: analist başına ortalama eş zamanlı açık iş (Little Yasası) */
  capacity: number;
}

/**
 * Little Yasası: L = λ × W. Varsayılan analist kapasitesi, sahte verideki gerçek hızdan hesaplanır.
 * L ortalama eş zamanlı iştir; kapasiteyi ortalamaya eşitlemek, zamanın bir kısmında aşılmış demektir.
 */
export function littleCapacity(
  tickets: Ticket[], nowMs: number, analystCount: number, statuses: StatusName[] = ANALYST_STATUSES,
): Little {
  const done = tickets.filter((t) => currentStatus(t) === "Done");
  const start = Math.min(...tickets.map((t) => t.created));
  const windowDays = Math.max(1, (nowMs - start) / DAY);
  const daysInSet = (t: Ticket) =>
    segments(t, nowMs).filter((s) => statuses.includes(s.status)).reduce((a, s) => a + s.hours, 0) / 24;
  const medianDays = median(done.map(daysInSet)) ?? 0;
  const lambdaPerAnalyst = analystCount > 0 ? done.length / windowDays / analystCount : 0;
  return { doneCount: done.length, windowDays, lambdaPerAnalyst, medianDays, capacity: lambdaPerAnalyst * medianDays };
}
