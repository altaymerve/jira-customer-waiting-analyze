import { describe, expect, it } from "vitest";
import { SKILL_WEIGHT, rankAssignees, skillFit, toQuery, type HistoryItem, type Query } from "./assign";
import { SKILL_SHARE_PCT, whyPerson } from "./explain";
import type { Person } from "./types";

const NOW = Date.parse("2026-11-17T06:00:00Z");
const person = (name: string, extra: Partial<Person> = {}): Person => ({
  id: name, name, fullName: `${name} Soyad`, role: "Analist", title: "İş Analisti", duty: "", modules: ["Dashboard"], capacityDays: 0, ...extra,
});
const q: Query = { summary: "Dashboard raporu eksik", module: "Dashboard", priority: "High", customer: "EDAŞ-A", effortDays: 3, tags: ["rapor", "grafik"] };
const hist = (key: string, assignee: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
  key, summary: "Dashboard raporu eksik", module: "Dashboard", priority: "High", customer: "EDAŞ-A", effortDays: 3, tags: ["rapor", "grafik"], assignee, ...over,
});

describe("beceri uyumu", () => {
  it("etiket ya da beceri yoksa null (uyum yalnızca geçmişten)", () => {
    expect(skillFit([], [{ tag: "rapor", level: 3 }])).toBeNull();
    expect(skillFit(["rapor"], undefined)).toBeNull();
    expect(skillFit(["rapor"], [])).toBeNull();
  });

  it("seviye/3 puan getirir, eşleşmeyen konu 0'dır, ortalaması alınır", () => {
    const f = skillFit(["rapor", "grafik", "API"], [{ tag: "rapor", level: 3 }, { tag: "grafik", level: 1 }])!;
    expect(f.matched).toEqual([{ tag: "rapor", level: 3 }, { tag: "grafik", level: 1 }]);
    expect(f.missing).toEqual(["API"]);
    expect(f.score).toBeCloseTo((1 + 1 / 3 + 0) / 3, 10);
  });

  it("becerisi güçlü kişi, geçmişi aynı olan becerisiz kişiyi geçer", () => {
    const hs = [hist("A1", "uzman"), hist("A2", "uzman"), hist("B1", "yeni"), hist("B2", "yeni")];
    const people = [
      person("yeni", { skills: [{ tag: "API", level: 3 }] }),
      person("uzman", { skills: [{ tag: "rapor", level: 3 }, { tag: "grafik", level: 3 }] }),
    ];
    const r = rankAssignees(q, hs, people, {}, 1, 2);
    expect(r[0].person.name).toBe("uzman");
    expect(r[0].skill!.score).toBe(1);
    expect(r[1].skill!.score).toBe(0);
    expect(r[0].fit).toBeGreaterThan(r[1].fit);
    expect(r[0].fit).toBeCloseTo((1 - SKILL_WEIGHT) * r[0].historyFit + SKILL_WEIGHT * 1, 10);
  });

  it("becerisi tanımsız kişide uyum eskisi gibi yalnızca geçmişten gelir", () => {
    const [r] = rankAssignees(q, [hist("A1", "x")], [person("x")], {}, 1, 2);
    expect(r.skill).toBeNull();
    expect(r.fit).toBe(r.historyFit);
  });

  it("takvim çarpanı kapasiteyi düşürür, müsaitliği azaltır", () => {
    const [a] = rankAssignees(q, [], [person("x")], { x: 1 }, 0, 2);
    const [b] = rankAssignees(q, [], [person("x")], { x: 1 }, 0, 2, { factors: { x: 0.5 } });
    expect(a.availability).toBeCloseTo(0.5, 10);
    expect(b.capacity).toBe(1);
    expect(b.availability).toBe(0);
    expect(b.factor).toBe(0.5);
  });
});

describe("neden bu kişi", () => {
  const p = person("x", { fullName: "Ayşe Kaya", skills: [{ tag: "rapor", level: 3 }], calendar: [{ from: "2026-11-25", to: "2026-11-27", kind: "izin", label: "Yıllık izin" }] });
  const hs = [hist("MDM-1", "x"), hist("MDM-2", "x", { module: "Entegrasyonlar", customer: "EDAŞ-B", tags: ["rapor"], summary: "Başka bir konu", effortDays: 9 })];
  const [r] = rankAssignees(q, hs, [p], { x: 1 }, 0.4, 1.8, { factors: { x: 0.7 } });
  const w = whyPerson(r, q, { nowMs: NOW });

  it("hangi işlere benzediğini ve nedenini söyler", () => {
    expect(w.jobs.map((j) => j.key)).toEqual(["MDM-1", "MDM-2"]);
    expect(w.jobs[0].pct).toBeGreaterThan(w.jobs[1].pct);
    expect(w.jobs[0].reasons).toEqual(expect.arrayContaining(["aynı modül (Dashboard)", "ortak konu: rapor, grafik", "aynı müşteri (EDAŞ-A)", "benzer büyüklük (3 adam/gün)"]));
    expect(w.jobs[1].reasons).toContain("ortak konu: rapor");
    expect(w.jobs[1].reasons).not.toContain("aynı modül (Dashboard)");
    expect(w.jobsNote).toContain("2 işten");
  });

  it("becerileri etiket etiket gösterir: eşleşen seviyesiyle, eşleşmeyen 'Yok'", () => {
    expect(w.skills).toEqual([
      { tag: "rapor", level: 3, levelLabel: "Uzman", matched: true },
      { tag: "grafik", level: 0, levelLabel: "Yok", matched: false },
    ]);
    expect(w.skillNote).toBe("2 konunun 1 tanesinde becerisi var.");
  });

  it("takvimi ve yükü söyler", () => {
    expect(w.calendar.offDays).toBe(3);
    expect(w.calendar.sentence).toContain("25–27 Kas Yıllık izin");
    expect(w.calendar.days).toHaveLength(10);
    expect(w.loadText).toContain("takvime göre azaltıldı");
    expect(w.headline).toContain("Ayşe Kaya:");
    expect(w.headline).toContain("MDM-1");
    expect(w.headline).toContain("1/2 teknik konuda becerisi var");
    expect(w.headline).toContain("3 gün takvimde müsait değil");
  });

  it("paylar yüzde olarak gelir", () => {
    expect(w.shares.skill).toBe(Math.round(100 * r.skill!.score));
    expect(w.shares.history).toBe(Math.round(100 * r.historyFit));
    expect(SKILL_SHARE_PCT).toBe(30);
  });

  it("geçmişi ve becerisi olmayan kişide açıkça söyler", () => {
    const [n] = rankAssignees(q, [], [person("yeni")], {}, 0.4, 1.8);
    const wn = whyPerson(n, q, { nowMs: NOW });
    expect(wn.jobs).toEqual([]);
    expect(wn.jobsNote).toContain("Henüz tamamlanmış işi yok");
    expect(wn.skillNote).toContain("beceri tanımlı değil");
    expect(wn.headline).toContain("benzer geçmiş işi yok");
    expect(wn.calendar.sentence).toBe("10 iş gününün hepsi müsait.");
  });

  it("talepten konu çıkmadıysa bunu söyler", () => {
    const [n] = rankAssignees({ ...q, tags: [] }, hs, [p], {}, 0.4, 1.8);
    expect(whyPerson(n, { ...q, tags: [] }, { nowMs: NOW }).skillNote).toContain("teknik bir konu çıkarılamadı");
  });

  it("toQuery ile gerçek etiketlerden çalışır", () => {
    const query = toQuery({ summary: "x", module: "Dashboard", priority: "Low", customer: "EDAŞ-A", effortDays: 1, tags: ["rapor"] });
    expect(query.tags).toEqual(["rapor"]);
  });
});
