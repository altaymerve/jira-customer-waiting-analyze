import { currentStatus, isOpen } from "./analytics";
import type { HistoryItem } from "./assign";
import { generateDataset } from "./generate";
import type { Ticket } from "./types";

export const dataset = generateDataset();

/** Tamamlanmış ve bir kişiye atanmış işler: atama önerisinin "geçmişi". */
export const history: HistoryItem[] = dataset.tickets
  .filter((t) => currentStatus(t) === "Done" && t.assignee)
  .map((t) => ({
    key: t.key, summary: t.summary, module: t.module, priority: t.priority, customer: t.customer,
    effortDays: t.effortDays, tags: t.tags, assignee: t.assignee!,
  }));

/** Kalan iş oranı: geliştirme ortalama yarı yolda, testtekilerin neredeyse tamamı bitmiş sayılır. */
const REMAINING: Partial<Record<string, number>> = { "In Development": 0.3, "Ready For Test": 0.1, "In Test": 0.1 };

/** Kişinin üzerindeki açık iş yükü (adam/gün): efor × kalan oran. */
export function currentLoads(tickets: Ticket[] = dataset.tickets): Record<string, number> {
  const loads: Record<string, number> = {};
  for (const t of tickets) {
    if (!t.assignee || !isOpen(t)) continue;
    const s = currentStatus(t);
    const rem = REMAINING[s];
    if (rem !== undefined) loads[t.assignee] = (loads[t.assignee] ?? 0) + t.effortDays * rem;
  }
  return loads;
}
