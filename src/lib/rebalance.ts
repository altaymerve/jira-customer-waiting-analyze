import { rankAssignees, toQuery, type HistoryItem } from "./assign";
import type { Person, Ticket } from "./types";

export interface Move {
  ticket: Ticket;
  from: string;
  to: string;
  /** Mevcut sahibinin bu işle uyumu (0–1) */
  fitFrom: number;
  /** Yeni sahibinin bu işle uyumu (0–1) */
  fitTo: number;
}

export interface Rebalance {
  moves: Move[];
  before: Record<string, number>;
  after: Record<string, number>;
  /** En yüklü ile en az yüklü arasındaki fark (iş sayısı) */
  spreadBefore: number;
  spreadAfter: number;
}

export interface RebalanceOptions {
  /** En fazla bu kadar iş taşınır */
  maxMoves?: number;
  /** En yüklü ile en az yüklü arasındaki fark bundan küçükse durur (1 fark zaten dengelidir) */
  minGap?: number;
}

/**
 * Analist yükünü dağıtır: en yüklüden en az yüklüye, yeni sahibiyle en uyumlu işi taşır; fark `minGap`'in altına inene
 * ya da `maxMoves`'a varana kadar sürer. Bir iş en çok bir kez taşınır. Girdileri değiştirmez, yalnızca öneri üretir.
 *
 * @param byOwner kişinin üzerindeki açık işler (ör. openAnalystTickets çıktısı)
 */
export function rebalanceAnalysts(
  byOwner: Record<string, Ticket[]>, people: Person[], history: HistoryItem[], o: RebalanceOptions = {},
): Rebalance {
  const { maxMoves = 10, minGap = 2 } = o;
  const names = people.map((p) => p.name);
  const owned: Record<string, Ticket[]> = Object.fromEntries(names.map((n) => [n, [...(byOwner[n] ?? [])]]));
  const count = () => Object.fromEntries(names.map((n) => [n, owned[n].length])) as Record<string, number>;
  const before = count();
  const moved = new Set<string>();
  const moves: Move[] = [];
  const fitOf = (t: Ticket, p: Person) => rankAssignees(toQuery(t), history, [p], {}, 1)[0].fit;

  while (moves.length < maxMoves) {
    const c = count();
    const order = [...names].sort((a, b) => c[b] - c[a] || a.localeCompare(b, "tr"));
    const hi = order[0];
    const lo = order[order.length - 1];
    if (c[hi] - c[lo] < minGap) break;
    const movable = owned[hi].filter((t) => !moved.has(t.key));
    if (!movable.length) break;
    const to = people.find((p) => p.name === lo)!;
    const from = people.find((p) => p.name === hi)!;
    const best = movable
      .map((t) => ({ t, fitTo: fitOf(t, to), fitFrom: fitOf(t, from) }))
      .sort((a, b) => b.fitTo - a.fitTo || a.fitFrom - b.fitFrom || a.t.key.localeCompare(b.t.key))[0];
    owned[hi] = owned[hi].filter((t) => t.key !== best.t.key);
    owned[lo].push(best.t);
    moved.add(best.t.key);
    moves.push({ ticket: best.t, from: hi, to: lo, fitFrom: best.fitFrom, fitTo: best.fitTo });
  }

  const after = count();
  const spread = (c: Record<string, number>) => Math.max(...Object.values(c)) - Math.min(...Object.values(c));
  return { moves, before, after, spreadBefore: spread(before), spreadAfter: spread(after) };
}
