import type { Match, Query, Ranked } from "./assign";
import { SKILL_WEIGHT } from "./assign";
import { agenda, nextFreeDay, offDays, availabilitySentence, SPRINT_DAYS, type AgendaDay } from "./calendar";

/**
 * "Neden Bu Kişi?": bir atama önerisinin gerekçesi, ekranda gösterilecek yapıda.
 * Üç dayanak: (1) geçmişte yapılan benzer işler (hangi işe benzediği), (2) teknik beceri eşleşmesi,
 * (3) müsaitlik (yük + takvim). Saf fonksiyon; metinler skill `sade-turkce` kurallarına uyar.
 */

export interface WhyJob {
  key: string;
  summary: string;
  /** Benzerlik yüzdesi, 0–100 */
  pct: number;
  effortDays: number;
  module: string;
  /** Bu işe neden benzediği: "aynı modül (Dashboard)", "ortak konu: rapor, grafik" */
  reasons: string[];
}

export interface WhySkill {
  tag: string;
  level: 0 | 1 | 2 | 3;
  /** "Uzman", "İyi", "Temel" ya da "Yok" */
  levelLabel: string;
  matched: boolean;
}

export interface WhyPerson {
  /** Tek cümlelik sonuç */
  headline: string;
  jobs: WhyJob[];
  jobsNote: string;
  skills: WhySkill[];
  skillNote: string;
  calendar: { sentence: string; days: AgendaDay[]; offDays: number; freeFrom: string | null };
  /** "2 açık iş, rahat kapasite 1,8" */
  loadText: string;
  /** Puanın dayanakları, yüzde: geçmiş işler, beceri (yoksa null), müsaitlik */
  shares: { history: number; skill: number | null; availability: number };
}

const LEVEL = ["Yok", "Temel", "İyi", "Uzman"] as const;
const fmt = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n);
const pct = (x: number) => Math.round(100 * x);

function reasonsOf(q: Query, m: Match): string[] {
  const out: string[] = [];
  if (m.parts.module === 1) out.push(`aynı modül (${m.item.module})`);
  const common = q.tags.filter((t) => m.item.tags.includes(t));
  if (common.length) out.push(`ortak konu: ${common.join(", ")}`);
  if (m.parts.text >= 0.15) out.push("benzer ifade");
  if (m.parts.customer === 1) out.push(`aynı müşteri (${m.item.customer})`);
  if (m.parts.effort >= 0.7) out.push(`benzer büyüklük (${fmt(m.item.effortDays)} adam/gün)`);
  return out;
}

export function whyPerson(r: Ranked, q: Query, ctx: { nowMs: number; unit?: "iş" | "adam/gün" }): WhyPerson {
  const unit = ctx.unit ?? "iş";
  const name = r.person.fullName ?? r.person.name;

  const jobs: WhyJob[] = r.matches.map((m) => ({
    key: m.item.key, summary: m.item.summary, pct: pct(m.total), effortDays: m.item.effortDays, module: m.item.module, reasons: reasonsOf(q, m),
  }));
  const jobsNote = r.experience === 0
    ? "Henüz tamamlanmış işi yok; bu yüzden uyum geçmişten hesaplanamıyor."
    : `Tamamladığı ${r.experience} işten talebe en çok benzeyen ${jobs.length} tanesi.`;

  const matchedTags = new Map((r.skill?.matched ?? []).map((m) => [m.tag, m.level]));
  const skills: WhySkill[] = q.tags.map((tag) => {
    const lv = matchedTags.get(tag) ?? 0;
    return { tag, level: lv as WhySkill["level"], levelLabel: LEVEL[lv], matched: lv > 0 };
  });
  const skillNote = !q.tags.length
    ? "Talepten teknik bir konu çıkarılamadı; uyum yalnızca geçmiş işlerden hesaplandı."
    : !r.skill
      ? "Bu kişi için teknik beceri tanımlı değil; uyum yalnızca geçmiş işlerden hesaplandı."
      : `${q.tags.length} konunun ${r.skill.matched.length} tanesinde becerisi var.`;

  const days = agenda(r.person, ctx.nowMs);
  const off = offDays(r.person, ctx.nowMs);
  const free = nextFreeDay(r.person, ctx.nowMs);
  const loadText = `${fmt(r.load)} ${unit === "iş" ? "açık iş" : "adam/gün yük"}, ${unit === "iş" ? "rahat kapasite" : "kapasite"} ${fmt(r.capacity)}${r.factor < 1 ? " (takvime göre azaltıldı)" : ""}`;

  const top = jobs[0];
  const parts = [
    top ? `buna benzer işler yaptı (en benzeri ${top.key}, %${top.pct})` : "benzer geçmiş işi yok",
    r.skill ? `${r.skill.matched.length}/${q.tags.length} teknik konuda becerisi var` : null,
    `${loadText}${off ? `, ${off} gün takvimde müsait değil` : ""}`,
  ].filter(Boolean);

  return {
    headline: `${name}: ${parts.join("; ")}.`,
    jobs, jobsNote, skills, skillNote,
    calendar: { sentence: availabilitySentence(r.person, ctx.nowMs), days, offDays: off, freeFrom: free?.label ?? null },
    loadText,
    shares: {
      history: pct(r.historyFit),
      skill: r.skill ? pct(r.skill.score) : null,
      availability: pct(r.availability),
    },
  };
}

/** Uyumun içindeki beceri payı, yüzde (ekranda "uyumun %30'u beceriden" demek için). */
export const SKILL_SHARE_PCT = Math.round(SKILL_WEIGHT * 100);
export { SPRINT_DAYS };
