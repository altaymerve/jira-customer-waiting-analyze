import Link from "next/link";
import { Icon } from "@/components/Icon";
import { CopyButton } from "@/components/CopyButton";
import { Accent, Badge, EmptyState, Mono, PageHead, Panel, Ring } from "@/components/ui";
import { dataset } from "@/lib/data";
import { fmtDate, num } from "@/lib/format";
import { CLOSE_AFTER_DAYS, REMINDER_DAYS, allReminders, mailDraft, type Reminder, type Stage } from "@/lib/reminders";
import { STATUS_INFO } from "@/lib/statuses";

export const metadata = { title: "Müşteri Hatırlatmaları · Talep Akış Analizi" };

type Tone = "ok" | "warn" | "serious" | "critical";
const STAGE: Record<Stage, { tone: Tone; text: string; color: string }> = {
  yeni: { tone: "ok", text: "Süre Var", color: "var(--primary)" },
  d7: { tone: "warn", text: "1. Hatırlatma (7. Gün)", color: "var(--st-warn)" },
  d10: { tone: "serious", text: "2. Hatırlatma (10. Gün)", color: "var(--st-serious)" },
  kapanis: { tone: "critical", text: "Son Gün / Kapanış", color: "var(--st-critical)" },
};

function Steps({ r }: { r: Reminder }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label="Hatırlatma adımları">
      {REMINDER_DAYS.map((d) => {
        const done = r.due.includes(d);
        return (
          <li
            key={d}
            className={`t-brand inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[11.5px] font-medium ${
              done ? "bg-strong text-page" : "bg-sunken text-muted"
            }`}
          >
            {done && <Icon name="check" size={11} />}
            {d === CLOSE_AFTER_DAYS ? "14. Gün Son" : `${d}. Gün`}
          </li>
        );
      })}
    </ol>
  );
}

export default function RemindersPage() {
  const { tickets, nowMs } = dataset;
  const rows = allReminders(tickets, nowMs);
  const count = (s: Stage) => rows.filter((r) => r.stage === s).length;

  return (
    <>
      <PageHead
        eyebrow="Müşteri Hatırlatmaları"
        title={<>Müşteriden Dönüş <Accent>Bekleyen</Accent> İşler</>}
        lede={`Müşteri ${CLOSE_AFTER_DAYS} gün dönmezse kayıt kapanıyor. Bu sayfa hangi talebin hangi gün hatırlatma alacağını (${REMINDER_DAYS.join(". / ")}. gün) hesaplar ve e-posta taslağını hazırlar. E-posta göndermez.`}
      />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(["yeni", "d7", "d10", "kapanis"] as Stage[]).map((s, i) => (
          <div key={s} className="panel rise p-5" style={{ ["--i" as string]: i + 1 }}>
            <Badge tone={STAGE[s].tone}>{STAGE[s].text}</Badge>
            <div className="mt-4 text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">{count(s)}</div>
            <div className="mt-1 text-[12.5px] text-muted">talep</div>
          </div>
        ))}
      </div>

      <Panel i={5} title="Takip Listesi" note="Kapanışa en az süresi kalan en üstte. Satıra tıklayınca hatırlatma taslağı açılır." padded={false}>
        {rows.length === 0 && (
          <div className="px-5 pb-5 sm:px-6">
            <EmptyState icon="check" title="Müşteri yanıtı bekleyen talep yok">
              Şu an hiçbir talep müşteri durumunda değil, hatırlatma gerekmiyor.
            </EmptyState>
          </div>
        )}
        <ul className="divide-y divide-line px-5 pb-2 sm:px-6">
          {rows.map((r) => {
            const st = STAGE[r.stage];
            const draftDay = r.latestDue ?? r.next?.day ?? REMINDER_DAYS[0];
            const mail = mailDraft(r, draftDay);
            return (
              <li key={r.ticket.key} className="py-4">
                <details>
                  <summary className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3">
                    <Ring value={r.daysWaiting / CLOSE_AFTER_DAYS} size={60} stroke={5} color={st.color}>
                      <span className="leading-none">
                        <span className="block text-[18px] font-semibold tabular-nums text-strong">{num(r.daysWaiting, 0)}</span>
                        <span className="block text-[10px] text-muted">gün</span>
                      </span>
                    </Ring>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <Mono>{r.ticket.key}</Mono>
                        <span className="text-[12px] text-muted">{r.ticket.customer} · {r.ticket.priority}</span>
                      </span>
                      <span className="mt-0.5 block text-[15px] font-medium text-strong">{r.ticket.summary}</span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">
                        {STATUS_INFO[r.status].tr} · {fmtDate(r.enteredAt)}’ten beri
                        {r.next && ` · Sıradaki: ${r.next.day}. gün (${fmtDate(r.next.at)})`}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-2">
                      <Badge tone={st.tone}>{r.daysLeft > 0 ? `${num(r.daysLeft)} gün kaldı` : "Süre Doldu"}</Badge>
                      <Icon name="chevron" size={16} className="chev t-brand text-muted" />
                    </span>
                    <span className="col-span-3 sm:col-start-2 sm:col-span-2"><Steps r={r} /></span>
                  </summary>
                  <div className="mt-4 sm:ml-[76px]">
                    <Link href={`/talep/${r.ticket.key}`} className="t-brand mb-3 inline-flex min-h-9 items-center gap-1.5 text-[13.5px] font-medium text-primary-ink hover:underline pointer-coarse:min-h-11">
                      Talep Detayını Aç <Icon name="arrow" size={15} />
                    </Link>
                    <div className="floating border border-line">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
                        <div className="min-w-0">
                          <div className="text-[11.5px] uppercase tracking-wide text-muted">Taslak · {draftDay}. gün hatırlatması</div>
                          <div className="mt-0.5 text-[14.5px] font-semibold text-strong">{mail.subject}</div>
                        </div>
                        <CopyButton text={`Konu: ${mail.subject}\n\n${mail.body}`} label="Taslağı Kopyala" />
                      </div>
                      <pre className="whitespace-pre-wrap px-4 py-3 font-sans text-[14px] leading-relaxed text-body">{mail.body}</pre>
                    </div>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </Panel>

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
