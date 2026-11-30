import {
  SCORE_FORMULA, daysUntilAvailable, rankAssignees, toQuery, type HistoryItem, type Match, type Ranked,
} from "./assign";
import { whyPerson, type WhyPerson } from "./explain";
import { PRIORITIES, type Person, type Ticket } from "./types";

/** Otomatik atamanın bir talep için kararı ve gerekçesi. */
export interface PoolAssignment {
  ticket: Ticket;
  person: Person;
  /** Seçilen kişinin 0–100 puanı (atama anındaki yüküyle) */
  score: number;
  /** Benzer işlerle uyum, 0–1 */
  fit: number;
  /** Atamadan önce kişinin açık iş sayısı */
  loadBefore: number;
  /** Atamadan önce yeni iş alabilene kadar gün (0 = alabiliyordu) */
  waitDays: number;
  /** Herkes dolu muydu? Doluysa en erken boşalan seçilir. */
  allFull: boolean;
  /** Seçilen kişinin en benzer geçmiş işleri */
  matches: Match[];
  /** Diğer adaylar (puan sırasıyla) */
  alternatives: { person: Person; score: number; waitDays: number }[];
  reason: string;
  /** Neden bu kişi: hangi işlere benzediği, becerisi, takvimi (`nowMs` verildiyse) */
  why?: WhyPerson;
}

export interface AutoAssignOptions {
  fitWeight?: number;
  /** Analist başına açık iş kapasitesi */
  capacity: number;
  /** Analist başına günde kapanan iş (λ) */
  lambdaPerDay: number;
  /** Kişi adına takvim çarpanı (izinli günler kapasiteyi düşürür); verilmezse herkes tam müsait */
  factors?: Record<string, number>;
  /** "Şimdi": verilirse her atamaya `why` (neden bu kişi) eklenir */
  nowMs?: number;
}

/**
 * Analist havuzundaki talepleri sırayla (önce öncelik, sonra eski olan) otomatik atar.
 * Kural:
 *  1. Şimdi yeni iş alabilenler (yük + 1 ≤ kapasite) arasından en yüksek puanlı seçilir.
 *  2. Kimse alamıyorsa en erken boşalan seçilir (eşitlikte yüksek puan): en uyumlu kişiye yığılmaz, yük dağılır.
 * Her atamadan sonra kişinin yükü 1 artar; sonraki talep bunu görür.
 */
export function autoAssignAnalysts(
  pool: Ticket[], people: Person[], history: HistoryItem[], loads: Record<string, number>, o: AutoAssignOptions,
): { assignments: PoolAssignment[]; loadsAfter: Record<string, number> } {
  const sorted = [...pool].sort(
    (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.created - b.created || a.key.localeCompare(b.key),
  );
  const after: Record<string, number> = { ...loads };
  const assignments: PoolAssignment[] = [];

  for (const t of sorted) {
    const ranked = rankAssignees(toQuery(t), history, people, after, o.fitWeight ?? SCORE_FORMULA.fit, o.capacity, { factors: o.factors });
    // r.capacity takvime göre azaltılmıştır (izinli kişi daha geç boşalır)
    const wait = (r: Ranked) => daysUntilAvailable(r.load, r.capacity, o.lambdaPerDay);
    const free = ranked.filter((r) => wait(r) === 0);
    const allFull = free.length === 0;
    const chosen = allFull
      ? [...ranked].sort((a, b) => wait(a) - wait(b) || b.score - a.score)[0]
      : free[0]; // ranked zaten puana göre sıralı
    const top = chosen.matches.slice(0, 2).map((m) => `${m.item.key} %${Math.round(m.total * 100)}`).join(", ");
    const reason =
      `Uyum %${Math.round(chosen.fit * 100)}` + (top ? ` (en benzer: ${top})` : " (geçmiş işi yok)") + ". " +
      (allFull
        ? `Herkes doluydu; en erken boşalan seçildi (${chosen.load} açık iş, ${wait(chosen)} gün sonra uygun olacaktı).`
        : `Şimdi yeni iş alabiliyor (${chosen.load} açık iş, kapasite ${Math.round(o.capacity * 10) / 10}).`);

    assignments.push({
      ticket: t, person: chosen.person, score: chosen.score, fit: chosen.fit, loadBefore: chosen.load, waitDays: wait(chosen),
      allFull, matches: chosen.matches,
      alternatives: ranked.filter((r) => r !== chosen).map((r) => ({ person: r.person, score: r.score, waitDays: wait(r) })),
      reason,
      why: o.nowMs !== undefined ? whyPerson(chosen, toQuery(t), { nowMs: o.nowMs, unit: "iş" }) : undefined,
    });
    after[chosen.person.name] = (after[chosen.person.name] ?? 0) + 1;
  }
  return { assignments, loadsAfter: after };
}
