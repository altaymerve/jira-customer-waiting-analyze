import { currentStatus } from "./analytics";
import { rankAssignees, type HistoryItem, type Ranked } from "./assign";
import { PRIORITIES, type Person, type Ticket } from "./types";

export interface Placed { ticket: Ticket; pick: Ranked }
/** Hiç kimsenin kapasitesine sığmayan iş: kimseye atanmaz, yalnızca en yüksek puanlı kişi önerilir. */
export interface Unplaced { ticket: Ticket; suggestion: Ranked }

export interface SprintPlan {
  placed: Placed[];
  unplaced: Unplaced[];
  /** Kişinin plan öncesi açık iş yükü (adam/gün) */
  loads: Record<string, number>;
  /** Kişinin plan sonrası toplam yükü: mevcut yük + yerleşen işler. Sığmayan iş yük eklemez. */
  used: Record<string, number>;
  /** Tüm adayların toplam eforu (sığmayanlar dahil) */
  plannedEffort: number;
  placedEffort: number;
  unplacedEffort: number;
  /** Σ max(0, kapasite − mevcut yük) */
  freeCapacity: number;
  /** plannedEffort − freeCapacity; pozitifse iş kapasiteden fazladır */
  diff: number;
  /** Yerleştirmeden sonra kalan toplam boş kapasite: Σ max(0, kapasite − plan sonrası yük) */
  remainingFree: number;
  /** Yerleştirmeden sonra tek bir kişide kalan en büyük boşluk */
  largestGap: number;
  largestGapPerson: string | null;
}

/** Sprint adayları: analizi bitmiş, geliştirmeye başlamamış işler. */
export const sprintCandidates = (tickets: Ticket[]) =>
  tickets.filter((t) => ["Ready For Development", "Backlog"].includes(currentStatus(t)));

/**
 * Açgözlü yerleştirme (BR-04): işler önce önceliğe, sonra açılış tarihine (eski önce) göre sıralanır.
 * Her iş için en yüksek puanlı, kapasitesi yeten kişi seçilir. Kimse sığmıyorsa iş KİMSEYE atanmaz;
 * yük eklenmez, "sığmayan" listesine düşer ve en yüksek puanlı kişi öneri olarak yazılır.
 */
export function planSprint(
  candidates: Ticket[],
  people: Person[],
  history: HistoryItem[],
  loads: Record<string, number>,
): SprintPlan {
  const sorted = [...candidates].sort(
    (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.created - b.created,
  );

  const used: Record<string, number> = { ...loads };
  const placed: Placed[] = [];
  const unplaced: Unplaced[] = [];
  for (const t of sorted) {
    const ranked = rankAssignees(
      { summary: t.summary, module: t.module, priority: t.priority, customer: t.customer, effortDays: t.effortDays, tags: t.tags },
      history, people, used,
    );
    const fits = ranked.find((r) => (used[r.person.name] ?? 0) + t.effortDays <= r.person.capacityDays);
    if (fits) {
      used[fits.person.name] = (used[fits.person.name] ?? 0) + t.effortDays;
      placed.push({ ticket: t, pick: fits });
    } else {
      unplaced.push({ ticket: t, suggestion: ranked[0] });
    }
  }

  const sum = (ts: Ticket[]) => ts.reduce((s, t) => s + t.effortDays, 0);
  const plannedEffort = sum(sorted);
  const placedEffort = sum(placed.map((p) => p.ticket));
  const unplacedEffort = sum(unplaced.map((u) => u.ticket));
  const freeCapacity = people.reduce((s, p) => s + Math.max(0, p.capacityDays - (loads[p.name] ?? 0)), 0);
  const gaps = people.map((p) => ({ name: p.name, gap: Math.max(0, p.capacityDays - (used[p.name] ?? 0)) }));
  const remainingFree = gaps.reduce((s, g) => s + g.gap, 0);
  const biggest = gaps.reduce<{ name: string; gap: number } | null>((m, g) => (!m || g.gap > m.gap ? g : m), null);

  return {
    placed, unplaced, loads, used,
    plannedEffort, placedEffort, unplacedEffort,
    freeCapacity, diff: plannedEffort - freeCapacity,
    remainingFree, largestGap: biggest?.gap ?? 0, largestGapPerson: biggest?.name ?? null,
  };
}
