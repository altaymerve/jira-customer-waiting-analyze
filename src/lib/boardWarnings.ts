/**
 * Sprint panosunda bir kartın uyarıları ve taşıma kontrolü: saf fonksiyonlar (yan panel ve onay penceresi kullanır).
 * Metinler skill `sade-turkce` kurallarına uyar (cümle düzeni, adam/gün).
 */

export type WarnTone = "critical" | "warning" | "info";
export interface Warn { id: string; tone: WarnTone; text: string }

const fmt = (n: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n);
const EPS = 1e-9;

export interface LaneLoad {
  /** Geliştiricinin tam adı (metinlerde gösterilir) */
  fullName: string;
  capacity: number;
  /** Açık geliştirme işlerinin kalan kısmı (adam/gün) */
  load: number;
  /** Sprint taslağına eklenen iş (adam/gün) */
  added: number;
}

export interface WarnInput {
  key: string;
  /** Sığmayan şeritte mi? */
  unplaced: boolean;
  suggestion?: string | null;
  waitedHours: number;
  /** Müşteri onayı sütununda mı? */
  awaitingCustomer: boolean;
  lane?: LaneLoad;
  /** Bu sayfada taşındıysa özgün ve şimdiki yer (okunur metin) */
  moved?: { from: string; to: string };
}

/** Bir kartın uyarıları, önem sırasıyla (kritik önce). */
export function cardWarnings(c: WarnInput): Warn[] {
  const out: Warn[] = [];
  if (c.lane && c.lane.load + c.lane.added > c.lane.capacity + EPS) {
    out.push({
      id: "kapasite", tone: "critical",
      text: `${c.lane.fullName} kapasitesinin üstünde: ${fmt(c.lane.load + c.lane.added)} / ${fmt(c.lane.capacity)} adam/gün.`,
    });
  }
  if (c.unplaced) {
    out.push({
      id: "sigmadi", tone: "warning",
      text: `Sprint'e sığmadı, kimseye atanmaz.${c.suggestion ? ` En uygun kişi: ${c.suggestion}.` : ""}`,
    });
  }
  if (c.waitedHours >= 168) {
    out.push({ id: "bekleme", tone: "warning", text: `Bu durumda ${Math.floor(c.waitedHours / 24)} gündür bekliyor.` });
  }
  if (c.awaitingCustomer) {
    out.push({ id: "musteri", tone: "info", text: "Müşteri onayı bekleniyor; işi ekip değil müşteri ilerletir." });
  }
  if (c.moved) {
    out.push({ id: "tasindi", tone: "info", text: `Bu sayfada taşındı: ${c.moved.from} → ${c.moved.to}. Jira'ya yazılmaz.` });
  }
  return out;
}

export interface MoveCheck {
  /** Taşıma onay gerektiriyor mu? */
  needsConfirm: boolean;
  /** Taşımadan sonra hedef geliştiricinin yükü */
  after: number;
  capacity: number;
}

/**
 * Kartı başka bir geliştiriciye taşımanın kapasiteyi aşıp aşmadığı. Aynı geliştiricide durum değiştirmek onay gerektirmez;
 * zaten kapasitenin üstünde olan bir kişiye iş eklemek de onaya tabidir (daha da aşar).
 */
export function checkMove(args: { sameLane: boolean; effort: number; target?: LaneLoad }): MoveCheck {
  const { sameLane, effort, target } = args;
  if (!target || sameLane) return { needsConfirm: false, after: target ? target.load + target.added : 0, capacity: target?.capacity ?? 0 };
  const after = target.load + target.added + effort;
  return { needsConfirm: after > target.capacity + EPS, after, capacity: target.capacity };
}
