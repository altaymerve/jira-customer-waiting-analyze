import { Rng } from "./rng";
import type {
  Customer,
  Dataset,
  EdgeCase,
  ModuleName,
  Person,
  Priority,
  StatusName,
  Ticket,
  Transition,
} from "./types";
import { CUSTOMERS, MODULES } from "./types";

/** Tüm analizlerin "şimdi"si. Sabit: aynı veri, aynı sonuç. (17 Kasım 2026, 09:00 TRT) */
export const NOW_MS = Date.parse("2026-11-17T06:00:00Z");
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const START_MS = Date.parse("2026-06-01T06:00:00Z");
const TICKET_COUNT = 240;

type Step = [StatusName, number]; // [durum, o durumda geçen saat]

const SUPPORT_MEDIAN_H: Record<string, number> = {
  "2026-06": 10, "2026-07": 13, "2026-08": 17, "2026-09": 44, "2026-10": 50, "2026-11": 46,
};
const QUEUE_FACTOR: Record<string, number> = {
  "2026-06": 0.5, "2026-07": 0.55, "2026-08": 0.75, "2026-09": 1, "2026-10": 1.1, "2026-11": 1.15,
};
const PRIO_MULT: Record<Priority, number> = { Highest: 0.55, High: 0.75, Medium: 1, Low: 1.4, Lowest: 1.9 };

const ANALYST_DUTY =
  "Gelen talebi anlar, müşteriyle netleştirir ve işin ne kadar süreceğini çıkarır. Testi ve müşteri onayını takip eder.";
const DEVELOPER_DUTY =
  "Analizi biten işi yapar, kontrole ve teste hazırlar; test sonucuna göre düzeltir.";

/**
 * BR-01: dört analist, iki geliştirici. Unvanlar yer tutucudur (gerçek kadro bilinmiyor).
 * Geliştirici kapasitesi (adam/gün, sprint başına) bir varsayımdır: Burak 20, Fatih 14. Dashboard modülünü
 * hiçbir geliştirici yapmıyordu; Burak'a verildi. Analistin kapasitesi gün değil açık iş sayısıdır (sayfadan ayarlanır).
 */
export const PEOPLE: Person[] = [
  { id: "p1", name: "Ayşe K.", fullName: "Ayşe Kaya", role: "Analist", title: "Kıdemli İş Analisti", duty: ANALYST_DUTY, modules: ["Dashboard", "Portal Yönetimi"], capacityDays: 0,
    skills: [{ tag: "grafik", level: 3 }, { tag: "rapor", level: 3 }, { tag: "abone-portalı", level: 2 }, { tag: "arayüz", level: 2 }, { tag: "veri-eksikliği", level: 1 }],
    calendar: [{ from: "2026-11-25", to: "2026-11-27", kind: "izin", label: "Yıllık izin" }] },
  { id: "p2", name: "Burak T.", fullName: "Burak Tekin", role: "Geliştirici", title: "Kıdemli Yazılım Geliştirici", duty: DEVELOPER_DUTY, modules: ["Entegrasyonlar", "Dashboard"], capacityDays: 20,
    skills: [{ tag: "API", level: 3 }, { tag: "EPİAŞ", level: 3 }, { tag: "TEDAŞ", level: 2 }, { tag: "ERP", level: 2 }, { tag: "veritabanı", level: 3 }, { tag: "performans", level: 2 }, { tag: "grafik", level: 2 }],
    calendar: [{ from: "2026-11-23", to: "2026-11-24", kind: "izin", label: "Yıllık izin" }] },
  { id: "p3", name: "Cem D.", fullName: "Cem Demir", role: "Analist", title: "İş Analisti", duty: ANALYST_DUTY, modules: ["Haberleşme Ünitesi Yönetimi"], capacityDays: 0,
    skills: [{ tag: "haberleşme", level: 3 }, { tag: "sayaç", level: 3 }, { tag: "uzaktan-açma-kesme", level: 2 }, { tag: "API", level: 1 }],
    calendar: [{ from: "2026-11-19", to: "2026-11-19", kind: "eğitim", label: "Teknik eğitim" }] },
  { id: "p4", name: "Deniz A.", fullName: "Deniz Aydın", role: "Analist", title: "Kıdemli İş Analisti", duty: ANALYST_DUTY, modules: ["Entegrasyonlar", "Portal Yönetimi"], capacityDays: 0,
    skills: [{ tag: "API", level: 3 }, { tag: "EPİAŞ", level: 3 }, { tag: "TEDAŞ", level: 3 }, { tag: "ERP", level: 2 }, { tag: "yetkilendirme", level: 2 }, { tag: "performans", level: 2 }],
    calendar: [] },
  { id: "p5", name: "Elif S.", fullName: "Elif Şahin", role: "Analist", title: "İş Analisti", duty: ANALYST_DUTY, modules: ["Dashboard", "Haberleşme Ünitesi Yönetimi"], capacityDays: 0,
    skills: [{ tag: "grafik", level: 2 }, { tag: "rapor", level: 2 }, { tag: "veri-eksikliği", level: 3 }, { tag: "sayaç", level: 2 }, { tag: "haberleşme", level: 1 }],
    calendar: [{ from: "2026-11-26", to: "2026-11-27", kind: "izin", label: "Yıllık izin" }] },
  { id: "p6", name: "Fatih M.", fullName: "Fatih Mutlu", role: "Geliştirici", title: "Yazılım Geliştirici", duty: DEVELOPER_DUTY, modules: ["Portal Yönetimi", "Haberleşme Ünitesi Yönetimi"], capacityDays: 14,
    skills: [{ tag: "abone-portalı", level: 3 }, { tag: "yetkilendirme", level: 3 }, { tag: "haberleşme", level: 2 }, { tag: "uzaktan-açma-kesme", level: 2 }, { tag: "arayüz", level: 2 }, { tag: "veritabanı", level: 2 }],
    calendar: [{ from: "2026-11-18", to: "2026-11-19", kind: "eğitim", label: "Mimari eğitimi" }] },
];
export const ANALYSTS = PEOPLE.filter((p) => p.role === "Analist");
export const DEVELOPERS = PEOPLE.filter((p) => p.role === "Geliştirici");

interface Template { s: string; tags: string[] }
const TEMPLATES: Record<ModuleName, Template[]> = {
  Dashboard: [
    { s: "Dashboard'da günlük okuma oranı grafiği yanlış hesaplanıyor", tags: ["grafik", "veritabanı"] },
    { s: "Pano açılış süresi çok uzun, zaman aşımı alınıyor", tags: ["performans", "grafik"] },
    { s: "Dashboard'a bölge bazlı filtre eklenmesi talebi", tags: ["arayüz", "grafik"] },
    { s: "Okunamayan sayaç kartındaki sayılar rapordan farklı", tags: ["sayaç", "rapor"] },
    { s: "Dashboard özet kartlarında dünkü veri görünmüyor", tags: ["veri-eksikliği", "grafik"] },
    { s: "Grafikten Excel'e aktarma butonu çalışmıyor", tags: ["rapor", "arayüz"] },
  ],
  "Haberleşme Ünitesi Yönetimi": [
    { s: "Modem bağlantısı sık sık kopuyor, GPRS veri akışı durmuş", tags: ["haberleşme", "sayaç"] },
    { s: "Haberleşme ünitelerine toplu firmware güncellemesi talebi", tags: ["haberleşme", "API"] },
    { s: "Yeni SIM kart tanımı sisteme yansımıyor", tags: ["haberleşme", "veritabanı"] },
    { s: "Sayaç verileri müşteriye eksik gidiyor", tags: ["sayaç", "veri-eksikliği", "haberleşme"] },
    { s: "Haberleşme ünitesi listesinde filtre çalışmıyor", tags: ["arayüz", "haberleşme"] },
    { s: "Okuma zamanlaması değiştirilemiyor", tags: ["haberleşme", "sayaç"] },
  ],
  "Portal Yönetimi": [
    { s: "Abone portalında fatura dönemi bilgisi hatalı", tags: ["abone-portalı", "veri-eksikliği"] },
    { s: "Kullanıcı rolü eklenince yetki ekranı hata veriyor", tags: ["yetkilendirme", "arayüz"] },
    { s: "Portalda uzaktan açma/kesme butonu pasif görünüyor", tags: ["uzaktan-açma-kesme", "abone-portalı"] },
    { s: "Yeni abone grubu için rapor şablonu talebi", tags: ["rapor", "abone-portalı"] },
    { s: "Portal girişinde şifre sıfırlama maili gitmiyor", tags: ["yetkilendirme", "abone-portalı"] },
    { s: "Portal sayfaları mobilde bozuk görünüyor", tags: ["arayüz", "abone-portalı"] },
  ],
  Entegrasyonlar: [
    { s: "EPİAŞ'a gönderilen sayaç verisinde zaman damgası kayıyor", tags: ["EPİAŞ", "API", "veri-eksikliği"] },
    { s: "TEDAŞ aylık rapor dosyası eksik üretiliyor", tags: ["TEDAŞ", "rapor"] },
    { s: "ERP entegrasyonunda abone numarası eşleşmiyor", tags: ["ERP", "API", "veritabanı"] },
    { s: "EPİAŞ servis cevabı gecikince kayıt tekrar gönderiliyor", tags: ["EPİAŞ", "API", "performans"] },
    { s: "ERP'ye aktarılan endeks değerleri hatalı yuvarlanıyor", tags: ["ERP", "veri-eksikliği"] },
    { s: "TEDAŞ web servisi için yeni alan eklenmesi", tags: ["TEDAŞ", "API"] },
  ],
};

const monthKey = (ms: number) => new Date(ms + 3 * HOUR).toISOString().slice(0, 7);
const roundHalf = (x: number) => Math.round(x * 2) / 2;

/** Hazır olma → canlı akışı (kuyruk, geliştirme, test, müşteri testi, canlı onayı). */
function tail(r: Rng, effort: number, qf: number, backlog = false): Step[] {
  const steps: Step[] = [];
  if (backlog) steps.push(["Backlog", r.logn(90, 0.9) * qf]);
  steps.push(["Ready For Development", r.logn(26, 0.8) * qf]);
  steps.push(["In Development", Math.max(8, effort * 22 * r.range(0.7, 1.5))]);
  steps.push(["Ready For Test", r.logn(16, 0.7)]);
  steps.push(["In Test", r.logn(14, 0.6)]);
  if (r.chance(0.15)) {
    steps.push(["In Development", Math.max(4, effort * 8)], ["Ready For Test", 8], ["In Test", 10]);
  }
  steps.push(["Customer Test", r.logn(30, 0.8) * qf], ["Waiting For Prod", r.logn(14, 0.7)], ["Done", 0]);
  return steps;
}

function simulate(created: number, steps: Step[]): Transition[] {
  const out: Transition[] = [];
  let t = created;
  let prev: StatusName | null = null;
  for (const [status, hours] of steps) {
    if (t > NOW_MS) break;
    out.push({ from: prev, to: status, at: Math.round(t) });
    prev = status;
    t += hours * HOUR;
  }
  return out;
}

function normalSteps(
  r: Rng,
  p: { priority: Priority; effort: number; scoped: boolean; month: string },
): Step[] {
  const qf = QUEUE_FACTOR[p.month] ?? 1;
  const steps: Step[] = [
    ["Waiting for Support", r.logn(SUPPORT_MEDIAN_H[p.month] * PRIO_MULT[p.priority], 0.6)],
    ["In Analyze", r.logn(10, 0.6)],
  ];
  if (r.chance(0.3)) {
    const loops = r.chance(0.25) ? 2 : 1;
    for (let i = 0; i < loops; i++) {
      if (r.chance(0.06)) {
        // Müşteri 14 günü aştı → kayıt kapandı
        steps.push(["Waiting for Customer", 14 * 24 + r.int(1, 60)], ["Cancelled", 0]);
        return steps;
      }
      steps.push(["Waiting for Customer", r.logn(48, 0.9)], ["In Analyze", r.logn(6, 0.5)]);
    }
  }
  if (p.scoped) {
    // Önce satış onayı, sonra müşteri imzası. Rastgele sayı sırası eski haliyle kalır (önce imza süresi), diğer veriler değişmesin.
    const imza = r.logn(40, 0.8), satis = r.logn(90, 0.8);
    steps.push(["Waiting For Power", satis], ["Customer Signature", imza], ["In Analyze", r.logn(8, 0.5)]);
  }
  steps.push(...tail(r, p.effort, qf, r.chance(0.12)));
  return steps;
}

interface EdgeSpec {
  note: string;
  module: ModuleName;
  customer: Customer;
  priority: Priority;
  effort: number;
  scoped?: boolean;
  /** NOW'dan kaç gün önce açıldı */
  ageDays: number;
  steps: (r: Rng) => Step[];
  /** Açık talepte "müşteri beklemesinin kaçıncı saatindeyiz" için ön bölüm uzunluğundan hesaplanır */
}

function edgeSpecs(): EdgeSpec[] {
  /** Müşteri beklemesine N saat kala NOW olsun: oluşturma = NOW - (14 + N) saat. */
  const openWait = (hours: number, status: StatusName = "Waiting for Customer"): Pick<EdgeSpec, "ageDays" | "steps"> => ({
    ageDays: (14 + hours) / 24,
    steps: () => [["Waiting for Support", 8], ["In Analyze", 6], [status, 99999]],
  });
  return [
    {
      note: "Müşteri tam 14. günde (336 sa) dönüyor; kayıt kapanmıyor, devam ediyor",
      module: "Dashboard", customer: "EDAŞ-A", priority: "Medium", effort: 2, ageDays: 70,
      steps: (r) => [["Waiting for Support", 20], ["In Analyze", 6], ["Waiting for Customer", 336], ["In Analyze", 4], ...tail(r, 2, 1)],
    },
    {
      note: "Müşteri 14 gün + 1 saatte dönüyor: kayıt çoktan iptal edilmiş (Cancelled)",
      module: "Portal Yönetimi", customer: "EDAŞ-B", priority: "Low", effort: 1.5, ageDays: 60,
      steps: () => [["Waiting for Support", 30], ["In Analyze", 5], ["Waiting for Customer", 337], ["Cancelled", 0]],
    },
    {
      note: "Highest öncelikli talep destekte 120 saat bekliyor (öncelik sırası bozulmuş)",
      module: "Entegrasyonlar", customer: "EDAŞ-C", priority: "Highest", effort: 3, ageDays: 40,
      steps: (r) => [["Waiting for Support", 120], ["In Analyze", 8], ...tail(r, 3, 1)],
    },
    {
      note: "Test sonrası iki kez geliştirmeye geri dönüyor (yeniden açılma)",
      module: "Haberleşme Ünitesi Yönetimi", customer: "EDAŞ-D", priority: "High", effort: 4, ageDays: 75,
      steps: () => [
        ["Waiting for Support", 12], ["In Analyze", 9], ["Ready For Development", 20], ["In Development", 100],
        ["Ready For Test", 6], ["In Test", 10], ["In Development", 24], ["Ready For Test", 4], ["In Test", 8],
        ["In Development", 16], ["Ready For Test", 4], ["In Test", 6], ["Customer Test", 50], ["Waiting For Prod", 20], ["Done", 0],
      ],
    },
    {
      note: "Satış onayında (Waiting For Power) 25 gün bekliyor",
      module: "Entegrasyonlar", customer: "EDAŞ-E", priority: "Medium", effort: 15, scoped: true, ageDays: 80,
      steps: (r) => [["Waiting for Support", 18], ["In Analyze", 14], ["Waiting For Power", 600], ["Customer Signature", 48], ["In Analyze", 6], ...tail(r, 15, 1)],
    },
    {
      note: "Analiz ile müşteri arasında 3 kez gidip geliyor",
      module: "Dashboard", customer: "EDAŞ-B", priority: "Medium", effort: 2.5, ageDays: 65,
      steps: (r) => [
        ["Waiting for Support", 22], ["In Analyze", 5], ["Waiting for Customer", 40], ["In Analyze", 3], ["Waiting for Customer", 55],
        ["In Analyze", 4], ["Waiting for Customer", 30], ["In Analyze", 2], ...tail(r, 2.5, 1),
      ],
    },
    { note: "Açık talep: müşteri beklemesinin 6,9. günü (7. gün hatırlatmasından hemen önce)", module: "Portal Yönetimi", customer: "EDAŞ-A", priority: "Medium", effort: 2, ...openWait(6.9 * 24) },
    { note: "Açık talep: müşteri beklemesinin tam 7. günü (ilk hatırlatma sınırı)", module: "Haberleşme Ünitesi Yönetimi", customer: "EDAŞ-C", priority: "High", effort: 2, ...openWait(7 * 24) },
    { note: "Açık talep: müşteri beklemesinin tam 10. günü (ikinci hatırlatma sınırı)", module: "Dashboard", customer: "EDAŞ-D", priority: "Medium", effort: 1, ...openWait(10 * 24) },
    { note: "Açık talep: müşteri beklemesinin 13,9. günü (kapanışa 2 saat kala)", module: "Entegrasyonlar", customer: "EDAŞ-E", priority: "High", effort: 3, ...openWait(13.9 * 24) },
    { note: "Açık talep: müşteri efor onayında (Customer Signature) 9. gün", module: "Entegrasyonlar", customer: "EDAŞ-A", priority: "Medium", effort: 12, scoped: true, ...openWait(9 * 24, "Customer Signature") },
    { note: "Açık talep: müşteri testinde (Customer Test) 12. gün", module: "Portal Yönetimi", customer: "EDAŞ-B", priority: "Low", effort: 2, ageDays: (112 + 288) / 24,
      steps: () => [["Waiting for Support", 20], ["In Analyze", 8], ["Ready For Development", 20], ["In Development", 50], ["Ready For Test", 6], ["In Test", 8], ["Customer Test", 99999]] },
    {
      note: "Analiz 0 saat sürüyor (aynı anda geçiş), doğrudan geliştirmeye gidiyor",
      module: "Dashboard", customer: "EDAŞ-C", priority: "Low", effort: 0.5, ageDays: 55,
      steps: (r) => [["Waiting for Support", 3], ["In Analyze", 0], ...tail(r, 0.5, 1)],
    },
    {
      note: "Backlog'dayken iptal ediliyor",
      module: "Haberleşme Ünitesi Yönetimi", customer: "EDAŞ-E", priority: "Lowest", effort: 6, ageDays: 100,
      steps: () => [["Waiting for Support", 40], ["In Analyze", 12], ["Backlog", 400], ["Cancelled", 0]],
    },
  ];
}

export function generateDataset(seed = 20261117): Dataset {
  const r = new Rng(seed);
  interface Raw { t: Omit<Ticket, "key">; edgeNote?: string }
  const raws: Raw[] = [];

  // Geliştirici: yalnızca geliştirmeye ulaşan taleplerde; havuz yalnızca geliştiriciler (BR-01).
  // Rastgele sayı tüketimi önceki sürümle aynı (chance + pick), böylece tarihler ve durumlar değişmez.
  const assign = (module: ModuleName, transitions: Transition[]): string | null => {
    if (!transitions.some((x) => x.to === "In Development")) return null;
    const experts = DEVELOPERS.filter((p) => p.modules.includes(module));
    const pool = r.chance(0.75) && experts.length ? experts : DEVELOPERS;
    return r.pick(pool).name;
  };

  for (let i = 0; i < TICKET_COUNT; i++) {
    // Talep hacmi zamanla artıyor: yakın tarihler biraz daha yoğun.
    let ms = START_MS + (NOW_MS - 6 * HOUR - START_MS) * Math.pow(r.next(), 0.75);
    const dow = new Date(ms + 3 * HOUR).getUTCDay();
    if (dow === 6) ms -= DAY;
    if (dow === 0) ms -= 2 * DAY;
    const dayStart = Math.floor((ms + 3 * HOUR) / DAY) * DAY - 3 * HOUR;
    const created = Math.min(dayStart + r.int(8, 17) * HOUR + r.int(0, 59) * 60_000, NOW_MS - HOUR);

    const mod = r.weighted<ModuleName>([[MODULES[0], 30], [MODULES[1], 28], [MODULES[2], 24], [MODULES[3], 18]]);
    const tpl = r.pick(TEMPLATES[mod]);
    const priority = r.weighted<Priority>([["Highest", 6], ["High", 18], ["Medium", 50], ["Low", 20], ["Lowest", 6]]);
    const effort = Math.min(30, Math.max(0.5, roundHalf(r.logn(2, 0.9))));
    // "Ek geliştirme mi?" için yazılı eşik yok: büyük işlerin çoğu kapsamlı sayılır ama tutarsızlık var.
    const scoped = effort >= 8 ? r.chance(0.85) : r.chance(0.08);
    const transitions = simulate(created, normalSteps(r, { priority, effort, scoped, month: monthKey(created) }));
    raws.push({
      t: {
        summary: tpl.s, module: mod, customer: r.pick(CUSTOMERS), priority, effortDays: effort, scoped,
        tags: tpl.tags, created, analyst: null, developer: assign(mod, transitions), transitions,
      },
    });
  }

  // Sprint havuzu: analizi bitmiş, sprint başlayana kadar bekleyen işler (Backlog / Ready For Development).
  for (let i = 0; i < 10; i++) {
    const created = Math.round(NOW_MS - r.range(5, 16) * DAY);
    const mod = r.pick(MODULES);
    const tpl = r.pick(TEMPLATES[mod]);
    const effort = Math.min(6, Math.max(0.5, roundHalf(r.logn(2, 0.6))));
    const transitions = simulate(created, [
      ["Waiting for Support", r.logn(30, 0.5)],
      ["In Analyze", r.logn(12, 0.5)],
      [i % 3 === 0 ? "Backlog" : "Ready For Development", 99999],
    ]);
    raws.push({
      t: {
        summary: tpl.s, module: mod, customer: r.pick(CUSTOMERS),
        priority: r.weighted<Priority>([["Highest", 8], ["High", 25], ["Medium", 47], ["Low", 15], ["Lowest", 5]]),
        effortDays: effort, scoped: false, tags: tpl.tags, created, analyst: null, developer: null, transitions,
      },
    });
  }

  for (const e of edgeSpecs()) {
    const created = Math.round(NOW_MS - e.ageDays * DAY);
    const tpl = r.pick(TEMPLATES[e.module]);
    const transitions = simulate(created, e.steps(r));
    raws.push({
      edgeNote: e.note,
      t: {
        summary: tpl.s, module: e.module, customer: e.customer, priority: e.priority, effortDays: e.effort,
        scoped: e.scoped ?? false, tags: tpl.tags, created, analyst: null, developer: assign(e.module, transitions), transitions,
      },
    });
  }

  raws.sort((a, b) => a.t.created - b.t.created);
  const edgeCases: EdgeCase[] = [];
  // Analist: ana rastgele akıştan AYRI bir akışla atanır; böylece diğer veriler değişmez. Henüz kimsenin üstlenmediği
  // (Waiting for Support) talep analist havuzundadır: analist boş kalır, otomatik atama onu doldurur.
  const ar = new Rng(seed + 7919);
  const tickets = raws.map((raw, i) => {
    const key = `MDM-${1001 + i}`;
    if (raw.edgeNote) edgeCases.push({ key, note: raw.edgeNote });
    const experts = ANALYSTS.filter((p) => p.modules.includes(raw.t.module));
    const pool = ar.chance(0.75) && experts.length ? experts : ANALYSTS;
    const picked = ar.pick(pool).name; // akış her talepte aynı sayıda sayı tüketsin
    const inPool = raw.t.transitions[raw.t.transitions.length - 1].to === "Waiting for Support";
    return { key, ...raw.t, analyst: inPool ? null : picked };
  });

  return { nowMs: NOW_MS, tickets, people: PEOPLE, edgeCases };
}

