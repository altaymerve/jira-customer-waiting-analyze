import type { Customer, ModuleName, Person, Priority, Skill } from "./types";

/** Türkçe karakterleri sadeleştirip küçük harfe çevirir (eşleştirme için). */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g")
    .replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c");

/** Anahtar kelime → teknik etiket. Kelimeler sadeleştirilmiş biçimde yazılır. */
const TAG_KEYWORDS: [string, string[]][] = [
  ["veri-eksikliği", ["eksik", "okunmuyor", "gelmiyor", "gorunmuyor", "kayiyor", "bos gel"]],
  ["rapor", ["rapor", "excel", "pdf", "sablon"]],
  ["EPİAŞ", ["epias"]],
  ["TEDAŞ", ["tedas"]],
  ["ERP", ["erp", "sap "]],
  ["yetkilendirme", ["yetki", "rol", "giris", "sifre", "kullanici"]],
  ["performans", ["yavas", "performans", "zaman asimi", "timeout", "uzun suruyor", "gecikme", "gecikince"]],
  ["API", ["api", "servis", "entegrasyon", "webservis", "web servis"]],
  ["uzaktan-açma-kesme", ["acma/kesme", "uzaktan ac", "kesme", "role"]],
  ["abone-portalı", ["abone", "portal"]],
  ["haberleşme", ["haberlesme", "modem", "gprs", "sim ", "firmware", "baglanti"]],
  ["sayaç", ["sayac", "endeks", "okuma"]],
  ["grafik", ["dashboard", "grafik", "pano", "kart"]],
  ["veritabanı", ["sql", "veritabani", "sorgu", "kayit", "eslesmiyor", "yuvarlan"]],
  ["arayüz", ["arayuz", "ekran", "buton", "liste", "filtre", "mobil", "sayfa"]],
];

export function detectTags(text: string): string[] {
  const f = fold(text) + " ";
  return TAG_KEYWORDS.filter(([, kws]) => kws.some((k) => f.includes(k))).map(([tag]) => tag);
}

const STOP = new Set(["icin", "ile", "olan", "gibi", "daha", "cok", "bir", "veya", "ama", "talebi", "talep"]);
function tokens(text: string): Set<string> {
  return new Set(
    fold(text)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 5)), // kaba kök: ek farklarını yutar
  );
}

function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

export interface Query {
  summary: string;
  module: ModuleName;
  priority: Priority;
  customer: Customer;
  effortDays: number;
  tags: string[];
}

export interface HistoryItem {
  key: string;
  summary: string;
  module: ModuleName;
  priority: Priority;
  customer: Customer;
  effortDays: number;
  tags: string[];
  assignee: string;
}

export const WEIGHTS = { module: 0.35, tags: 0.25, text: 0.15, effort: 0.15, customer: 0.1 } as const;
export type Parts = Record<keyof typeof WEIGHTS, number>;

export function similarity(q: Query, h: HistoryItem): { total: number; parts: Parts } {
  const parts: Parts = {
    module: q.module === h.module ? 1 : 0,
    tags: jaccard(new Set(q.tags), new Set(h.tags)),
    text: jaccard(tokens(q.summary), tokens(h.summary)),
    effort: 1 - Math.abs(q.effortDays - h.effortDays) / Math.max(q.effortDays, h.effortDays, 0.5),
    customer: q.customer === h.customer ? 1 : 0,
  };
  const total = (Object.keys(WEIGHTS) as (keyof Parts)[]).reduce((s, k) => s + WEIGHTS[k] * parts[k], 0);
  return { total, parts };
}

export interface Match { item: HistoryItem; total: number; parts: Parts }

/** Talebin teknik etiketlerine karşı kişinin becerisi. */
export interface SkillFit {
  /** 0–1: etiketlerin ortalaması; eşleşen etiket seviye/3 puan getirir, eşleşmeyen 0 */
  score: number;
  matched: { tag: string; level: 1 | 2 | 3 }[];
  missing: string[];
}

/** Uyumun beceri payı: geçmiş işlerden gelen uyum %70, teknik beceri eşleşmesi %30 (talepte etiket ve kişide beceri varsa). */
export const SKILL_WEIGHT = 0.3;

/** Talebin etiketlerine göre beceri uyumu. Talepte etiket ya da kişide beceri tanımı yoksa null (uyum yalnızca geçmişten hesaplanır). */
export function skillFit(tags: string[], skills: Skill[] | undefined): SkillFit | null {
  if (!tags.length || !skills?.length) return null;
  const matched: SkillFit["matched"] = [];
  const missing: string[] = [];
  for (const tag of tags) {
    const sk = skills.find((x) => x.tag === tag);
    if (sk) matched.push({ tag, level: sk.level }); else missing.push(tag);
  }
  const score = matched.reduce((sum, m) => sum + m.level / 3, 0) / tags.length;
  return { score, matched, missing };
}
export interface Ranked {
  person: Person;
  /** 0–100 */
  score: number;
  /** uyum, 0–1: geçmiş benzer işler ile (varsa) teknik beceri eşleşmesinin birleşimi */
  fit: number;
  /** yalnızca geçmiş benzer işlerden gelen uyum, 0–1 */
  historyFit: number;
  /** teknik beceri eşleşmesi; talepte etiket ya da kişide beceri yoksa null */
  skill: SkillFit | null;
  /** takvim çarpanı, 0–1 (1 = pencerenin tamamı müsait); kapasite bununla çarpılır */
  factor: number;
  /** müsaitlik, 0–1 */
  availability: number;
  /** Kişinin mevcut yükü: geliştirici için adam/gün, analist için açık iş sayısı */
  load: number;
  /** Yükün karşılaştırıldığı kapasite (aynı birimde) */
  capacity: number;
  experience: number;
  matches: Match[];
}

const TOP_K = 3;
/**
 * Varsayılan puan ağırlıkları (BR-05: iş yükü dengesi deneyimden daha önemli).
 * Atama sayfasında kaydırma çubuğuyla değiştirilebilir; Sprint Planı her zaman bunları kullanır.
 */
export const SCORE_FORMULA = { fit: 0.4, availability: 0.6 } as const;

/**
 * Her kişi için: kendi tamamladığı işlerden talebe en çok benzeyen 3 tanesinin ortalaması (uyum),
 * az deneyimliyse hafifçe düşürülür; üzerine mevcut yük/kapasite (müsaitlik) eklenir.
 * `fitWeight` uyumun ağırlığıdır (0–1); müsaitlik ağırlığı `1 − fitWeight` olur.
 * `capacity` verilirse herkes için bu kapasite kullanılır (analist: açık iş sayısı); verilmezse `person.capacityDays`
 * (geliştirici: adam/gün). Kapasite 0 veya daha azsa müsaitlik 0 sayılır.
 * `extra.factors` kişi adına göre takvim çarpanıdır (izinli günler kapasiteyi düşürür); `extra.skillWeight` uyumdaki beceri payıdır.
 */
export function rankAssignees(
  q: Query,
  history: HistoryItem[],
  people: Person[],
  loads: Record<string, number>,
  fitWeight: number = SCORE_FORMULA.fit,
  capacity?: number,
  extra: { factors?: Record<string, number>; skillWeight?: number } = {},
): Ranked[] {
  return people
    .map((person) => {
      const mine = history
        .filter((h) => h.assignee === person.name)
        .map((item) => ({ item, ...similarity(q, item) }))
        .sort((a, b) => b.total - a.total);
      const top = mine.slice(0, TOP_K);
      const avg = top.length ? top.reduce((s, m) => s + m.total, 0) / top.length : 0;
      const historyFit = avg * (0.7 + 0.3 * Math.min(1, mine.length / TOP_K));
      const skill = skillFit(q.tags, person.skills);
      const sw = skill ? (extra.skillWeight ?? SKILL_WEIGHT) : 0;
      const fit = (1 - sw) * historyFit + sw * (skill?.score ?? 0);
      const load = loads[person.name] ?? 0;
      const factor = extra.factors?.[person.name] ?? 1;
      const cap = (capacity ?? person.capacityDays) * factor;
      const availability = cap > 0 ? Math.max(0, 1 - load / cap) : 0;
      const score = 100 * (fitWeight * fit + (1 - fitWeight) * availability);
      return { person, score, fit, historyFit, skill, factor, availability, load, capacity: cap, experience: mine.length, matches: top };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Puanın ekranda gösterilecek dökümü (hesaplamayı değiştirmez, yalnızca görünür kılar).
 * `total` yuvarlanmış puandır; `fit` yuvarlanmış uyum katkısıdır; `availability` ise farktır
 * (total − fit). Böylece fit + availability her zaman total'e eşittir.
 */
export function scoreBreakdown(
  r: Pick<Ranked, "score" | "fit">,
  fitWeight: number = SCORE_FORMULA.fit,
): { total: number; fit: number; availability: number } {
  const total = Math.round(r.score);
  const fit = Math.min(total, Math.round(100 * fitWeight * r.fit));
  return { total, fit, availability: total - fit };
}

/** Bir talebi benzerlik/atama sorgusuna çevirir. */
export const toQuery = (t: {
  summary: string; module: ModuleName; priority: Priority; customer: Customer; effortDays: number; tags: string[];
}): Query => ({
  summary: t.summary, module: t.module, priority: t.priority, customer: t.customer, effortDays: t.effortDays, tags: t.tags,
});

/**
 * Analistin yeni bir iş alabilmesine kadar tahmini gün sayısı (tam gün, yukarı yuvarlanır).
 * Yeni iş için yer: yük + 1 ≤ kapasite. Fazlalık, analistin günlük kapanış hızıyla (λ) erir.
 * 0 = şimdi uygun. λ ≤ 0 ise hiç boşalmaz (Infinity). Hız sabit varsayılır; bu bir tahmindir.
 */
export function daysUntilAvailable(load: number, capacity: number, lambdaPerDay: number): number {
  const need = load + 1 - capacity;
  if (need <= 0) return 0;
  if (lambdaPerDay <= 0) return Infinity;
  // 1e-9: kayan nokta artığı (ör. 1 + 1 − 1,7 = 0,30000000000000004) tam günü bir gün fazla göstermesin.
  return Math.ceil(need / lambdaPerDay - 1e-9);
}

/** `nowMs`'den `days` gün sonrası (epoch ms). */
export const availableAt = (nowMs: number, days: number) => nowMs + days * 86_400_000;

/** En benzer 5 geçmiş işin efor tipik değeri (adam/gün). */
export function estimateEffort(q: Query, history: HistoryItem[]): number | null {
  const top = history
    .map((h) => ({ h, s: similarity({ ...q, effortDays: 0 }, h).total }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map((x) => x.h.effortDays)
    .sort((a, b) => a - b);
  if (!top.length) return null;
  return top[Math.floor(top.length / 2)];
}
