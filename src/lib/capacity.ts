import { currentStatus, isOpen, median, segments } from "./analytics";
import { daysUntilAvailable } from "./assign";
import { DAY } from "./generate";
import { ANALYST_STATUSES } from "./statuses";
import type { StatusName, Ticket } from "./types";

/** Analistlerin üzerindeki açık işler (BR-02): analist durumlarındakiler; müşteri yanıtı bekleyenler dahil. */
export function openAnalystTickets(tickets: Ticket[], statuses: StatusName[] = ANALYST_STATUSES): Record<string, Ticket[]> {
  const by: Record<string, Ticket[]> = {};
  for (const t of tickets) {
    if (!t.analyst || !isOpen(t) || !statuses.includes(currentStatus(t))) continue;
    (by[t.analyst] ??= []).push(t);
  }
  return by;
}

/** Analistin yükü = üzerindeki açık iş SAYISI (BR-02). Müşteri yanıtı bekleyen iş de dahildir. */
export function analystLoads(tickets: Ticket[], statuses: StatusName[] = ANALYST_STATUSES): Record<string, number> {
  const loads: Record<string, number> = {};
  for (const [name, list] of Object.entries(openAnalystTickets(tickets, statuses))) loads[name] = list.length;
  return loads;
}

export interface AnalystRow {
  name: string;
  /** Açık iş sayısı */
  load: number;
  /** Açık işler: şu anki durumda en uzun bekleyen önce */
  tickets: { ticket: Ticket; status: StatusName; hoursInStatus: number }[];
  /** Yeni iş alabilene kadar tahmini gün (0 = şimdi uygun; Infinity = hiç) */
  waitDays: number;
}

/**
 * Ekip Yükü sayfası için analist özeti. Sıralama: en erken boşalan önce; eşitlikte az yüklü önce.
 * Yeni iş için yer: yük + 1 ≤ kapasite (bkz. daysUntilAvailable).
 */
export function analystOverview(
  tickets: Ticket[], names: string[], capacity: number, lambdaPerDay: number, nowMs: number,
  /** Kişi adına takvim çarpanı (0–1): izin, toplantı, eğitim günleri kapasiteyi düşürür. Verilmezse herkes tam müsait. */
  factors: Record<string, number> = {},
): AnalystRow[] {
  const by = openAnalystTickets(tickets);
  return names
    .map((name) => {
      const list = (by[name] ?? [])
        .map((ticket) => {
          const last = segments(ticket, nowMs).at(-1)!;
          return { ticket, status: currentStatus(ticket), hoursInStatus: last.hours };
        })
        .sort((a, b) => b.hoursInStatus - a.hoursInStatus);
      return { name, load: list.length, tickets: list, waitDays: daysUntilAvailable(list.length, capacity * (factors[name] ?? 1), lambdaPerDay) };
    })
    .sort((a, b) => a.waitDays - b.waitDays || a.load - b.load || a.name.localeCompare(b.name, "tr"));
}

export interface Little {
  /** Dönemde tamamlanan (Done) talep sayısı; iptaller sayılmaz */
  doneCount: number;
  /** İlk talebin açılışından "şimdi"ye gün */
  windowDays: number;
  /** λ: günde analist başına kapanan iş */
  lambdaPerAnalyst: number;
  /** W: tamamlanan işlerin analist durumlarında geçirdiği tipik takvim günü */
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
