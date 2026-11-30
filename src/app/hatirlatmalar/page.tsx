import { ReminderList } from "@/components/ReminderList";
import { Accent, Badge, Mono, PageHead, Panel } from "@/components/ui";
import { dataset } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { CLOSE_AFTER_DAYS, REMINDER_DAYS, allReminders, mailDraft, type Stage } from "@/lib/reminders";
import { STAGE, STAGE_ORDER, type ReminderRow } from "@/lib/remindersView";
import { STATUS_INFO } from "@/lib/statuses";

export const metadata = { title: "Müşteri Hatırlatmaları · Talep Akış Analizi" };

export default function RemindersPage() {
  const { tickets, nowMs } = dataset;
  const rows = allReminders(tickets, nowMs);
  const count = (s: Stage) => rows.filter((r) => r.stage === s).length;
  // İstemci bileşenine yalnızca düz veri gider (taslak metni burada üretilir).
  const viewRows: ReminderRow[] = rows.map((r) => {
    const draftDay = r.latestDue ?? r.next?.day ?? REMINDER_DAYS[0];
    const mail = mailDraft(r, draftDay);
    return {
      key: r.ticket.key, customer: r.ticket.customer, priority: r.ticket.priority, summary: r.ticket.summary,
      statusTr: STATUS_INFO[r.status].tr, enteredLabel: fmtDate(r.enteredAt),
      nextLabel: r.next ? `Sıradaki: ${r.next.day}. gün (${fmtDate(r.next.at)})` : null,
      daysWaiting: r.daysWaiting, daysLeft: r.daysLeft, stage: r.stage, due: r.due, draftDay,
      mailSubject: mail.subject, mailBody: mail.body,
    };
  });

  return (
    <>
      <PageHead
        eyebrow="Müşteri Hatırlatmaları"
        title={<>Müşteriden Dönüş <Accent>Bekleyen</Accent> İşler</>}
        lede={`Müşteri ${CLOSE_AFTER_DAYS} gün dönmezse kayıt kapanıyor. Bu sayfa hangi talebin hangi gün hatırlatma alacağını (${REMINDER_DAYS.join(". / ")}. gün) hesaplar ve e-posta taslağını hazırlar. E-posta göndermez.`}
      />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAGE_ORDER.map((s, i) => (
          <div key={s} className="panel rise p-5" style={{ ["--i" as string]: i + 1 }}>
            <Badge tone={STAGE[s].tone}>{STAGE[s].text}</Badge>
            <div className="mt-4 text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">{count(s)}</div>
            <div className="mt-1 text-[12.5px] text-muted">talep</div>
          </div>
        ))}
      </div>

      <ReminderList rows={viewRows} reminderDays={[...REMINDER_DAYS]} closeAfter={CLOSE_AFTER_DAYS} />

      <Panel i={6} className="mt-5" title="Gerçekte Nasıl Otomatikleşir?" note="Taslak mantığı hazır; canlıda gönderimi Jira kendisi yapabilir.">
        <div className="grid gap-5 lg:grid-cols-2">
          <p className="text-[14px] leading-relaxed text-body">
            Jira Automation’da günlük zamanlanmış bir kural yeterli: JQL ile müşteri durumundaki talepleri bulur, bekleme süresine
            göre müşteriye yorum ya da e-posta gönderir. Aynı müşteriye tekrar tekrar mail atmaması için yorum etiketi
            (ör. <Mono>reminder-d7</Mono>) kontrol edilir. Hangi durumların 14 gün kuralına dâhil olduğu bir varsayımdır; mentorla doğrulanmalı.
          </p>
          <pre className="panel-sunken overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-strong">
{`project = MDM
AND status IN ("Waiting for Customer",
  "Customer Signature", "Customer Test",
  "Waiting For Prod")
AND status CHANGED BEFORE -7d   # 7. gün
# 10. gün: -10d · son gün: -13d`}
          </pre>
        </div>
      </Panel>
    </>
  );
}
