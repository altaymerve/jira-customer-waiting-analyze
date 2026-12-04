/**
 * Uyarılar ve bildirimler: zil listesi ve menü rozetleri için tek kaynak.
 * Saf fonksiyon: veriyi alır, düz bir liste döner (sunucuda hesaplanır, istemciye düz veri gider).
 * Metinler skill `sade-turkce` kurallarına uyar: başlık Title Case, gövde cümle düzeninde.
 */

export type NoticeTone = "critical" | "warning" | "info";

export interface Notice {
  id: string;
  title: string;
  body: string;
  /** ISO tarih (olayın zamanı) */
  at: string;
  tone: NoticeTone;
  /** Tıklanınca gidilecek sayfa */
  href: string;
}

/** Hatırlatma aşaması: "yeni" henüz zamanı gelmemiş, "d7"/"d10" ilk iki hatırlatma, "kapanis" 14. gün. */
export interface ReminderLite {
  key: string;
  summary: string;
  stage: "yeni" | "d7" | "d10" | "kapanis";
  daysLeft: number;
}

export interface NoticeInput {
  reminders: ReminderLite[];
  /** Analistler: şu anki iş sayısı, rahat kapasite ve yeni işe uygun olmasına kalan gün (0 = şimdi alabilir). */
  analysts: { name: string; load: number; capacity: number; waitDays: number }[];
  /** Geliştirici planı özeti */
  plan: { unplacedCount: number; unplacedEffort: number; diff: number };
  nowMs: number;
}

const SHORT = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const fmt = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n);

/** Bildirimleri önem sırasıyla (kritik → uyarı → bilgi) döner. */
export function buildNotices({ reminders, analysts, plan, nowMs }: NoticeInput): Notice[] {
  const at = (i: number) => new Date(nowMs - i * 60_000).toISOString(); // sıra korunsun diye dakikalarla ayrılır
  const out: Omit<Notice, "at">[] = [];

  for (const r of reminders.filter((x) => x.stage === "kapanis")) {
    out.push({
      id: `kapanis-${r.key}`, tone: "critical", href: `/talep/${r.key}`,
      title: `${r.key} Kapanış Günü Geldi`,
      body: `${SHORT(r.summary)}. Müşteri 14 gündür dönmedi; kayıt kapatılabilir.`,
    });
  }

  if (analysts.length > 0 && analysts.every((a) => a.waitDays > 0)) {
    const first = [...analysts].sort((a, b) => a.waitDays - b.waitDays)[0];
    out.push({
      id: "analist-dolu", tone: "warning", href: "/ekip",
      title: "Hiçbir Analist Yeni İş Alamıyor",
      body: `Herkes rahat kapasitesinin üstünde. En erken boşalan ${first.name}, ${first.waitDays} gün sonra. Tarihler tahmindir.`,
    });
  }

  if (plan.diff > 1e-9) {
    out.push({
      id: "gelistirici-kapasite", tone: "warning", href: "/sprint",
      title: "Geliştirici Kapasitesi Yetmiyor",
      body: `Hazır işler boş kapasiteden ${fmt(plan.diff)} adam/gün fazla.`,
    });
  }

  for (const r of reminders.filter((x) => x.stage === "d10")) {
    out.push({
      id: `d10-${r.key}`, tone: "warning", href: "/hatirlatmalar",
      title: `${r.key} İçin 2. Hatırlatma Zamanı`,
      body: `${SHORT(r.summary)}. Kapanışa ${r.daysLeft} gün kaldı.`,
    });
  }

  if (plan.unplacedCount > 0) {
    out.push({
      id: "sigmayan", tone: "info", href: "/sprint",
      title: `${plan.unplacedCount} İş Sprint'e Sığmadı`,
      body: `Toplam ${fmt(plan.unplacedEffort)} adam/gün sonraki sprinte kalır; kimseye atanmaz.`,
    });
  }

  for (const r of reminders.filter((x) => x.stage === "d7")) {
    out.push({
      id: `d7-${r.key}`, tone: "info", href: "/hatirlatmalar",
      title: `${r.key} İçin 1. Hatırlatma Zamanı`,
      body: `${SHORT(r.summary)}. Kapanışa ${r.daysLeft} gün kaldı.`,
    });
  }

  return out.map((n, i) => ({ ...n, at: at(i) }));
}

/** Menü rozetleri: sayfa yolu -> sayı. Sıfır olan yazılmaz. */
export function menuBadges({ reminders, plan }: Pick<NoticeInput, "reminders" | "plan">): Record<string, number> {
  const due = reminders.filter((r) => r.stage !== "yeni").length;
  const out: Record<string, number> = {};
  if (due > 0) out["/hatirlatmalar"] = due;
  if (plan.unplacedCount > 0) out["/sprint"] = plan.unplacedCount;
  return out;
}
