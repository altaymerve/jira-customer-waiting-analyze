import { describe, expect, it } from "vitest";
import {
  firstResponseHours, median, resolutionDays, segments, waitPareto,
} from "./analytics";
import { SCORE_FORMULA, detectTags, rankAssignees, scoreBreakdown, similarity, type HistoryItem, type Query } from "./assign";
import { DAY, HOUR, NOW_MS, PEOPLE, generateDataset } from "./generate";
import { currentLoads, dataset, history } from "./data";
import { mailDraft, reminderFor } from "./reminders";
import { planSprint, sprintCandidates } from "./sprint";
import type { StatusName, Ticket } from "./types";

/** Elle kurulan ticket: adımlar [durum, saat]. Hesabı kağıtta yapabilmek için. */
function make(key: string, created: number, steps: [StatusName, number][], over: Partial<Ticket> = {}): Ticket {
  let t = created;
  let prev: StatusName | null = null;
  const transitions = steps.map(([to, h]) => {
    const x = { from: prev, to, at: t };
    prev = to;
    t += h * HOUR;
    return x;
  });
  return {
    key, summary: "Test talebi", module: "Dashboard", customer: "EDAŞ-A", priority: "Medium",
    effortDays: 2, scoped: false, tags: [], created, assignee: null, transitions, ...over,
  };
}

const T0 = NOW_MS - 30 * DAY;

describe("süre hesabı (elle hesaplanan 3 ticket)", () => {
  // A: destek 10 sa, analiz 6 sa, müşteri 50 sa, analiz 4 sa, Done → toplam 70 sa
  const a = make("A", T0, [["Waiting for Support", 10], ["In Analyze", 6], ["Waiting for Customer", 50], ["In Analyze", 4], ["Done", 0]]);
  // B: destek 120 sa (Highest), analiz 8 sa, hâlâ analizde
  const b = make("B", T0, [["Waiting for Support", 120], ["In Analyze", 8]], { priority: "Highest" });
  // C: destek 2 sa, müşteri 337 sa (14 gün + 1 sa), iptal
  const c = make("C", T0, [["Waiting for Support", 2], ["Waiting for Customer", 337], ["Cancelled", 0]]);

  it("A: ilk dönüş 10 sa, çözüm 70 sa", () => {
    expect(firstResponseHours(a, NOW_MS)).toBe(10);
    expect(resolutionDays(a)).toBeCloseTo(70 / 24, 6);
  });
  it("A: durum başına süreler doğru", () => {
    const hrs = Object.fromEntries(segments(a, NOW_MS).map((s) => [s.status + s.start, s.hours]));
    expect(Object.values(hrs).slice(0, 4)).toEqual([10, 6, 50, 4]);
  });
  it("B: açık talepte süre 'şimdi'ye kadar sayılır", () => {
    const segs = segments(b, NOW_MS);
    expect(segs[1].open).toBe(true);
    expect(segs[1].hours).toBeCloseTo((NOW_MS - (T0 + 120 * HOUR)) / HOUR, 6);
    expect(firstResponseHours(b, NOW_MS)).toBe(120);
  });
  it("C: iptal kaydı 14 günü aşan beklemenin sonunda", () => {
    expect(resolutionDays(c)).toBeNull();
    expect(segments(c, NOW_MS)[1].hours).toBe(337);
  });
  it("Pareto: kümülatif oran 1'e ulaşır ve azalan sıralıdır", () => {
    const p = waitPareto([a, b, c], NOW_MS);
    expect(p[p.length - 1].cumulative).toBeCloseTo(1, 9);
    for (let i = 1; i < p.length; i++) expect(p[i - 1].totalHours).toBeGreaterThanOrEqual(p[i].totalHours);
    expect(p[0].status).toBe("Waiting for Customer"); // 50 + 337
  });
  it("medyan: çift ve tek sayıda", () => {
    expect(median([1, 3, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("hatırlatma sınırları (7., 10., 14. gün)", () => {
  const waiting = (hours: number) =>
    make("R", NOW_MS - hours * HOUR, [["Waiting for Customer", 99999]]);
  const stageAt = (hours: number) => reminderFor(waiting(hours), NOW_MS)!;

  it("6,9 gün: henüz hatırlatma yok", () => {
    const r = stageAt(6.9 * 24);
    expect(r.stage).toBe("yeni");
    expect(r.due).toEqual([]);
    expect(r.next?.day).toBe(7);
  });
  it("tam 7. gün: ilk hatırlatma zamanı gelmiş", () => {
    const r = stageAt(7 * 24);
    expect(r.stage).toBe("d7");
    expect(r.due).toEqual([7]);
  });
  it("tam 10. gün: ikinci hatırlatma", () => {
    expect(stageAt(10 * 24).stage).toBe("d10");
    expect(stageAt(10 * 24).due).toEqual([7, 10]);
  });
  it("13,9 gün: hâlâ son güne ulaşmadı", () => {
    const r = stageAt(13.9 * 24);
    expect(r.stage).toBe("d10");
    expect(r.daysLeft).toBeCloseTo(0.1, 6);
  });
  it("tam 14. gün: kapanış aşaması", () => {
    expect(stageAt(14 * 24).stage).toBe("kapanis");
  });
  it("müşteri kontrolünde olmayan durum için hatırlatma üretilmez", () => {
    const t = make("X", NOW_MS - 5 * DAY, [["In Development", 99999]]);
    expect(reminderFor(t, NOW_MS)).toBeNull();
  });
  it("mail taslağı talep no, gün ve kalan günü içerir", () => {
    const m = mailDraft(stageAt(10 * 24), 10);
    expect(m.subject).toContain("R");
    expect(m.body).toContain("10 gündür");
    expect(m.body).toContain("4 gün içinde");
    expect(mailDraft(stageAt(14 * 24), 14).body).toContain("son gün");
  });
});

describe("atama puanı", () => {
  const q: Query = {
    summary: "EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor",
    module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A", effortDays: 3,
    tags: detectTags("EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor"),
  };
  const h = (assignee: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
    key: "H", summary: "EPİAŞ servis gecikmesi", module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A",
    effortDays: 3, tags: ["EPİAŞ", "API", "performans"], assignee, ...over,
  });

  it("etiketler metinden bulunur (Türkçe karakter farkına dayanıklı)", () => {
    expect(q.tags).toEqual(expect.arrayContaining(["EPİAŞ", "API", "performans"]));
    expect(detectTags("EPIAS servisi")).toContain("EPİAŞ");
  });
  it("aynı iş → benzerlik 1'e yakın, farklı modül/etiket → düşük", () => {
    const same = similarity(q, h("x", { summary: q.summary, tags: q.tags }));
    expect(same.total).toBeGreaterThan(0.95);
    const diff = similarity(q, h("x", { module: "Dashboard", tags: ["grafik"], summary: "Pano rengi", customer: "EDAŞ-B", effortDays: 20 }));
    expect(diff.total).toBeLessThan(0.15);
  });
  it("benzer iş yapmış kişi önde; yüklü kişi puan kaybeder", () => {
    const burak = PEOPLE.find((p) => p.name === "Burak T.")!;
    const hist = [h("Burak T."), h("Burak T."), h("Burak T."), h("Ayşe K.", { module: "Dashboard", tags: ["grafik"], summary: "Pano" })];
    const free = rankAssignees(q, hist, PEOPLE, {});
    expect(free[0].person.name).toBe("Burak T.");
    const busy = rankAssignees(q, hist, PEOPLE, { "Burak T.": burak.capacityDays });
    const b = busy.find((r) => r.person.name === "Burak T.")!;
    expect(b.availability).toBe(0);
    expect(b.score).toBeLessThan(free[0].score);
  });
  it("puan dökümü: yuvarlanmış katkılar toplam puana eşit", () => {
    const burak = PEOPLE.find((p) => p.name === "Burak T.")!;
    const hist = [h("Burak T."), h("Burak T.", { summary: "Pano", module: "Dashboard", tags: ["grafik"], effortDays: 8 }), h("Ayşe K.")];
    const loadSets: Record<string, number>[] = [{},{ "Burak T.": 3.3 }, { "Burak T.": burak.capacityDays }, { "Ayşe K.": 4.7, "Cem D.": 9.9 }];
    for (const w of [undefined, 0, 0.25, 0.4, 0.75, 1]) {
      for (const loads of loadSets) {
        for (const r of rankAssignees(q, hist, PEOPLE, loads, w)) {
          const b = scoreBreakdown(r, w);
          expect(b.fit + b.availability).toBe(b.total);
          expect(b.total).toBe(Math.round(r.score));
          expect(b.fit).toBeGreaterThanOrEqual(0);
          expect(b.availability).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });
  it("varsayılan ağırlıklar %40 uyum / %60 müsaitlik (BR-05)", () => {
    expect(SCORE_FORMULA.fit).toBeCloseTo(0.4);
    expect(SCORE_FORMULA.availability).toBeCloseTo(0.6);
    expect(SCORE_FORMULA.fit + SCORE_FORMULA.availability).toBeCloseTo(1);
  });
  it("ağırlık ayarı: uyum %100 iken yük puanı etkilemez, %0 iken uyum etkilemez", () => {
    const hist = [h("Burak T."), h("Burak T."), h("Burak T."), h("Ayşe K.", { module: "Dashboard", tags: ["grafik"], summary: "Pano" })];
    const loaded = { "Burak T.": 10 };
    const byName = (rs: ReturnType<typeof rankAssignees>, n: string) => rs.find((r) => r.person.name === n)!;
    expect(byName(rankAssignees(q, hist, PEOPLE, loaded, 1), "Burak T.").score)
      .toBeCloseTo(byName(rankAssignees(q, hist, PEOPLE, {}, 1), "Burak T.").score);
    expect(byName(rankAssignees(q, hist, PEOPLE, {}, 0), "Burak T.").score).toBeCloseTo(100);
    expect(byName(rankAssignees(q, hist, PEOPLE, loaded, 0), "Burak T.").score).toBeCloseTo(0);
  });
  it("varsayılan ağırlıkla: tamamen dolu ama çok deneyimli kişi, boş ama orta deneyimli kişiden düşük puan alır", () => {
    const burak = PEOPLE.find((p) => p.name === "Burak T.")!;
    // Burak: çok deneyimli (5 birebir benzer iş), kapasitesi tamamen dolu
    const expert = [1, 2, 3, 4, 5].map(() => h("Burak T."));
    // Ayşe: orta deneyimli (3 iş, aynı modül ama etiket/metin/müşteri/efor farklı), tamamen boş
    const mid = [1, 2, 3].map(() =>
      h("Ayşe K.", { summary: "Pano rengi", tags: ["grafik"], customer: "EDAŞ-B", effortDays: 8 }));
    const ranked = rankAssignees(q, [...expert, ...mid], PEOPLE, { "Burak T.": burak.capacityDays });
    const b = ranked.find((r) => r.person.name === "Burak T.")!;
    const a = ranked.find((r) => r.person.name === "Ayşe K.")!;
    expect(b.availability).toBe(0);
    expect(a.availability).toBe(1);
    expect(b.fit).toBeGreaterThan(a.fit); // Burak gerçekten daha uyumlu
    expect(b.score).toBeLessThanOrEqual(100 * SCORE_FORMULA.fit); // en çok 40
    expect(a.score).toBeGreaterThanOrEqual(100 * SCORE_FORMULA.availability); // en az 60
    expect(b.score).toBeLessThan(a.score);
    expect(ranked[0].person.name).not.toBe("Burak T.");
  });
  it("puan 0–100 arasında", () => {
    for (const r of rankAssignees(q, [h("Burak T.")], PEOPLE, {})) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});

describe("sprint planı (BR-04: sığmayan iş kimseye atanmaz)", () => {
  const job = (key: string, effortDays: number, over: Partial<Ticket> = {}) =>
    make(key, T0, [["Ready For Development", 1]], { effortDays, ...over });
  const cap = Object.fromEntries(PEOPLE.map((p) => [p.name, p.capacityDays]));
  const sumEffort = (xs: { ticket: Ticket }[]) => xs.reduce((s, x) => s + x.ticket.effortDays, 0);

  /** Her senaryoda geçmesi gereken tutarlılık kuralları. */
  function checkInvariants(plan: ReturnType<typeof planSprint>, candidates: Ticket[]) {
    // her aday ya tam bir kez yerleşir ya tam bir kez sığmayanlara düşer
    const placedKeys = plan.placed.map((p) => p.ticket.key);
    const unplacedKeys = plan.unplaced.map((u) => u.ticket.key);
    expect([...placedKeys, ...unplacedKeys].sort()).toEqual(candidates.map((c) => c.key).sort());
    expect(placedKeys.filter((k) => unplacedKeys.includes(k))).toEqual([]);
    // sığmayan iş yük eklemez: plan sonrası yük = mevcut yük + yalnızca yerleşenler
    for (const p of PEOPLE) {
      const mine = plan.placed.filter((x) => x.pick.person.name === p.name);
      expect(plan.used[p.name] ?? 0).toBeCloseTo((plan.loads[p.name] ?? 0) + sumEffort(mine));
    }
    // özet tutarlılığı
    expect(plan.plannedEffort).toBeCloseTo(plan.placedEffort + plan.unplacedEffort);
    expect(plan.diff).toBeCloseTo(plan.plannedEffort - plan.freeCapacity);
    expect(plan.remainingFree).toBeCloseTo(plan.freeCapacity - plan.placedEffort);
    expect(plan.largestGap).toBeLessThanOrEqual(plan.remainingFree + 1e-9);
  }

  it("gerçek veri: sığmayan iş kimseye atanmaz, kimsenin yükü kapasiteyi aşmaz", () => {
    const candidates = sprintCandidates(dataset.tickets);
    const plan = planSprint(candidates, dataset.people, history, currentLoads());
    checkInvariants(plan, candidates);
    expect(plan.unplaced.length).toBeGreaterThan(0); // veri setinde sığmayan iş var
    for (const p of dataset.people) expect(plan.used[p.name] ?? 0).toBeLessThanOrEqual(p.capacityDays + 1e-9);
    for (const u of plan.unplaced) {
      expect(plan.placed.some((x) => x.ticket.key === u.ticket.key)).toBe(false);
      expect(u.suggestion.person.name).toBeTruthy();
    }
  });

  it("kapasiteyi aşan talep: fazla işler sığmayanlara düşer, yükler kapasitede kalır", () => {
    const candidates = Array.from({ length: 10 }, (_, i) => job(`J${i}`, 6, { created: T0 + i }));
    const plan = planSprint(candidates, PEOPLE, [], {});
    checkInvariants(plan, candidates);
    expect(plan.placed).toHaveLength(6); // 5 kişi × 10 gün ve Fatih 7 gün: kişi başı en çok 1 iş (6 gün)
    expect(plan.unplaced).toHaveLength(4);
    for (const n of Object.keys(cap)) expect(plan.used[n] ?? 0).toBeLessThanOrEqual(cap[n]);
    expect(plan.diff).toBeGreaterThan(0);
  });

  it("tek başına kapasiteden büyük iş hiç kimseye atanmaz, yükleri değiştirmez", () => {
    const candidates = [job("BIG", 50), job("SMALL", 1)];
    const plan = planSprint(candidates, PEOPLE, [], { "Burak T.": 2 });
    checkInvariants(plan, candidates);
    expect(plan.unplaced.map((u) => u.ticket.key)).toEqual(["BIG"]);
    expect(plan.placed.map((p) => p.ticket.key)).toEqual(["SMALL"]);
    expect(plan.unplaced[0].suggestion.person).toBeDefined();
  });

  it("boşluk bölünmüşse: toplam kapasite yetse de iş sığmaz; kalan boşluk ve en büyük kişisel boşluk doğru", () => {
    // herkeste tam 4 gün boşluk (Fatih'te 3): toplam 23 gün boş, ama 5 günlük iş kimsenin boşluğuna sığmaz
    const loads = Object.fromEntries(PEOPLE.map((p) => [p.name, p.capacityDays - (p.name === "Fatih M." ? 3 : 4)]));
    const candidates = [job("J5", 5)];
    const plan = planSprint(candidates, PEOPLE, [], loads);
    checkInvariants(plan, candidates);
    expect(plan.freeCapacity).toBeCloseTo(23);
    expect(plan.diff).toBeLessThan(0); // iş kapasiteden az…
    expect(plan.unplaced).toHaveLength(1); // …ama yine de sığmıyor
    expect(plan.remainingFree).toBeCloseTo(23);
    expect(plan.largestGap).toBeCloseTo(4);
  });

  it("kalan boş kapasite = boş kapasite − yerleşen efor (kapasitesi zaten aşılmış kişi dâhil)", () => {
    const loads = { "Ayşe K.": 12, "Burak T.": 3, "Cem D.": 9.5 };
    const candidates = [job("A", 3), job("B", 2.5), job("C", 4, { priority: "High" }), job("D", 0.5), job("E", 9)];
    const plan = planSprint(candidates, PEOPLE, [], loads);
    checkInvariants(plan, candidates);
    expect(plan.remainingFree).toBeCloseTo(plan.freeCapacity - plan.placedEffort);
    expect(plan.placed.every((p) => p.pick.person.name !== "Ayşe K.")).toBe(true); // kapasitesi aşılmış kişiye iş gitmez
  });
});

describe("sahte veri", () => {
  const ds = generateDataset();
  it("her çalıştırmada aynı (sabit seed)", () => {
    expect(JSON.stringify(generateDataset())).toBe(JSON.stringify(ds));
  });
  it("tüm geçişler zamana göre sıralı ve 'şimdi'den ileri değil", () => {
    for (const t of ds.tickets) {
      expect(t.transitions[0].at).toBe(t.created);
      for (let i = 1; i < t.transitions.length; i++) {
        expect(t.transitions[i].at).toBeGreaterThanOrEqual(t.transitions[i - 1].at);
        expect(t.transitions[i].from).toBe(t.transitions[i - 1].to);
      }
      expect(t.transitions[t.transitions.length - 1].at).toBeLessThanOrEqual(NOW_MS);
    }
  });
  it("uç durumlar gerçekten var", () => {
    const byNote = (s: string) => ds.tickets.find((t) => t.key === ds.edgeCases.find((e) => e.note.includes(s))!.key)!;
    // tam 14. gün: müşteri beklemesi 336 sa sürmüş ve kayıt Done'a ulaşmış
    const exact = byNote("tam 14. günde");
    expect(segments(exact, NOW_MS).find((s) => s.status === "Waiting for Customer")!.hours).toBe(336);
    expect(resolutionDays(exact)).not.toBeNull();
    // 14 gün + 1 saat: iptal
    const late = byNote("14 gün + 1 saat");
    expect(late.transitions.at(-1)!.to).toBe("Cancelled");
    // Highest 120 sa
    expect(firstResponseHours(byNote("Highest öncelikli"), NOW_MS)).toBe(120);
    // açık 7. gün
    expect(reminderFor(byNote("tam 7. günü"), NOW_MS)!.stage).toBe("d7");
    expect(reminderFor(byNote("6,9. günü"), NOW_MS)!.stage).toBe("yeni");
    expect(reminderFor(byNote("tam 10. günü"), NOW_MS)!.stage).toBe("d10");
    expect(reminderFor(byNote("13,9. günü"), NOW_MS)!.daysLeft).toBeCloseTo(0.1, 1);
  });
  it("sprint ve atama için yeterli veri var", () => {
    const done = ds.tickets.filter((t) => t.transitions.at(-1)!.to === "Done" && t.assignee);
    expect(done.length).toBeGreaterThan(60);
    const ready = ds.tickets.filter((t) => t.transitions.at(-1)!.to === "Ready For Development");
    expect(ready.length).toBeGreaterThanOrEqual(3);
  });
});
