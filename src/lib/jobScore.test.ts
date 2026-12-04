import { describe, expect, it } from "vitest";
import { dataset, jobScores } from "./data";
import { hasTestReturn, isSplitCandidate, jobScore, levelOf, normalize, type ScoreDistribution } from "./jobScore";
import type { Ticket } from "./types";

const dist: ScoreDistribution = {
  effort: [1, 2, 3, 4, 5],
  similarTotalH: [100, 200, 300, 400, 500],
  topics: [1, 2, 2, 3, 3],
  returnRate: [0, 0, 0.2, 0.4, 0.6],
};
const hardest = { effortDays: 5, similarTotalH: 500, topics: 3, returnRate: 0.6 };
const easiest = { effortDays: 1, similarTotalH: 100, topics: 1, returnRate: 0 };

describe("normalize: veri setindeki dağılıma göre 0–1", () => {
  it("en küçük 0, en büyük 1; eşit değerler aynı sonucu alır", () => {
    expect(normalize(1, [1, 2, 2, 3])).toBe(0);
    expect(normalize(3, [1, 2, 2, 3])).toBe(1);
    expect(normalize(2, [1, 2, 2, 3])).toBeCloseTo(1 / 3, 10);
  });
  it("dağılımın dışı sınırlanır, tek değerli ya da boş dağılım 0", () => {
    expect(normalize(99, [1, 2])).toBe(1);
    expect(normalize(0, [1, 2])).toBe(0);
    expect(normalize(5, [5, 5])).toBe(0);
    expect(normalize(5, [])).toBe(0);
  });
});

describe("iş skoru (BR-13)", () => {
  it("en zor iş 100, en kolay iş 0; ağırlıklar 40 / 25 / 20 / 15", () => {
    const h = jobScore(hardest, dist);
    expect(h.total).toBe(100);
    expect(h.level).toBe("Zor");
    expect(h.parts.map((p) => [p.id, p.max, p.points])).toEqual([["effort", 40, 40], ["similar", 25, 25], ["topics", 20, 20], ["returns", 15, 15]]);
    const e = jobScore(easiest, dist);
    expect(e.total).toBe(0);
    expect(e.level).toBe("Kolay");
  });
  it("bileşen puanlarının toplamı skora eşit", () => {
    const s = jobScore({ effortDays: 2, similarTotalH: 300, topics: 2, returnRate: 0.2 }, dist);
    expect(s.parts.reduce((a, p) => a + p.points, 0)).toBe(s.total);
    expect(s.total).toBe(Math.round(40 * (1 / 4) + 25 * (2 / 4) + 20 * (1 / 3) + 15 * (2 / 4)));
  });
  it("seviye sınırları: 39 Kolay, 40 Orta, 69 Orta, 70 Zor", () => {
    expect([0, 39, 40, 69, 70, 100].map(levelOf)).toEqual(["Kolay", "Kolay", "Orta", "Orta", "Zor", "Zor"]);
  });
  it("veride geri dönüş yoksa bileşen çıkar, ağırlığı orantılı dağıtılır", () => {
    const s = jobScore({ ...hardest, returnRate: 0 }, { ...dist, returnRate: [0, 0, 0] });
    expect(s.parts.map((p) => p.id)).toEqual(["effort", "similar", "topics"]);
    expect(s.total).toBe(100);
    expect(s.parts.reduce((a, p) => a + p.max, 0)).toBeCloseTo(100, 10);
    expect(s.parts[0].max).toBeCloseTo((40 / 85) * 100, 10);
  });
  it("benzer iş yoksa süre ve geri dönüş bileşenleri çıkar", () => {
    const s = jobScore({ ...hardest, similarTotalH: null, returnRate: null }, dist);
    expect(s.parts.map((p) => p.id)).toEqual(["effort", "topics"]);
    expect(s.total).toBe(100);
  });
});

describe("bölünmeye aday", () => {
  it("yalnızca Zor ve hiç kimsenin boş kapasitesine sığmayan iş", () => {
    expect(isSplitCandidate("Zor", 5, [4, 0])).toBe(true);
    expect(isSplitCandidate("Zor", 4, [4, 0])).toBe(false);
    expect(isSplitCandidate("Orta", 50, [4, 0])).toBe(false);
    expect(isSplitCandidate("Zor", 5, [])).toBe(false);
  });
});

describe("veri üzerinde", () => {
  const t = (...path: string[]) => ({ transitions: path.map((to, i) => ({ from: i ? path[i - 1] : null, to, at: i })) }) as unknown as Ticket;
  it("testten geliştirmeye dönüşü tanır", () => {
    expect(hasTestReturn(t("In Development", "Ready For Test", "In Test", "In Development"))).toBe(true);
    expect(hasTestReturn(t("In Development", "Ready For Test", "In Test", "Customer Test"))).toBe(false);
  });
  it("her talebin 0–100 arası skoru var, üç seviye de görülüyor, sahte veride geri dönüş bileşeni kullanılıyor", () => {
    const all = dataset.tickets.map((x) => jobScores[x.key]);
    expect(all.every((s) => s.total >= 0 && s.total <= 100)).toBe(true);
    expect(new Set(all.map((s) => s.level))).toEqual(new Set(["Kolay", "Orta", "Zor"]));
    expect(all.every((s) => s.parts.length === 4)).toBe(true);
    expect(dataset.tickets.filter(hasTestReturn).length).toBeGreaterThan(0);
  });
  it("tamamlanmış ya da geliştirmesi başlamış iş bölünmeye aday olmaz; adaylar Zor", () => {
    for (const x of dataset.tickets) {
      const s = jobScores[x.key];
      if (s.splitCandidate) {
        expect(s.level).toBe("Zor");
        expect(x.developer).toBeNull();
      }
    }
  });
});
