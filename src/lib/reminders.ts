import { DAY } from "./generate";
import { currentStatus } from "./analytics";
import { CUSTOMER_STATUSES, STATUS_INFO } from "./statuses";
import type { StatusName, Ticket } from "./types";

/** Müşteri bu kadar gün dönmezse kayıt kapanır. */
export const CLOSE_AFTER_DAYS = 14;
/** Hatırlatma günleri; sonuncusu son gün uyarısıdır. */
export const REMINDER_DAYS = [7, 10, 14] as const;

export type Stage = "yeni" | "d7" | "d10" | "kapanis";

export interface Reminder {
  ticket: Ticket;
  status: StatusName;
  enteredAt: number;
  /** Beklemenin başından beri geçen gün (ondalıklı) */
  daysWaiting: number;
  /** Kapanışa kalan gün (negatifse süre dolmuş) */
  daysLeft: number;
  /** Zamanı gelmiş (gönderilmesi gereken) hatırlatma günleri */
  due: number[];
  /** En son zamanı gelen hatırlatma günü, yoksa null */
  latestDue: number | null;
  /** Sıradaki hatırlatma */
  next: { day: number; at: number } | null;
  stage: Stage;
}

export function reminderFor(ticket: Ticket, now: number): Reminder | null {
  const status = currentStatus(ticket);
  if (!CUSTOMER_STATUSES.includes(status)) return null;
  const enteredAt = ticket.transitions[ticket.transitions.length - 1].at;
  const daysWaiting = (now - enteredAt) / DAY;
  const due = REMINDER_DAYS.filter((d) => daysWaiting >= d);
  const nextDay = REMINDER_DAYS.find((d) => daysWaiting < d);
  const stage: Stage = daysWaiting >= CLOSE_AFTER_DAYS ? "kapanis" : daysWaiting >= 10 ? "d10" : daysWaiting >= 7 ? "d7" : "yeni";
  return {
    ticket,
    status,
    enteredAt,
    daysWaiting,
    daysLeft: CLOSE_AFTER_DAYS - daysWaiting,
    due: [...due],
    latestDue: due.length ? due[due.length - 1] : null,
    next: nextDay === undefined ? null : { day: nextDay, at: enteredAt + nextDay * DAY },
    stage,
  };
}

export function allReminders(tickets: Ticket[], now: number): Reminder[] {
  return tickets
    .map((t) => reminderFor(t, now))
    .filter((r): r is Reminder => r !== null)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

const ASK: Partial<Record<StatusName, string>> = {
  "Waiting for Customer": "talebiniz için sizden beklediğimiz bilgiyi",
  "Customer Signature": "efor/ücret onayınızı",
  "Customer Test": "kabul testi sonucunuzu",
  "Waiting For Prod": "canlıya geçiş onayınızı",
};

/** Hatırlatma e-postası taslağı. Gönderim yapılmaz; yalnızca metin üretilir. */
export function mailDraft(r: Reminder, day: number): { subject: string; body: string } {
  const left = Math.max(0, CLOSE_AFTER_DAYS - day);
  const ask = ASK[r.status] ?? "yanıtınızı";
  const tone =
    day >= CLOSE_AFTER_DAYS
      ? `Bugün son gün: ${ask} iletmemeniz hâlinde talebi kapatmak zorunda kalacağız.`
      : day >= 10
        ? `${ask[0].toUpperCase()}${ask.slice(1)} hâlâ bekliyoruz; ${left} gün içinde dönüş olmazsa talep otomatik kapanacaktır.`
        : `${ask[0].toUpperCase()}${ask.slice(1)} bekliyoruz. Dönüşünüz, talebi ilerletmemiz için yeterli.`;
  const subject =
    day >= CLOSE_AFTER_DAYS
      ? `[${r.ticket.key}] Son gün: ${STATUS_INFO[r.status].tr}`
      : `[${r.ticket.key}] Hatırlatma (${day}. gün): ${STATUS_INFO[r.status].tr}`;
  const body = [
    `Merhaba ${r.ticket.customer} ekibi,`,
    "",
    `${r.ticket.key} numaralı "${r.ticket.summary}" talebi ${day} gündür sizden dönüş bekliyor.`,
    tone,
    "",
    "Teşekkürler,",
    "NAR Sistem Destek",
  ].join("\n");
  return { subject, body };
}
