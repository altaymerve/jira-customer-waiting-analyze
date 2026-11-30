import { PRIORITIES, type Priority } from "./types";

/** Hatırlatma aşamaları (reminders.ts ile aynı) ve görünümleri. İstemci bileşeninde de kullanılabilsin diye ayrı dosyada. */
export type ReminderStage = "yeni" | "d7" | "d10" | "kapanis";
type Tone = "ok" | "warn" | "serious" | "critical";

export const STAGE: Record<ReminderStage, { tone: Tone; text: string; color: string }> = {
  yeni: { tone: "ok", text: "Süre Var", color: "var(--primary)" },
  d7: { tone: "warn", text: "1. Hatırlatma (7. Gün)", color: "var(--st-warn)" },
  d10: { tone: "serious", text: "2. Hatırlatma (10. Gün)", color: "var(--st-serious)" },
  kapanis: { tone: "critical", text: "Son Gün / Kapanış", color: "var(--st-critical)" },
};
export const STAGE_ORDER: ReminderStage[] = ["yeni", "d7", "d10", "kapanis"];

/** Takip listesinin bir satırı: sunucuda hesaplanır, istemciye düz veri olarak gider. */
export interface ReminderRow {
  key: string;
  customer: string;
  priority: Priority;
  summary: string;
  statusTr: string;
  enteredLabel: string;
  nextLabel: string | null;
  daysWaiting: number;
  daysLeft: number;
  stage: ReminderStage;
  /** Zamanı gelmiş hatırlatma günleri */
  due: number[];
  draftDay: number;
  mailSubject: string;
  mailBody: string;
}

export type SortKey = "kalan" | "bekleme" | "oncelik" | "musteri";
export const SORTS: { id: SortKey; label: string }[] = [
  { id: "kalan", label: "Kapanışa kalan (az önce)" },
  { id: "bekleme", label: "Bekleme süresi (uzun önce)" },
  { id: "oncelik", label: "Öncelik (yüksek önce)" },
  { id: "musteri", label: "Müşteri (A → Z)" },
];

/** Sıralar; eşitlikte kapanışa kalan az olan, sonra talep numarası belirler (sonuç her zaman kararlıdır). */
export function sortRows(rows: ReminderRow[], by: SortKey): ReminderRow[] {
  const cmp: Record<SortKey, (a: ReminderRow, b: ReminderRow) => number> = {
    kalan: (a, b) => a.daysLeft - b.daysLeft,
    bekleme: (a, b) => b.daysWaiting - a.daysWaiting,
    oncelik: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
    musteri: (a, b) => a.customer.localeCompare(b.customer, "tr"),
  };
  return [...rows].sort((a, b) => cmp[by](a, b) || a.daysLeft - b.daysLeft || a.key.localeCompare(b.key));
}

export const filterRows = (rows: ReminderRow[], stage: ReminderStage | "hepsi") =>
  stage === "hepsi" ? rows : rows.filter((r) => r.stage === stage);
