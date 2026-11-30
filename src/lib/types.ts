export const PRIORITIES = ["Highest", "High", "Medium", "Low", "Lowest"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const MODULES = [
  "Dashboard",
  "Haberleşme Ünitesi Yönetimi",
  "Portal Yönetimi",
  "Entegrasyonlar",
] as const;
export type ModuleName = (typeof MODULES)[number];

export const CUSTOMERS = ["EDAŞ-A", "EDAŞ-B", "EDAŞ-C", "EDAŞ-D", "EDAŞ-E"] as const;
export type Customer = (typeof CUSTOMERS)[number];

export type StatusName =
  | "Waiting for Support"
  | "In Analyze"
  | "Waiting for Customer"
  | "Customer Signature"
  | "Waiting For Power"
  | "Backlog"
  | "Ready For Development"
  | "In Development"
  | "Ready For Test"
  | "In Test"
  | "Customer Test"
  | "Waiting For Prod"
  | "Done"
  | "Cancelled";

export interface Transition {
  from: StatusName | null;
  to: StatusName;
  /** epoch ms */
  at: number;
}

export interface Ticket {
  key: string;
  summary: string;
  module: ModuleName;
  customer: Customer;
  priority: Priority;
  /** adam/gün */
  effortDays: number;
  /** "kapsamlı iş" mi? (ücret teklifi gerektirir) */
  scoped: boolean;
  tags: string[];
  /** epoch ms */
  created: number;
  /**
   * Talebi analiz eden analist (BR-01). Analist havuzundaki talepte (henüz kimse üstlenmemiş, durum
   * "Waiting for Support") boştur; otomatik atama bu alanı doldurur.
   */
  analyst: string | null;
  /** Geliştirmeyi yapan geliştirici (BR-01). Yalnızca "In Development"a ulaşmış taleplerde vardır. */
  developer: string | null;
  transitions: Transition[];
}

/** BR-01: ekip iki role ayrılır. */
export type Role = "Analist" | "Geliştirici";

/** Teknik beceri: talepten çıkarılan etiketle (`detectTags`) aynı adı taşır. Seviye: 1 temel, 2 iyi, 3 uzman. */
export interface Skill {
  tag: string;
  level: 1 | 2 | 3;
}

/** Takvimde müsait olmayan günler (iş günü sayılır): izin, toplantı ya da eğitim. Tarihler `YYYY-MM-DD`, uçlar dahil. */
export interface TimeOff {
  from: string;
  to: string;
  kind: "izin" | "toplantı" | "eğitim";
  label: string;
}

export interface Person {
  id: string;
  /** Kısa ad ("Burak T."): kimlik olarak her yerde bu kullanılır. */
  name: string;
  /** Tam ad (ad soyad): geniş yerlerde gösterilir. Soyadlar sahte veride YER TUTUCUDUR. */
  fullName: string;
  role: Role;
  /** Unvan. Sahte veride YER TUTUCUDUR; gerçek kadroyla değiştirilmelidir. */
  title: string;
  /** Kısa görev tanımı: bu kişi ne iş yapar? */
  duty: string;
  modules: ModuleName[];
  /**
   * Geliştirici: sprint başına adam/gün kapasite.
   * Analist: kullanılmaz (0). Analist kapasitesi açık iş sayısıyla ölçülür ve Atama Önerisi sayfasından ayarlanır.
   */
  capacityDays: number;
  /** Geliştirici: takvim düşülmeden önceki sprint kapasitesi (adam/gün). `capacityDays` takvime göre azalmış halidir. */
  baseCapacityDays?: number;
  /** Teknik beceriler (sahte veride YER TUTUCU). Yoksa uyum yalnızca geçmiş işlerden hesaplanır. */
  skills?: Skill[];
  /** Müsait olmayan günler (sahte veride YER TUTUCU). Yoksa kişi her gün müsait sayılır. */
  calendar?: TimeOff[];
}

export interface EdgeCase {
  key: string;
  note: string;
}

export interface Dataset {
  nowMs: number;
  tickets: Ticket[];
  people: Person[];
  edgeCases: EdgeCase[];
}
