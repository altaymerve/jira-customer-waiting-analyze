import { currentStatus, isOpen } from "./analytics";
import type { HistoryItem } from "./assign";
import type { Durations } from "./durations";
import { median, similarJobStats } from "./similarStats";
import type { Ticket } from "./types";

/**
 * BR-13 İş skoru (zorluk / büyüklük), 0–100. Ağırlıklar ve seviye sınırları bir VARSAYIMDIR.
 * Her bileşen veri setindeki tüm taleplerin dağılımına göre 0–1 arasına çekilir.
 */
export const JOB_SCORE_PARTS = [
  { id: "effort", label: "İş süresi (adam/gün)", weight: 40 },
  { id: "similar", label: "Benzer işlerin tipik toplam süresi", weight: 25 },
  { id: "topics", label: "Teknik konu sayısı", weight: 20 },
  { id: "returns", label: "Benzer işlerde testten geliştirmeye dönüş oranı", weight: 15 },
] as const;
export type PartId = (typeof JOB_SCORE_PARTS)[number]["id"];
export type JobLevel = "Kolay" | "Orta" | "Zor";

/** Skorun bakacağı benzer tamamlanmış iş sayısı */
export const SIMILAR_COUNT = 5;

export interface ScoreInput {
  effortDays: number;
  /** Benzer işlerin açılıştan Done'a tipik süresi (saat); benzer iş yoksa null */
  similarTotalH: number | null;
  topics: number;
  /** Benzer işlerden testten geliştirmeye dönenlerin oranı (0–1); benzer iş yoksa null */
  returnRate: number | null;
}

/** Veri setindeki tüm taleplerin ham değerleri */
export interface ScoreDistribution {
  effort: number[];
  similarTotalH: number[];
  topics: number[];
  returnRate: number[];
}

export interface ScorePart {
  id: PartId;
  label: string;
  /** Ham değer (adam/gün, saat, adet ya da oran) */
  raw: number;
  /** Dağılıma göre 0–1 */
  value: number;
  /** Bu bileşenin getirebileceği en çok puan (eksik bileşen varsa orantılı büyür) */
  max: number;
  /** Getirdiği puan; bileşenlerin toplamı skora eşittir */
  points: number;
}

export interface JobScore {
  total: number;
  level: JobLevel;
  parts: ScorePart[];
}

/** Dağılımdaki yeri, 0–1: kendisinden küçük değerlerin, en büyükten küçük değerlere oranı. En küçük 0, en büyük 1. */
export function normalize(x: number, values: number[]): number {
  if (!values.length) return 0;
  const max = Math.max(...values);
  const underMax = values.filter((v) => v < max).length;
  if (!underMax) return 0;
  return Math.min(1, values.filter((v) => v < x).length / underMax);
}

export const levelOf = (total: number): JobLevel => (total >= 70 ? "Zor" : total >= 40 ? "Orta" : "Kolay");

export function jobScore(input: ScoreInput, dist: ScoreDistribution): JobScore {
  const raw: Record<PartId, number | null> = {
    effort: input.effortDays,
    similar: input.similarTotalH,
    topics: input.topics,
    // Veri setinde hiç geri dönüş yoksa bileşen anlamsızdır: çıkarılır
    returns: dist.returnRate.some((v) => v > 0) ? input.returnRate : null,
  };
  const values: Record<PartId, number[]> = { effort: dist.effort, similar: dist.similarTotalH, topics: dist.topics, returns: dist.returnRate };
  const used = JOB_SCORE_PARTS.filter((p) => raw[p.id] !== null);
  const sum = used.reduce((s, p) => s + p.weight, 0);
  const exact = used.map((p) => {
    const max = (p.weight / sum) * 100;
    const value = normalize(raw[p.id]!, values[p.id]);
    return { part: { id: p.id, label: p.label, raw: raw[p.id]!, value, max }, exact: max * value };
  });
  const total = Math.round(exact.reduce((s, p) => s + p.exact, 0) + 1e-9);
  // Tam sayı puanlar skora tam eşit olsun: kalanı en büyük küsurattan dağıt
  const points = exact.map((p) => Math.floor(p.exact + 1e-9));
  let left = total - points.reduce((a, b) => a + b, 0);
  for (const { i } of exact.map((p, i) => ({ i, frac: p.exact - points[i] })).sort((a, b) => b.frac - a.frac)) {
    if (left <= 0) break;
    points[i] += 1;
    left -= 1;
  }
  return { total, level: levelOf(total), parts: exact.map((p, i) => ({ ...p.part, points: points[i] })) };
}

/** "Bölünmeye aday": Zor bir iş hiçbir kişinin boş kapasitesine (adam/gün) sığmıyorsa. Bölme yapılmaz, yalnızca işaretlenir. */
export const isSplitCandidate = (level: JobLevel, effortDays: number, freeDays: number[]) =>
  level === "Zor" && freeDays.length > 0 && freeDays.every((f) => effortDays > f + 1e-9);

export const hasTestReturn = (t: Ticket) =>
  t.transitions.some((x) => x.to === "In Development" && (x.from === "In Test" || x.from === "Ready For Test"));

export type TicketScore = JobScore & { splitCandidate: boolean; similarKeys: string[] };

/**
 * Tüm taleplerin skoru. Benzer işler: talebin kendisi dışındaki tamamlanmış işlerden en çok benzeyen beşi.
 * Bölünmeye aday yalnızca açık ve geliştiricisi henüz belli olmayan işlerde aranır; boş kapasite = kapasite − devam eden yük.
 */
export function scoreTickets(tickets: Ticket[], durations: Record<string, Durations>, freeDays: number[]): Record<string, TicketScore> {
  const done = tickets.filter((t) => currentStatus(t) === "Done");
  const returned = new Set(done.filter(hasTestReturn).map((t) => t.key));
  const history: HistoryItem[] = done.map((t) => ({
    key: t.key, summary: t.summary, module: t.module, priority: t.priority, customer: t.customer, effortDays: t.effortDays, tags: t.tags, assignee: "",
  }));
  const inputs = tickets.map((t) => {
    const { jobs } = similarJobStats(t, history.filter((h) => h.key !== t.key), durations, SIMILAR_COUNT);
    return {
      t,
      keys: jobs.map((j) => j.item.key),
      input: {
        effortDays: t.effortDays,
        similarTotalH: median(jobs.map((j) => j.durations.totalH)),
        topics: t.tags.length,
        returnRate: jobs.length ? jobs.filter((j) => returned.has(j.item.key)).length / jobs.length : null,
      } satisfies ScoreInput,
    };
  });
  const present = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
  const dist: ScoreDistribution = {
    effort: inputs.map((x) => x.input.effortDays),
    similarTotalH: present(inputs.map((x) => x.input.similarTotalH)),
    topics: inputs.map((x) => x.input.topics),
    returnRate: present(inputs.map((x) => x.input.returnRate)),
  };
  return Object.fromEntries(inputs.map(({ t, input, keys }) => {
    const s = jobScore(input, dist);
    const splitCandidate = isOpen(t) && !t.developer && isSplitCandidate(s.level, t.effortDays, freeDays);
    return [t.key, { ...s, splitCandidate, similarKeys: keys }];
  }));
}
