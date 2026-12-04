import { currentStatus, isOpen } from "./analytics";
import { adjustCapacity, capacityFactor } from "./calendar";
import type { HistoryItem } from "./assign";
import { analystLoads as countAnalystLoads, littleCapacity } from "./capacity";
import { durationsByKey } from "./durations";
import { scoreTickets } from "./jobScore";
import { ANALYSTS, DEVELOPERS, generateDataset } from "./generate";
import { DEVELOPER_REMAINING } from "./statuses";
import { NOW_MS } from "./generate";
import type { Ticket } from "./types";

export const dataset = generateDataset();

/** BR-01: roller. Atama Önerisi yalnızca analistlere, Sprint Planı yalnızca geliştiricilere öneri yapar (BR-07). */
export const analysts = ANALYSTS;
/**
 * Geliştirici sprint kapasitesi takvime göre düşürülür (izin, eğitim, toplantı günleri); ilk hali `baseCapacityDays`te kalır.
 * Sprint planı, atama puanı ve ekran bu düşürülmüş kapasiteyi kullanır.
 */
/** Analistlerin takvim çarpanı (kişi adı -> 0–1): izinli günler yeni iş alma kapasitesini azaltır. */
export const analystFactors: Record<string, number> = Object.fromEntries(ANALYSTS.map((a) => [a.name, capacityFactor(a, NOW_MS)]));
export const developers = DEVELOPERS.map((d) => ({
  ...d,
  baseCapacityDays: d.capacityDays,
  capacityDays: adjustCapacity(d.capacityDays, d, NOW_MS),
}));

/** Tamamlanmış işler: kimin yaptığına göre iki ayrı geçmiş (analist / geliştirici). */
function doneHistory(who: (t: Ticket) => string | null): HistoryItem[] {
  return dataset.tickets
    .filter((t) => currentStatus(t) === "Done" && who(t))
    .map((t) => ({
      key: t.key, summary: t.summary, module: t.module, priority: t.priority, customer: t.customer,
      effortDays: t.effortDays, tags: t.tags, assignee: who(t)!,
    }));
}
export const analystHistory: HistoryItem[] = doneHistory((t) => t.analyst);
export const developerHistory: HistoryItem[] = doneHistory((t) => t.developer);

/**
 * Geliştiricinin açık iş yükü (adam/gün, BR-03): efor × kalan oran. Yalnızca In Development ve Ready For Test.
 * Geliştirmeye hazır işler (Sprint Planı'nın aday havuzu) yüke sayılmaz.
 */
export function developerLoads(tickets: Ticket[] = dataset.tickets): Record<string, number> {
  const loads: Record<string, number> = {};
  for (const t of tickets) {
    if (!t.developer || !isOpen(t)) continue;
    const rem = DEVELOPER_REMAINING[currentStatus(t)];
    if (rem !== undefined) loads[t.developer] = (loads[t.developer] ?? 0) + t.effortDays * rem;
  }
  return loads;
}

/** Analistin açık iş sayısı (BR-02). */
export const analystLoads = (tickets: Ticket[] = dataset.tickets) => countAnalystLoads(tickets);

/** Tamamlanan işlerin aşama süreleri (saat): ilk dönüş, analiz, geliştirme, test, toplam. */
export const durations = durationsByKey(dataset.tickets, dataset.nowMs);

/** Analist havuzu: henüz kimsenin üstlenmediği açık talepler (otomatik atama bunları dağıtır). */
export const analystPool: Ticket[] = dataset.tickets.filter((t) => !t.analyst && isOpen(t));

/** Little Yasası ile sahte veriden hesaplanan analist hızı ve kapasitesi. */
export const little = littleCapacity(dataset.tickets, dataset.nowMs, ANALYSTS.length);
/** Atama sayfasındaki kaydırma çubuğunun varsayılanı: analist başına açık iş, 0,1 hassasiyetle. */
export const ANALYST_DEFAULT_CAPACITY = Math.round(little.capacity * 10) / 10;

/** BR-13: her talebin iş skoru (zorluk / büyüklük). Boş kapasite = geliştiricinin kapasitesi − devam eden işlerin kalanı. */
export const jobScores = scoreTickets(
  dataset.tickets,
  durations,
  developers.map((d) => Math.max(0, d.capacityDays - (developerLoads()[d.name] ?? 0))),
);
