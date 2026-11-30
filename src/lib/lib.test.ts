import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  firstResponseHours, median, resolutionDays, segments, waitPareto,
} from "./analytics";
import {
  SCORE_FORMULA, availableAt, daysUntilAvailable, detectTags, rankAssignees, scoreBreakdown, similarity,
  type HistoryItem, type Query,
} from "./assign";
import { autoAssignAnalysts } from "./autoassign";
import { analystOverview, littleCapacity, openAnalystTickets } from "./capacity";
import { ticketDurations } from "./durations";
import {
  ANALYST_DEFAULT_CAPACITY, analystHistory, analystLoads, analystPool, analysts, dataset, developerHistory, developerLoads,
  developers, durations as durationMap, little,
} from "./data";
import { ANALYSTS, DAY, DEVELOPERS, HOUR, NOW_MS, PEOPLE, generateDataset } from "./generate";
import { availabilityText, sentenceCase } from "./format";
import { PALETTES } from "./palettes";
import { mailDraft, reminderFor } from "./reminders";
import { rebalanceAnalysts } from "./rebalance";
import { filterRows, sortRows, type ReminderRow } from "./remindersView";
import { searchTickets, type PaletteTicket } from "./search";
import { similarJobStats, speedScore } from "./similarStats";
import { NO_FILTER, densityOf, filterMembers, ratioOf, sortMembers, type TeamMember } from "./teamView";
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
    effortDays: 2, scoped: false, tags: [], created, analyst: null, developer: null, transitions, ...over,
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
  it("tipik: çift ve tek sayıda", () => {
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

describe("atama puanı (yalnızca analistler, BR-07)", () => {
  const q: Query = {
    summary: "EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor",
    module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A", effortDays: 3,
    tags: detectTags("EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor"),
  };
  const h = (assignee: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
    key: "H", summary: "EPİAŞ servis gecikmesi", module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A",
    effortDays: 3, tags: ["EPİAŞ", "API", "performans"], assignee, ...over,
  });
  /** Analist kapasitesi açık iş sayısıdır; testlerde 3 iş. */
  const CAP = 3;
  const rank = (hist: HistoryItem[], loads: Record<string, number> = {}, w?: number, cap: number = CAP) =>
    rankAssignees(q, hist, ANALYSTS, loads, w, cap);
  const byName = (rs: ReturnType<typeof rank>, n: string) => rs.find((r) => r.person.name === n)!;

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
  it("benzer iş yapmış analist önde; yüklü analist puan kaybeder", () => {
    const hist = [h("Deniz A."), h("Deniz A."), h("Deniz A."), h("Ayşe K.", { module: "Dashboard", tags: ["grafik"], summary: "Pano" })];
    const free = rank(hist);
    expect(free[0].person.name).toBe("Deniz A.");
    const busy = rank(hist, { "Deniz A.": CAP });
    const b = byName(busy, "Deniz A.");
    expect(b.availability).toBe(0);
    expect(b.score).toBeLessThan(free[0].score);
  });
  it("puan dökümü: yuvarlanmış katkılar toplam puana eşit", () => {
    const hist = [h("Deniz A."), h("Deniz A.", { summary: "Pano", module: "Dashboard", tags: ["grafik"], effortDays: 8 }), h("Ayşe K.")];
    const loadSets: Record<string, number>[] = [{}, { "Deniz A.": 1.5 }, { "Deniz A.": CAP }, { "Ayşe K.": 2, "Cem D.": 4 }];
    for (const w of [undefined, 0, 0.25, 0.4, 0.75, 1]) {
      for (const loads of loadSets) {
        for (const r of rank(hist, loads, w)) {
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
    const hist = [h("Deniz A."), h("Deniz A."), h("Deniz A."), h("Ayşe K.", { module: "Dashboard", tags: ["grafik"], summary: "Pano" })];
    const loaded = { "Deniz A.": CAP };
    expect(byName(rank(hist, loaded, 1), "Deniz A.").score).toBeCloseTo(byName(rank(hist, {}, 1), "Deniz A.").score);
    expect(byName(rank(hist, {}, 0), "Deniz A.").score).toBeCloseTo(100);
    expect(byName(rank(hist, loaded, 0), "Deniz A.").score).toBeCloseTo(0);
  });
  it("varsayılan ağırlıkla: tamamen dolu ama çok deneyimli analist, boş ama orta deneyimli analistten düşük puan alır", () => {
    // Deniz: çok deneyimli (5 birebir benzer iş), kapasitesi tamamen dolu
    const expert = [1, 2, 3, 4, 5].map(() => h("Deniz A."));
    // Ayşe: orta deneyimli (3 iş, aynı modül ama etiket/metin/müşteri/efor farklı), tamamen boş
    const mid = [1, 2, 3].map(() => h("Ayşe K.", { summary: "Pano rengi", tags: ["grafik"], customer: "EDAŞ-B", effortDays: 8 }));
    const ranked = rank([...expert, ...mid], { "Deniz A.": CAP });
    const d = byName(ranked, "Deniz A.");
    const a = byName(ranked, "Ayşe K.");
    expect(d.availability).toBe(0);
    expect(a.availability).toBe(1);
    expect(d.fit).toBeGreaterThan(a.fit);
    expect(d.score).toBeLessThanOrEqual(100 * SCORE_FORMULA.fit);
    expect(a.score).toBeGreaterThanOrEqual(100 * SCORE_FORMULA.availability);
    expect(d.score).toBeLessThan(a.score);
    expect(ranked[0].person.name).not.toBe("Deniz A.");
  });
  it("puan 0–100 arasında", () => {
    for (const r of rank([h("Deniz A.")])) {
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
  it("kapasite ayarı: kapasite arttıkça müsaitlik artar; 0 veya negatif kapasite hata vermez", () => {
    const hist = [h("Deniz A.")];
    const loads = { "Deniz A.": 2 };
    expect(byName(rank(hist, loads, undefined, 2), "Deniz A.").availability).toBe(0);
    expect(byName(rank(hist, loads, undefined, 4), "Deniz A.").availability).toBeCloseTo(0.5);
    expect(byName(rank(hist, loads, undefined, 8), "Deniz A.").availability).toBeCloseTo(0.75);
    for (const cap of [0, -1]) {
      for (const r of rank(hist, loads, undefined, cap)) {
        expect(r.availability).toBe(0);
        expect(Number.isFinite(r.score)).toBe(true);
      }
    }
  });
});

describe("roller (BR-01, BR-07)", () => {
  it("4 analist ve 2 geliştirici; kimse iki rolde değil", () => {
    expect(analysts.map((p) => p.name)).toEqual(["Ayşe K.", "Cem D.", "Deniz A.", "Elif S."]);
    expect(developers.map((p) => p.name)).toEqual(["Burak T.", "Fatih M."]);
    expect(PEOPLE).toHaveLength(6);
    expect(new Set(PEOPLE.map((p) => p.name)).size).toBe(6);
    for (const m of ["Dashboard", "Haberleşme Ünitesi Yönetimi", "Portal Yönetimi", "Entegrasyonlar"] as const) {
      expect(DEVELOPERS.some((p) => p.modules.includes(m))).toBe(true); // her modülün bir geliştirici uzmanı var
      expect(ANALYSTS.some((p) => p.modules.includes(m))).toBe(true);
    }
  });
  it("atama geçmişi yalnızca analistlerden, sprint geçmişi yalnızca geliştiricilerden oluşur", () => {
    const an = new Set(ANALYSTS.map((p) => p.name));
    const dv = new Set(DEVELOPERS.map((p) => p.name));
    expect(analystHistory.length).toBeGreaterThan(100);
    expect(developerHistory.length).toBeGreaterThan(100);
    expect(analystHistory.every((x) => an.has(x.assignee))).toBe(true);
    expect(developerHistory.every((x) => dv.has(x.assignee))).toBe(true);
  });
  it("sahte veri: analist yalnızca havuzdaki (Waiting for Support) talepte boştur; geliştirici yalnızca geliştirmeye ulaşanlarda ve yalnızca geliştirici", () => {
    const an = new Set(ANALYSTS.map((p) => p.name));
    const dv = new Set(DEVELOPERS.map((p) => p.name));
    for (const t of dataset.tickets) {
      const inPool = t.transitions.at(-1)!.to === "Waiting for Support";
      if (inPool) expect(t.analyst).toBeNull();
      else expect(t.analyst && an.has(t.analyst)).toBe(true);
      const reached = t.transitions.some((x) => x.to === "In Development");
      expect(t.developer !== null).toBe(reached);
      if (t.developer) expect(dv.has(t.developer)).toBe(true);
    }
  });
});

describe("yük ve kapasite (BR-02, BR-03)", () => {
  const T = NOW_MS - 10 * DAY;
  const one = (key: string, status: StatusName, over: Partial<Ticket> = {}) =>
    make(key, T, [["Waiting for Support", 1], [status, 5]], { analyst: "Ayşe K.", ...over });

  it("analist yükü: BR-02 durumları sayılır (müşteri yanıtı bekleyen dahil); diğerleri sayılmaz", () => {
    const counted: StatusName[] = [
      "Waiting for Customer", "Waiting for Support", "In Analyze", "In Test", "Customer Test", "Waiting For Prod", "Customer Signature",
    ];
    const notCounted: StatusName[] = ["Waiting For Power", "Backlog", "Ready For Development", "In Development", "Ready For Test"];
    const tickets = [
      ...counted.map((s, i) => one(`C${i}`, s)),
      ...notCounted.map((s, i) => one(`N${i}`, s)),
      make("D", T, [["Waiting for Support", 1], ["Done", 0]], { analyst: "Ayşe K." }),
      make("X", T, [["Waiting for Support", 1], ["Cancelled", 0]], { analyst: "Ayşe K." }),
      one("CEM", "Waiting for Customer", { analyst: "Cem D." }),
    ];
    expect(analystLoads(tickets)).toEqual({ "Ayşe K.": counted.length, "Cem D.": 1 });
  });
  it("geliştirici yükü: efor × kalan oran; aday havuzu (Ready For Development, Backlog) ve analist durumları sayılmaz", () => {
    const dev = (key: string, status: StatusName, effortDays: number) =>
      make(key, T, [["Waiting for Support", 1], [status, 5]], { developer: "Burak T.", effortDays });
    const tickets = [
      dev("A", "In Development", 4), // 4 × 0,3 = 1,2
      dev("B", "Ready For Test", 5), // 5 × 0,1 = 0,5
      dev("C", "Ready For Development", 10), // aday havuzu: sayılmaz (iki kez sayılmasın)
      dev("D", "Backlog", 10),
      dev("E", "In Test", 10), // analist durumu
      make("F", T, [["Waiting for Support", 1], ["Done", 0]], { developer: "Burak T.", effortDays: 10 }),
    ];
    expect(developerLoads(tickets)["Burak T."]).toBeCloseTo(1.7);
    expect(Object.keys(developerLoads(tickets))).toEqual(["Burak T."]);
  });
  it("Little Yasası: elle kurulan küçük veri kâğıttaki sonuçla eşleşir", () => {
    // 3 tamamlanan iş; analist durumlarında (Waiting for Support + In Analyze) 2, 4 ve 6 gün kalmış → tipik 4 gün
    const done = (key: string, analystHours: number) =>
      make(key, T, [["Waiting for Support", analystHours / 2], ["In Analyze", analystHours / 2], ["In Development", 24], ["Done", 0]]);
    const tickets = [
      done("A", 48), done("B", 96), done("C", 144),
      make("X", T, [["Waiting for Support", 1], ["Cancelled", 0]]), // iptal sayılmaz
      make("O", T, [["Waiting for Support", 1], ["In Analyze", 5]]), // açık sayılmaz
    ];
    const l = littleCapacity(tickets, NOW_MS, 2);
    expect(l.doneCount).toBe(3);
    expect(l.windowDays).toBeCloseTo(10);
    expect(l.medianDays).toBeCloseTo(4);
    expect(l.lambdaPerAnalyst).toBeCloseTo(3 / 10 / 2); // 0,15 iş/gün/analist
    expect(l.capacity).toBeCloseTo(0.6); // 0,15 × 4
  });
  it("gerçek veri: varsayılan kapasite Little Yasası'ndan (λ × W) gelir", () => {
    expect(little.capacity).toBeCloseTo(little.lambdaPerAnalyst * little.medianDays);
    expect(ANALYST_DEFAULT_CAPACITY).toBeCloseTo(little.capacity, 1);
    expect(ANALYST_DEFAULT_CAPACITY).toBeGreaterThan(1);
    expect(ANALYST_DEFAULT_CAPACITY).toBeLessThan(3);
  });
  it("uygun tarih: yer varsa şimdi; doluysa fazlalık kapanış hızıyla erir; hız 0 ise hiç", () => {
    expect(daysUntilAvailable(0, 1.7, 0.3)).toBe(0);
    expect(daysUntilAvailable(0.7, 1.7, 0.3)).toBe(0); // yük + 1 = kapasite: yer var
    expect(daysUntilAvailable(1, 1.7, 0.3)).toBe(1); // fazlalık 0,3 → 1 gün
    expect(daysUntilAvailable(4, 1.7, 0.3)).toBe(11); // fazlalık 3,3 → 11 gün
    expect(daysUntilAvailable(4, 1.7, 0)).toBe(Infinity);
    expect(availableAt(NOW_MS, 11)).toBe(NOW_MS + 11 * DAY);
  });
  it("herkes doluyken: yük arttıkça uygun tarih uzar; en az yüklü analist en erken boşalır", () => {
    const loads = { "Ayşe K.": 3, "Cem D.": 4, "Deniz A.": 5, "Elif S.": 3 };
    const days = Object.fromEntries(Object.entries(loads).map(([n, l]) => [n, daysUntilAvailable(l, 1.7, 0.3)]));
    expect(Object.values(days).every((d) => d > 0)).toBe(true); // herkes dolu
    expect(days["Ayşe K."]).toBeLessThan(days["Cem D."]);
    expect(days["Cem D."]).toBeLessThan(days["Deniz A."]);
    expect(days["Elif S."]).toBe(days["Ayşe K."]);
  });
});

describe("sprint planı (BR-04: sığmayan iş kimseye atanmaz; BR-07: yalnızca geliştiriciler)", () => {
  const job = (key: string, effortDays: number, over: Partial<Ticket> = {}) =>
    make(key, T0, [["Ready For Development", 1]], { effortDays, ...over });
  const cap = Object.fromEntries(DEVELOPERS.map((p) => [p.name, p.capacityDays]));
  const sumEffort = (xs: { ticket: Ticket }[]) => xs.reduce((s, x) => s + x.ticket.effortDays, 0);

  /** Her senaryoda geçmesi gereken tutarlılık kuralları. */
  function checkInvariants(plan: ReturnType<typeof planSprint>, candidates: Ticket[]) {
    // her aday ya tam bir kez yerleşir ya tam bir kez sığmayanlara düşer
    const placedKeys = plan.placed.map((p) => p.ticket.key);
    const unplacedKeys = plan.unplaced.map((u) => u.ticket.key);
    expect([...placedKeys, ...unplacedKeys].sort()).toEqual(candidates.map((c) => c.key).sort());
    expect(placedKeys.filter((k) => unplacedKeys.includes(k))).toEqual([]);
    // sığmayan iş yük eklemez: plan sonrası yük = mevcut yük + yalnızca yerleşenler
    for (const p of DEVELOPERS) {
      const mine = plan.placed.filter((x) => x.pick.person.name === p.name);
      expect(plan.used[p.name] ?? 0).toBeCloseTo((plan.loads[p.name] ?? 0) + sumEffort(mine));
    }
    // özet tutarlılığı
    expect(plan.plannedEffort).toBeCloseTo(plan.placedEffort + plan.unplacedEffort);
    expect(plan.diff).toBeCloseTo(plan.plannedEffort - plan.freeCapacity);
    expect(plan.remainingFree).toBeCloseTo(plan.freeCapacity - plan.placedEffort);
    expect(plan.largestGap).toBeLessThanOrEqual(plan.remainingFree + 1e-9);
  }

  it("gerçek veri: yalnızca geliştiriciler; sığmayan iş kimseye atanmaz, kimsenin yükü kapasiteyi aşmaz", () => {
    const candidates = sprintCandidates(dataset.tickets);
    const plan = planSprint(candidates, developers, developerHistory, developerLoads());
    checkInvariants(plan, candidates);
    expect(plan.unplaced.length).toBeGreaterThan(0); // veri setinde sığmayan iş var
    const dv = new Set(DEVELOPERS.map((p) => p.name));
    expect(plan.placed.every((x) => dv.has(x.pick.person.name))).toBe(true);
    expect(plan.unplaced.every((u) => dv.has(u.suggestion.person.name))).toBe(true);
    // Takvim (izin, eğitim) kapasiteyi mevcut yükün altına düşürebilir: plan o kişiye yeni iş eklemez, yük başlangıç yükünde kalır.
    for (const p of developers) expect(plan.used[p.name] ?? 0).toBeLessThanOrEqual(Math.max(p.capacityDays, plan.loads[p.name] ?? 0) + 1e-9);
    for (const u of plan.unplaced) expect(plan.placed.some((x) => x.ticket.key === u.ticket.key)).toBe(false);
  });

  it("kapasiteyi aşan talep: fazla işler sığmayanlara düşer, yükler kapasitede kalır", () => {
    const candidates = Array.from({ length: 10 }, (_, i) => job(`J${i}`, 6, { created: T0 + i }));
    const plan = planSprint(candidates, DEVELOPERS, [], {});
    checkInvariants(plan, candidates);
    expect(plan.placed).toHaveLength(5); // Burak 20 gün → 3 iş (18), Fatih 14 gün → 2 iş (12)
    expect(plan.unplaced).toHaveLength(5);
    for (const n of Object.keys(cap)) expect(plan.used[n] ?? 0).toBeLessThanOrEqual(cap[n]);
    expect(plan.diff).toBeGreaterThan(0);
  });

  it("tek başına kapasiteden büyük iş hiç kimseye atanmaz, yükleri değiştirmez", () => {
    const candidates = [job("BIG", 50), job("SMALL", 1)];
    const plan = planSprint(candidates, DEVELOPERS, [], { "Burak T.": 2 });
    checkInvariants(plan, candidates);
    expect(plan.unplaced.map((u) => u.ticket.key)).toEqual(["BIG"]);
    expect(plan.placed.map((p) => p.ticket.key)).toEqual(["SMALL"]);
    expect(plan.unplaced[0].suggestion.person).toBeDefined();
  });

  it("boşluk bölünmüşse: toplam kapasite yetse de iş sığmaz; kalan boşluk ve en büyük kişisel boşluk doğru", () => {
    // Burak'ta 4, Fatih'te 3 gün boşluk: toplam 7 gün boş, ama 5 günlük iş kimsenin boşluğuna sığmaz
    const loads = { "Burak T.": 16, "Fatih M.": 11 };
    const candidates = [job("J5", 5)];
    const plan = planSprint(candidates, DEVELOPERS, [], loads);
    checkInvariants(plan, candidates);
    expect(plan.freeCapacity).toBeCloseTo(7);
    expect(plan.diff).toBeLessThan(0); // iş kapasiteden az…
    expect(plan.unplaced).toHaveLength(1); // …ama yine de sığmıyor
    expect(plan.remainingFree).toBeCloseTo(7);
    expect(plan.largestGap).toBeCloseTo(4);
  });

  it("kalan boş kapasite = boş kapasite − yerleşen efor (kapasitesi zaten aşılmış kişi dahil)", () => {
    const loads = { "Burak T.": 25, "Fatih M.": 9.5 }; // Burak kapasitesinin (20) üstünde
    const candidates = [job("A", 3), job("B", 2.5), job("C", 4, { priority: "High" }), job("D", 0.5), job("E", 9)];
    const plan = planSprint(candidates, DEVELOPERS, [], loads);
    checkInvariants(plan, candidates);
    expect(plan.remainingFree).toBeCloseTo(plan.freeCapacity - plan.placedEffort);
    expect(plan.placed.every((p) => p.pick.person.name !== "Burak T.")).toBe(true); // kapasitesi aşılmış kişiye iş gitmez
  });
});

describe("talep araması (⌘K paleti)", () => {
  const item = (key: string, summary: string, over: Partial<PaletteTicket> = {}): PaletteTicket => ({
    key, summary, module: "Dashboard", customer: "EDAŞ-A", priority: "Medium", status: "Analizde", ...over,
  });
  const items = [
    item("MDM-1226", "Pano açılış süresi çok uzun, zaman aşımı alınıyor"),
    item("MDM-1227", "EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor", { module: "Entegrasyonlar", customer: "EDAŞ-B" }),
    item("MDM-1301", "Portal sayfaları mobilde bozuk görünüyor", { module: "Portal Yönetimi" }),
    item("MDM-2260", "Grafikten Excel'e aktarma butonu çalışmıyor"),
  ];
  const keys = (q: string, limit?: number) => searchTickets(items, q, limit).map((t) => t.key);

  it("boş ya da boşluk sorgusu sonuç döndürmez", () => {
    expect(keys("")).toEqual([]);
    expect(keys("   ")).toEqual([]);
  });
  it("talep numarası: 1226, mdm-1226 ve MDM1226 aynı talebi bulur; tam eşleşme önce gelir", () => {
    for (const q of ["1226", "mdm-1226", "MDM1226", "Mdm 1226"]) expect(keys(q)[0]).toBe("MDM-1226");
    expect(keys("12")).toEqual(["MDM-1227", "MDM-1226"]); // numaranın başı: eşit puanda yeni talep önce
    expect(keys("226")).toEqual(["MDM-2260", "MDM-1226"]); // 2260: numaranın başı, 1226: yalnızca içinde geçiyor
  });
  it("Türkçe karakter ve harf boyutu farkı yok: epias, PANO, acilis", () => {
    expect(keys("epias")).toEqual(["MDM-1227"]);
    expect(keys("EPİAŞ")).toEqual(["MDM-1227"]);
    expect(keys("PANO")).toEqual(["MDM-1226"]);
    expect(keys("acilis")).toEqual(["MDM-1226"]);
  });
  it("birden çok sözcük: hepsi geçmeli", () => {
    expect(keys("portal mobil")).toEqual(["MDM-1301"]);
    expect(keys("portal pano")).toEqual([]);
  });
  it("özette geçen eşleşme, yalnızca modül/müşteride geçenden önce gelir (numara küçük olsa bile)", () => {
    const list = [
      item("MDM-1400", "Dashboard hatası", { module: "Entegrasyonlar" }),
      item("MDM-1300", "Entegrasyon hatası", { module: "Dashboard" }),
    ];
    expect(searchTickets(list, "entegrasyon").map((t) => t.key)).toEqual(["MDM-1300", "MDM-1400"]);
  });
  it("sonuç sayısı sınırlıdır (varsayılan 8)", () => {
    const many = Array.from({ length: 20 }, (_, i) => item(`MDM-${2000 + i}`, "Ortak kelime burada"));
    expect(searchTickets(many, "ortak")).toHaveLength(8);
    expect(searchTickets(many, "ortak", 3)).toHaveLength(3);
    expect(searchTickets(many, "ortak")[0].key).toBe("MDM-2019"); // eşit puanda yeni talep önce
  });
  it("gerçek veri: her talep kendi numarasıyla aranınca ilk sonuç kendisidir", () => {
    const all: PaletteTicket[] = dataset.tickets.map((t) => ({
      key: t.key, summary: t.summary, module: t.module, customer: t.customer, priority: t.priority, status: "x",
    }));
    for (const t of dataset.tickets) expect(searchTickets(all, t.key)[0].key).toBe(t.key);
  });
});

describe("renk paletleri", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  it("10 benzersiz palet var", () => {
    expect(PALETTES).toHaveLength(10);
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(10);
  });
  it("her paletin açık ve koyu teması globals.css içinde tanımlı", () => {
    for (const { id } of PALETTES) {
      expect(css, `${id} açık`).toContain(`html[data-palette="${id}"]`);
      expect(css, `${id} koyu`).toContain(`html[data-theme="dark"][data-palette="${id}"]`);
    }
  });
  it("paletin rengi CSS'teki açık --primary değeriyle aynı", () => {
    for (const { id, color } of PALETTES) {
      const line = css.split("\n").find((l) => l.includes(`html[data-palette="${id}"]`) && l.includes("--primary:"))
        ?? css.slice(css.indexOf(`html[data-palette="${id}"]`), css.indexOf(`html[data-palette="${id}"]`) + 120);
      expect(line.toLowerCase(), id).toContain(color.toLowerCase());
    }
  });
});

describe("ekip yükü sayfası", () => {
  const open = (key: string, analyst: string, status: StatusName, ageHours: number) =>
    make(key, NOW_MS - ageHours * HOUR, [["Waiting for Support", 1], [status, 99999]], { analyst });
  const tickets = [
    open("A1", "Ayşe K.", "Waiting for Customer", 10),
    open("A2", "Ayşe K.", "In Analyze", 50),
    open("A3", "Ayşe K.", "Customer Test", 30),
    open("C1", "Cem D.", "Waiting for Support", 20),
    open("E1", "Elif S.", "In Test", 20),
    open("E2", "Elif S.", "Waiting For Prod", 20),
    open("E3", "Elif S.", "In Development", 20), // analist durumu değil: sayılmaz
  ];
  const names = ["Ayşe K.", "Cem D.", "Deniz A.", "Elif S."];
  const rows = analystOverview(tickets, names, 1.5, 0.3, NOW_MS);
  const by = (n: string) => rows.find((r) => r.name === n)!;

  it("açık işler kişiye göre sayılır; analist olmayan durumlar dışarıda kalır", () => {
    expect(rows.map((r) => [r.name, r.load])).toEqual(expect.arrayContaining([["Ayşe K.", 3], ["Cem D.", 1], ["Deniz A.", 0], ["Elif S.", 2]]));
  });
  it("işler, durumda en uzun bekleyen önce sıralanır", () => {
    expect(by("Ayşe K.").tickets.map((t) => t.ticket.key)).toEqual(["A2", "A3", "A1"]);
    expect(by("Ayşe K.").tickets[0].hoursInStatus).toBeCloseTo(49);
  });
  it("uygun tarih: yük + 1 ≤ kapasite ise şimdi; değilse fazlalık λ ile erir (tam gün, yukarı)", () => {
    expect(by("Deniz A.").waitDays).toBe(0); // yük 0: 0 + 1 ≤ 1,5
    expect(by("Cem D.").waitDays).toBe(2); // fazlalık 0,5 → 0,5 / 0,3 = 1,67 → 2
    expect(by("Elif S.").waitDays).toBe(5); // 1,5 / 0,3 = 5
    expect(by("Ayşe K.").waitDays).toBe(9); // 2,5 / 0,3 = 8,33 → 9
  });
  it("sıralama: en erken boşalan önce", () => {
    expect(rows.map((r) => r.name)).toEqual(["Deniz A.", "Cem D.", "Elif S.", "Ayşe K."]);
  });
  it("uygunluk metni: ay adı küçülmez, cümle başı Türkçe kurallarıyla büyür", () => {
    expect(availabilityText(0, NOW_MS)).toBe("şimdi uygun");
    expect(availabilityText(Infinity, NOW_MS)).toBe("uygun tarih yok");
    const t = availabilityText(1, NOW_MS);
    expect(t).toContain("18 Kas");
    expect(t).toContain("(1 gün sonra)");
    expect(sentenceCase("şimdi uygun")).toBe("Şimdi uygun");
    expect(sentenceCase("irem")).toBe("İrem");
  });
});

describe("takip listesi: sıralama ve süzme", () => {
  const row = (key: string, over: Partial<ReminderRow>): ReminderRow => ({
    key, customer: "EDAŞ-A", priority: "Medium", summary: "x", statusTr: "Müşteri yanıtı bekleniyor", enteredLabel: "1 Kas",
    nextLabel: null, daysWaiting: 5, daysLeft: 9, stage: "yeni", due: [], draftDay: 7, mailSubject: "s", mailBody: "b", ...over,
  });
  const rows = [
    row("MDM-1", { daysWaiting: 6, daysLeft: 8, priority: "Low", customer: "EDAŞ-C", stage: "yeni" }),
    row("MDM-2", { daysWaiting: 13, daysLeft: 1, priority: "Highest", customer: "EDAŞ-B", stage: "d10", due: [7, 10] }),
    row("MDM-3", { daysWaiting: 7.5, daysLeft: 6.5, priority: "High", customer: "EDAŞ-A", stage: "d7", due: [7] }),
    row("MDM-4", { daysWaiting: 7.5, daysLeft: 6.5, priority: "High", customer: "EDAŞ-A", stage: "d7", due: [7] }),
  ];
  const keys = (rs: ReminderRow[]) => rs.map((r) => r.key);

  it("kapanışa kalan: en az önce", () => expect(keys(sortRows(rows, "kalan"))).toEqual(["MDM-2", "MDM-3", "MDM-4", "MDM-1"]));
  it("bekleme süresi: en uzun önce", () => expect(keys(sortRows(rows, "bekleme"))).toEqual(["MDM-2", "MDM-3", "MDM-4", "MDM-1"]));
  it("öncelik: Highest önce; eşitlikte kapanışa kalan, sonra numara", () =>
    expect(keys(sortRows(rows, "oncelik"))).toEqual(["MDM-2", "MDM-3", "MDM-4", "MDM-1"]));
  it("müşteri: A → Z; eşitlikte kapanışa kalan, sonra numara", () =>
    expect(keys(sortRows(rows, "musteri"))).toEqual(["MDM-3", "MDM-4", "MDM-2", "MDM-1"]));
  it("sıralama girdiyi değiştirmez", () => {
    const before = keys(rows);
    sortRows(rows, "musteri");
    expect(keys(rows)).toEqual(before);
  });
  it("süzme: aşamaya göre; 'hepsi' hepsini döndürür", () => {
    expect(keys(filterRows(rows, "d7"))).toEqual(["MDM-3", "MDM-4"]);
    expect(keys(filterRows(rows, "kapanis"))).toEqual([]);
    expect(filterRows(rows, "hepsi")).toHaveLength(4);
  });
});

describe("otomatik atama (havuz)", () => {
  const q = { module: "Entegrasyonlar" as const, tags: ["EPİAŞ", "API"], summary: "EPİAŞ servis gecikmesi" };
  const hi = (key: string, assignee: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
    key, summary: q.summary, module: q.module, priority: "High", customer: "EDAŞ-A", effortDays: 3, tags: q.tags, assignee, ...over,
  });
  const pool = (key: string, over: Partial<Ticket> = {}) =>
    make(key, NOW_MS - 5 * HOUR, [["Waiting for Support", 99999]], { summary: q.summary, module: q.module, tags: q.tags, ...over });
  const opt = { capacity: 1.5, lambdaPerDay: 0.3 };
  const hist = [hi("H1", "Deniz A."), hi("H2", "Deniz A."), hi("H3", "Deniz A.")];

  it("sahte veride havuz var: yalnızca Waiting for Support'taki, analisti boş açık talepler", () => {
    expect(analystPool.length).toBeGreaterThanOrEqual(1);
    for (const t of analystPool) {
      expect(t.analyst).toBeNull();
      expect(t.transitions.at(-1)!.to).toBe("Waiting for Support");
    }
  });
  it("yer varsa en uyumlu kişi seçilir; atandıktan sonra yükü artar ve sıradaki iş başkasına gider (yük dağılır)", () => {
    const r = autoAssignAnalysts([pool("P1"), pool("P2")], ANALYSTS, hist, {}, opt);
    expect(r.assignments[0].person.name).toBe("Deniz A."); // en uyumlu, boş
    expect(r.assignments[0].allFull).toBe(false);
    // Deniz'in yükü 1: yük + 1 > 1,5 → artık yeni iş alamaz; boş olan başkası seçilir
    expect(r.assignments[1].person.name).not.toBe("Deniz A.");
    expect(r.loadsAfter["Deniz A."]).toBe(1);
  });
  it("takvim: izinli kişinin kapasitesi azalır, en uyumlu olsa bile yeni iş alamaz", () => {
    // Deniz en uyumlu ve boş; ama takvim çarpanı 0,5: kapasite 1,5 -> 0,75, yük + 1 > 0,75
    const r = autoAssignAnalysts([pool("P1")], ANALYSTS, hist, {}, { ...opt, factors: { "Deniz A.": 0.5 } });
    expect(r.assignments[0].person.name).not.toBe("Deniz A.");
    expect(r.assignments[0].allFull).toBe(false);
    const alt = r.assignments[0].alternatives.find((x) => x.person.name === "Deniz A.")!;
    expect(alt.waitDays).toBeGreaterThan(0);
  });
  it("nowMs verilince her atamaya neden bu kişi gerekçesi eklenir; verilmezse eklenmez", () => {
    const withWhy = autoAssignAnalysts([pool("P1")], ANALYSTS, hist, {}, { ...opt, nowMs: NOW_MS });
    const w = withWhy.assignments[0].why!;
    expect(w.headline).toContain("Deniz");
    expect(w.jobs.length).toBeGreaterThan(0);
    expect(w.calendar.days).toHaveLength(10);
    expect(autoAssignAnalysts([pool("P1")], ANALYSTS, hist, {}, opt).assignments[0].why).toBeUndefined();
  });
  it("herkes doluysa en uyumluya değil, en erken boşalana atanır", () => {
    const loads = { "Ayşe K.": 3, "Cem D.": 3, "Deniz A.": 5, "Elif S.": 3 }; // Deniz en uyumlu ama en dolu
    const r = autoAssignAnalysts([pool("P1")], ANALYSTS, hist, loads, opt);
    expect(r.assignments[0].allFull).toBe(true);
    expect(r.assignments[0].person.name).not.toBe("Deniz A.");
    expect(r.assignments[0].reason).toContain("Herkes doluydu");
    expect(r.assignments[0].waitDays).toBeGreaterThan(0);
  });
  it("sıra: önce öncelik, sonra eski olan", () => {
    const low = pool("L", { priority: "Low", created: NOW_MS - 50 * HOUR });
    const top = pool("T", { priority: "Highest", created: NOW_MS - 2 * HOUR });
    const old = pool("O", { priority: "Highest", created: NOW_MS - 20 * HOUR });
    const r = autoAssignAnalysts([low, top, old], ANALYSTS, hist, {}, opt);
    expect(r.assignments.map((a) => a.ticket.key)).toEqual(["O", "T", "L"]);
  });
  it("girdi yükü değişmez; sonuç yükü = eski yük + atanan iş sayısı; gerekçe benzer işleri içerir", () => {
    const loads = { "Ayşe K.": 1 };
    const r = autoAssignAnalysts([pool("P1"), pool("P2"), pool("P3")], ANALYSTS, hist, loads, opt);
    expect(loads).toEqual({ "Ayşe K.": 1 });
    expect(Object.values(r.loadsAfter).reduce((a, b) => a + b, 0)).toBe(1 + 3);
    expect(r.assignments[0].reason).toMatch(/H[123] %\d+/);
  });
  it("gerçek veri: havuzdaki her talep için bir analist seçilir", () => {
    const r = autoAssignAnalysts(analystPool, analysts, analystHistory, analystLoads(), {
      capacity: ANALYST_DEFAULT_CAPACITY, lambdaPerDay: little.lambdaPerAnalyst,
    });
    expect(r.assignments).toHaveLength(analystPool.length);
    const an = new Set(ANALYSTS.map((x) => x.name));
    expect(r.assignments.every((a) => an.has(a.person.name))).toBe(true);
  });
});

describe("yükü dağıt (analist yeniden dağıtımı)", () => {
  const q = { summary: "Pano filtre", module: "Dashboard" as const, tags: ["grafik"] };
  const job = (key: string, analyst: string, over: Partial<Ticket> = {}) =>
    make(key, NOW_MS - 10 * HOUR, [["Waiting for Support", 1], ["In Analyze", 99999]], { analyst, summary: q.summary, module: q.module, tags: q.tags, ...over });
  const hi = (key: string, assignee: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
    key, summary: q.summary, module: q.module, priority: "Medium", customer: "EDAŞ-A", effortDays: 2, tags: q.tags, assignee, ...over,
  });
  const byOwner = (ts: Ticket[]) => openAnalystTickets(ts);

  it("fark 2 işin altına inene kadar taşır; toplam iş değişmez; her iş en çok bir kez taşınır", () => {
    const ts = ["A", "B", "C", "D", "E"].map((k) => job(k, "Deniz A."));
    const r = rebalanceAnalysts(byOwner(ts), ANALYSTS, []);
    expect(Object.values(r.after).reduce((a, b) => a + b, 0)).toBe(5);
    expect(r.spreadBefore).toBe(5);
    expect(r.spreadAfter).toBeLessThanOrEqual(1);
    expect(new Set(r.moves.map((m) => m.ticket.key)).size).toBe(r.moves.length);
    expect(r.moves.every((m) => m.from === "Deniz A.")).toBe(true);
  });
  it("zaten dengeliyse taşıma önermez", () => {
    const ts = [job("A", "Ayşe K."), job("B", "Cem D."), job("C", "Deniz A."), job("D", "Elif S."), job("E", "Elif S.")];
    const r = rebalanceAnalysts(byOwner(ts), ANALYSTS, []);
    expect(r.moves).toEqual([]);
    expect(r.spreadAfter).toBe(r.spreadBefore);
  });
  it("yeni sahibiyle en uyumlu işi taşır", () => {
    const dash = job("DASH", "Deniz A.");
    const ent = job("ENT", "Deniz A.", { module: "Entegrasyonlar", summary: "EPİAŞ servis gecikmesi", tags: ["EPİAŞ", "API"] });
    const ts = [dash, ent, job("X", "Ayşe K."), job("Y", "Elif S.")];
    const history = [hi("H1", "Cem D."), hi("H2", "Cem D."), hi("H3", "Cem D.")]; // Cem Dashboard işlerini yapmış
    const r = rebalanceAnalysts(byOwner(ts), ANALYSTS, history);
    expect(r.moves).toHaveLength(1);
    expect(r.moves[0]).toMatchObject({ from: "Deniz A.", to: "Cem D." });
    expect(r.moves[0].ticket.key).toBe("DASH");
    expect(r.moves[0].fitTo).toBeGreaterThan(0.5);
  });
  it("taşıma sayısı sınırı ve girdinin değişmemesi", () => {
    const ts = ["A", "B", "C", "D", "E", "F"].map((k) => job(k, "Deniz A."));
    const owners = byOwner(ts);
    const before = owners["Deniz A."].length;
    const r = rebalanceAnalysts(owners, ANALYSTS, [], { maxMoves: 2 });
    expect(r.moves).toHaveLength(2);
    expect(owners["Deniz A."]).toHaveLength(before);
  });
  it("gerçek veri: fark azalır, toplam açık iş korunur", () => {
    const owners = openAnalystTickets(dataset.tickets);
    const r = rebalanceAnalysts(owners, analysts, analystHistory);
    expect(r.spreadAfter).toBeLessThanOrEqual(r.spreadBefore);
    const sum = (c: Record<string, number>) => Object.values(c).reduce((a, b) => a + b, 0);
    expect(sum(r.after)).toBe(sum(r.before));
  });
});

describe("benzer işlerde süre ve hız puanı", () => {
  it("aşama süreleri elle hesaplananla eşleşir", () => {
    const t = make("D", NOW_MS - 30 * DAY, [
      ["Waiting for Support", 10], ["In Analyze", 6], ["Waiting for Customer", 20], ["In Analyze", 4], ["Ready For Development", 5],
      ["In Development", 30], ["Ready For Test", 8], ["In Test", 12], ["In Development", 10], ["Ready For Test", 2], ["In Test", 3],
      ["Customer Test", 20], ["Done", 0],
    ]);
    const d = ticketDurations(t, NOW_MS)!;
    expect(d.firstResponseH).toBeCloseTo(10);
    expect(d.analysisH).toBeCloseTo(10); // 6 + 4
    expect(d.devH).toBeCloseTo(40); // 30 + 10 (geri dönüş dahil)
    expect(d.testH).toBeCloseTo(25); // 8 + 12 + 2 + 3
    expect(d.totalH).toBeCloseTo(130);
  });
  it("tamamlanmamış ve iptal talepte süre yoktur", () => {
    expect(ticketDurations(make("O", NOW_MS - DAY, [["Waiting for Support", 99999]]), NOW_MS)).toBeNull();
    expect(ticketDurations(make("C", NOW_MS - DAY, [["Waiting for Support", 1], ["Cancelled", 0]]), NOW_MS)).toBeNull();
  });
  it("benzer işler: en benzer k iş seçilir, aşama başına tipik alınır", () => {
    const q: Query = { summary: "EPİAŞ servis", module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A", effortDays: 3, tags: ["EPİAŞ"] };
    const hi = (key: string, over: Partial<HistoryItem> = {}): HistoryItem => ({
      key, summary: "EPİAŞ servis", module: "Entegrasyonlar", priority: "High", customer: "EDAŞ-A", effortDays: 3, tags: ["EPİAŞ"], assignee: "x", ...over,
    });
    const dd = (analysisH: number) => ({ firstResponseH: 1, analysisH, devH: 1, testH: 1, totalH: 1 });
    const history = [hi("A"), hi("B"), hi("C", { module: "Dashboard", tags: ["grafik"], summary: "Pano", customer: "EDAŞ-B", effortDays: 20 })];
    const st = similarJobStats(q, history, { A: dd(10), B: dd(20), C: dd(100) }, 2);
    expect(st.jobs.map((j) => j.item.key)).toEqual(["A", "B"]); // C benzemiyor
    expect(st.medians.analysisH).toBeCloseTo(15);
    expect(similarJobStats(q, [], {}, 5).medians.analysisH).toBeNull();
    expect(similarJobStats(q, history, {}, 5).jobs).toEqual([]); // süresi bilinmeyen iş sayılmaz
  });
  it("hız puanı: aynı hız 50, iki kat hızlı 66,7, yarı hızlı 33,3; veri yoksa null", () => {
    expect(speedScore([10], [10])).toBeCloseTo(50);
    expect(speedScore([5], [10])).toBeCloseTo(66.67, 1);
    expect(speedScore([20], [10])).toBeCloseTo(33.33, 1);
    expect(speedScore([], [10])).toBeNull();
    expect(speedScore([10], [])).toBeNull();
    expect(speedScore([0], [10])).toBeNull();
    const s = speedScore([3, 5, 100], [10]); // tipik 5
    expect(s).toBeGreaterThan(50);
    expect(s).toBeLessThanOrEqual(100);
  });
  it("gerçek veri: her Done talebin süresi var ve tutarlı", () => {
    const done = dataset.tickets.filter((t) => t.transitions.at(-1)!.to === "Done");
    expect(Object.keys(durationMap)).toHaveLength(done.length);
    for (const d of Object.values(durationMap)) {
      expect(d.totalH).toBeGreaterThan(0);
      expect(d.devH + d.testH + d.analysisH + d.firstResponseH).toBeLessThanOrEqual(d.totalH + 1e-6);
    }
  });
});

describe("ekip kartları: süzme, sıralama, yoğunluk", () => {
  const m = (id: string, name: string, over: Partial<TeamMember> = {}): TeamMember => ({
    id, name, title: "İş Analisti", role: "Analist", duty: "d", modules: ["Dashboard"], load: 1, capacity: 2, unit: "iş",
    done: 10, medianHours: 5, medianLabel: "Tipik analiz süresi", speed: 50, ...over,
  });
  const team = [
    m("1", "Ayşe K.", { title: "Kıdemli İş Analisti", modules: ["Dashboard", "Portal Yönetimi"], load: 2, done: 44, speed: 63 }),   // %100 dolu
    m("2", "Burak T.", { role: "Geliştirici", title: "Kıdemli Yazılım Geliştirici", modules: ["Entegrasyonlar"], load: 12, capacity: 20, unit: "adam/gün", done: 30, speed: 40 }), // %60 dolu
    m("3", "Cem D.", { modules: ["Haberleşme Ünitesi Yönetimi"], load: 0.5, capacity: 2, done: 28, speed: null }),                    // %25 müsait
    m("4", "Deniz A.", { modules: ["Entegrasyonlar", "Portal Yönetimi"], load: 7, capacity: 1.8, done: 23, speed: 51 }),                // %389 aşırı
  ];
  const names = (ms: TeamMember[]) => ms.map((x) => x.name);

  it("yoğunluk eşikleri: <%50 müsait, %100'e kadar dolu, üstü aşırı yüklü", () => {
    expect(densityOf(0)).toBe("musait");
    expect(densityOf(0.49)).toBe("musait");
    expect(densityOf(0.5)).toBe("dolu");
    expect(densityOf(1)).toBe("dolu");
    expect(densityOf(1.01)).toBe("asiri");
    expect(ratioOf({ load: 7, capacity: 1.8 })).toBeCloseTo(3.89, 2);
    expect(ratioOf({ load: 0, capacity: 0 })).toBe(0);
    expect(ratioOf({ load: 3, capacity: 0 })).toBe(Infinity);
  });
  it("filtre yokken herkes gelir", () => expect(filterMembers(team, NO_FILTER)).toHaveLength(4));
  it("isim, unvan ve modül araması Türkçe karakterden ve harf boyutundan bağımsızdır", () => {
    expect(names(filterMembers(team, { ...NO_FILTER, q: "AYSE" }))).toEqual(["Ayşe K."]);
    expect(names(filterMembers(team, { ...NO_FILTER, q: "kıdemli" }))).toEqual(["Ayşe K.", "Burak T."]);
    expect(names(filterMembers(team, { ...NO_FILTER, q: "haberlesme" }))).toEqual(["Cem D."]);
    expect(filterMembers(team, { ...NO_FILTER, q: "yok böyle biri" })).toEqual([]);
  });
  it("rol, yoğunluk ve modül filtreleri; birlikte kesişir", () => {
    expect(names(filterMembers(team, { ...NO_FILTER, role: "Geliştirici" }))).toEqual(["Burak T."]);
    expect(names(filterMembers(team, { ...NO_FILTER, density: "asiri" }))).toEqual(["Deniz A."]);
    expect(names(filterMembers(team, { ...NO_FILTER, density: "musait" }))).toEqual(["Cem D."]);
    expect(names(filterMembers(team, { ...NO_FILTER, module: "Portal Yönetimi" }))).toEqual(["Ayşe K.", "Deniz A."]);
    expect(names(filterMembers(team, { ...NO_FILTER, module: "Portal Yönetimi", density: "asiri" }))).toEqual(["Deniz A."]);
    expect(filterMembers(team, { ...NO_FILTER, role: "Geliştirici", density: "asiri" })).toEqual([]);
  });
  it("sıralama: isim, hız puanı (olmayan sonda), yoğunluk iki yönde, tamamlanan iş, rol", () => {
    expect(names(sortMembers(team, "isim"))).toEqual(["Ayşe K.", "Burak T.", "Cem D.", "Deniz A."]);
    expect(names(sortMembers(team, "puan"))).toEqual(["Ayşe K.", "Deniz A.", "Burak T.", "Cem D."]);
    expect(names(sortMembers(team, "yogun"))).toEqual(["Deniz A.", "Ayşe K.", "Burak T.", "Cem D."]);
    expect(names(sortMembers(team, "musait"))).toEqual(["Cem D.", "Burak T.", "Ayşe K.", "Deniz A."]);
    expect(names(sortMembers(team, "tamam"))).toEqual(["Ayşe K.", "Burak T.", "Cem D.", "Deniz A."]);
    expect(names(sortMembers(team, "rol"))).toEqual(["Ayşe K.", "Cem D.", "Deniz A.", "Burak T."]); // analistler önce
  });
  it("sıralama girdiyi değiştirmez; eşitlikte isim belirler", () => {
    const before = names(team);
    sortMembers(team, "puan");
    expect(names(team)).toEqual(before);
    const tie = [m("a", "Zeynep", { speed: 50 }), m("b", "Ahmet", { speed: 50 })];
    expect(names(sortMembers(tie, "puan"))).toEqual(["Ahmet", "Zeynep"]);
  });
  it("gerçek ekip: her kişi için yoğunluk sınıfı hesaplanır, hepsi filtresiz görünür", () => {
    const real = PEOPLE.map((p) => m(p.id, p.name, { role: p.role, load: 1, capacity: p.role === "Analist" ? 1.8 : p.capacityDays }));
    expect(filterMembers(real, NO_FILTER)).toHaveLength(6);
    expect(filterMembers(real, { ...NO_FILTER, role: "Analist" })).toHaveLength(4);
    expect(filterMembers(real, { ...NO_FILTER, role: "Geliştirici" })).toHaveLength(2);
  });
});

describe("ekip kadrosu", () => {
  it("herkesin unvanı ve görev tanımı var; aynı roldekilerin görev tanımı aynı", () => {
    for (const p of PEOPLE) {
      expect(p.title.length).toBeGreaterThan(3);
      expect(p.duty.length).toBeGreaterThan(20);
    }
    expect(new Set(ANALYSTS.map((p) => p.duty)).size).toBe(1);
    expect(new Set(DEVELOPERS.map((p) => p.duty)).size).toBe(1);
    expect(ANALYSTS[0].duty).not.toBe(DEVELOPERS[0].duty);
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
    const done = ds.tickets.filter((t) => t.transitions.at(-1)!.to === "Done" && t.analyst);
    expect(done.length).toBeGreaterThan(60);
    const ready = ds.tickets.filter((t) => t.transitions.at(-1)!.to === "Ready For Development");
    expect(ready.length).toBeGreaterThanOrEqual(3);
  });
});
