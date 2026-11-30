import { similarity, type HistoryItem, type Query } from "./assign";
import type { Durations } from "./durations";

/** Bu dosya istemciye de gider: generate/analytics içe aktarmaz. */
export type Metric = keyof Durations;
export const METRICS: { id: Metric; label: string }[] = [
  { id: "firstResponseH", label: "İlk dönüş" },
  { id: "analysisH", label: "Analiz" },
  { id: "devH", label: "Geliştirme" },
  { id: "testH", label: "Test" },
  { id: "totalH", label: "Done'a kadar toplam" },
];

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface SimilarJob {
  item: HistoryItem;
  /** benzerlik 0–1 */
  total: number;
  durations: Durations;
}

export interface SimilarStats {
  jobs: SimilarJob[];
  /** Her aşama için benzer işlerin ortanca süresi (saat); iş yoksa null */
  medians: Record<Metric, number | null>;
}

/** Talebe en çok benzeyen k tamamlanmış iş (süresi bilinenler) ve aşama başına ortanca süre. */
export function similarJobStats(
  q: Query, history: HistoryItem[], durations: Record<string, Durations>, k = 5,
): SimilarStats {
  const jobs: SimilarJob[] = history
    .filter((h) => durations[h.key])
    .map((item) => ({ item, total: similarity(q, item).total, durations: durations[item.key] }))
    .sort((a, b) => b.total - a.total || a.item.key.localeCompare(b.item.key))
    .slice(0, k);
  const med = (m: Metric) => median(jobs.map((j) => j.durations[m]));
  return {
    jobs,
    medians: {
      firstResponseH: med("firstResponseH"), analysisH: med("analysisH"), devH: med("devH"), testH: med("testH"), totalH: med("totalH"),
    },
  };
}

/**
 * Hız puanı (0–100): kişinin benzer işlerdeki ortanca süresi, referans ortancayla kıyaslanır.
 * r = referans / kişi. 50 = referansla aynı hız; r büyüdükçe (kişi daha hızlı) 100'e, küçüldükçe 0'a yaklaşır.
 * puan = 100 × r / (1 + r). Süre bilgisi yoksa ya da bir ortanca 0'sa null.
 */
export function speedScore(personHours: number[], referenceHours: number[]): number | null {
  const p = median(personHours);
  const b = median(referenceHours);
  if (p === null || b === null || p <= 0 || b <= 0) return null;
  const r = b / p;
  return (100 * r) / (1 + r);
}
