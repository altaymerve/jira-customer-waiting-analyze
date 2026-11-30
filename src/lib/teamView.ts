import { fold } from "./assign";
import type { AgendaDay } from "./calendar";
import type { Role } from "./types";

/** Ekip sayfasındaki bir kişi: sunucuda hesaplanır, istemci bileşenine düz veri olarak gider. */
export interface TeamMember {
  id: string;
  name: string;
  title: string;
  role: Role;
  duty: string;
  modules: string[];
  /** Açık yük: analist için iş sayısı, geliştirici için adam/gün */
  load: number;
  /** Yükün karşılaştırıldığı kapasite (aynı birimde) */
  capacity: number;
  unit: "iş" | "adam/gün";
  /** Tamamladığı iş sayısı */
  done: number;
  /** Tipik süre (saat): analist için analiz, geliştirici için geliştirme; veri yoksa null */
  medianHours: number | null;
  medianLabel: string;
  /** Hız puanı 0–100 (50 = ekiple aynı); veri yoksa null */
  speed: number | null;
  /** Teknik beceriler (sahte veride yer tutucu) */
  skills?: { tag: string; level: 1 | 2 | 3 }[];
  /** Önümüzdeki iş günlerinin takvimi */
  agenda?: AgendaDay[];
  /** Takvimin tek cümlelik özeti */
  availability?: string;
}

/** Doluluk = şu an üzerindeki iş / rahatça taşıyabileceği. Eşikler: %50'nin altı müsait, %100'e kadar dolu, üstü aşırı yüklü. */
export type Density = "musait" | "dolu" | "asiri";
export const DENSITY_LABEL: Record<Density, string> = { musait: "Müsait", dolu: "Dolu", asiri: "Aşırı Yüklü" };

export function ratioOf(m: Pick<TeamMember, "load" | "capacity">): number {
  return m.capacity > 0 ? m.load / m.capacity : m.load > 0 ? Infinity : 0;
}

const fmt = (x: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(x);

/**
 * Kartın altındaki düz cümle: kişi ne kadar taşıyabilir, şu an ne kadar var, fark ne?
 * Analist: "Aynı anda rahatça 1,8 iş taşıyabilir; 5,2 iş fazla var." Geliştirici sprint kapasitesi üzerinden anlatılır.
 */
export function loadSentence(m: Pick<TeamMember, "load" | "capacity" | "unit">): string {
  const diff = m.load - m.capacity;
  const base = m.unit === "iş" ? `Aynı anda rahatça ${fmt(m.capacity)} iş taşıyabilir` : `Sprintte ${fmt(m.capacity)} adam/gün iş alabilir`;
  if (diff > 1e-9) return `${base}; ${fmt(diff)} ${m.unit} fazla var.`;
  return `${base}; ${fmt(-diff)} ${m.unit} daha alabilir.`;
}

export function densityOf(ratio: number): Density {
  return ratio > 1 ? "asiri" : ratio >= 0.5 ? "dolu" : "musait";
}

export interface TeamFilter {
  /** İsim, unvan ya da modül içinde arar (Türkçe karakterden bağımsız) */
  q: string;
  role: Role | "hepsi";
  density: Density | "hepsi";
  /** Boşsa tüm modüller */
  module: string;
}

export const NO_FILTER: TeamFilter = { q: "", role: "hepsi", density: "hepsi", module: "" };

export function filterMembers(ms: TeamMember[], f: TeamFilter): TeamMember[] {
  const q = fold(f.q).trim();
  return ms.filter(
    (m) =>
      (f.role === "hepsi" || m.role === f.role) &&
      (f.density === "hepsi" || densityOf(ratioOf(m)) === f.density) &&
      (!f.module || m.modules.includes(f.module)) &&
      (!q || fold(`${m.name} ${m.title} ${m.modules.join(" ")}`).includes(q)),
  );
}

export type TeamSort = "rol" | "isim" | "puan" | "yogun" | "musait" | "tamam";
export const TEAM_SORTS: { id: TeamSort; label: string }[] = [
  { id: "rol", label: "Rol ve isim" },
  { id: "isim", label: "İsim (A → Z)" },
  { id: "puan", label: "Hız puanı (yüksek önce)" },
  { id: "yogun", label: "Doluluk (en dolu önce)" },
  { id: "musait", label: "Doluluk (en boş önce)" },
  { id: "tamam", label: "Bitirdiği iş (çok önce)" },
];

const byName = (a: TeamMember, b: TeamMember) => a.name.localeCompare(b.name, "tr");

/** Sıralar; eşitlikte isim belirler (sonuç her zaman kararlıdır). Hız puanı olmayanlar sona gider. Girdiyi değiştirmez. */
export function sortMembers(ms: TeamMember[], by: TeamSort): TeamMember[] {
  const cmp: Record<TeamSort, (a: TeamMember, b: TeamMember) => number> = {
    rol: (a, b) => (a.role === b.role ? 0 : a.role === "Analist" ? -1 : 1),
    isim: () => 0,
    puan: (a, b) => (b.speed ?? -1) - (a.speed ?? -1),
    yogun: (a, b) => ratioOf(b) - ratioOf(a),
    musait: (a, b) => ratioOf(a) - ratioOf(b),
    tamam: (a, b) => b.done - a.done,
  };
  return [...ms].sort((a, b) => cmp[by](a, b) || byName(a, b));
}
