import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { JobScoreBreakdown } from "@/components/JobScore";
import { Accent, Badge, Legend, GROUP_LEGEND, GroupMark, Mono, PageHead, Panel, StatTile, groupColor, jiraCase } from "@/components/ui";
import { currentStatus, firstResponseHours, resolutionDays, segments } from "@/lib/analytics";
import { dataset, jobScores } from "@/lib/data";
import { dur, fmtDateTime, num, pct } from "@/lib/format";
import { STATUS_INFO } from "@/lib/statuses";

// Tüm talep sayfaları derlemede üretilir (generateStaticParams); dev uyarısı yalnızca "params Suspense dışında" diyor.
// Next.js rehberi bu durumda rotayı bloklayan rota olarak işaretlemeyi önerir.
export const instant = false;

export function generateStaticParams() {
  return dataset.tickets.map((t) => ({ key: t.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return { title: `${key} · Talep Akış Analizi` };
}

export default async function TicketPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const ticket = dataset.tickets.find((t) => t.key === key);
  if (!ticket) notFound();

  const { nowMs } = dataset;
  const segs = segments(ticket, nowMs).filter((s) => !(STATUS_INFO[s.status].kind === "done"));
  const status = currentStatus(ticket);
  const fr = firstResponseHours(ticket, nowMs);
  const res = resolutionDays(ticket);
  const longest = Math.max(...segs.map((s) => s.hours), 1);
  const waitHours = segs.filter((s) => STATUS_INFO[s.status].kind === "wait").reduce((a, s) => a + s.hours, 0);
  const totalHours = segs.reduce((a, s) => a + s.hours, 0);
  const edge = dataset.edgeCases.find((e) => e.key === ticket.key);

  return (
    <>
      <Link href="/atama" className="t-brand mb-5 inline-flex min-h-10 items-center gap-2 text-[13.5px] text-body hover:text-strong pointer-coarse:min-h-11">
        <Icon name="arrow" size={16} className="rotate-180" />
        Atama Önerisine Dön
      </Link>

      <PageHead
        eyebrow={`${ticket.key} · ${STATUS_INFO[status].tr}`}
        title={<><Accent>{ticket.summary.split(" ")[0]}</Accent> {ticket.summary.split(" ").slice(1).join(" ")}</>}
        lede={
          <>
            {ticket.module} · {ticket.customer} · {ticket.priority} öncelik
            {` · Analist: ${ticket.analyst ?? "atanmadı"}`}
            {` · Geliştirici: ${ticket.developer ?? "atanmadı"}`}
            {ticket.scoped ? " · Büyük iş (ücret teklifi gerekir)" : ""}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile i={1} label="İlk Dönüş" value={fr === null ? "Yok" : `${Math.round(fr)} sa`} foot="Destek ekibi işi ilk ele alana kadar" />
        <StatTile i={2} label="Çözüm Süresi" value={res === null ? "Açık" : dur(res * 24)} foot={res === null ? `Şu an: ${STATUS_INFO[status].tr}` : "Açılıştan tamamlanmaya kadar"} />
        <StatTile i={3} label="Toplam Bekleme" value={dur(waitHours)} foot={`Sürenin ${pct(totalHours ? waitHours / totalHours : 0)}’i beklemede geçti`} />
        <StatTile i={4} label="Tahmini İş Süresi" value={`${num(ticket.effortDays)} gün`} foot="Tahmini adam/gün" />
      </div>

      {edge && (
        <p className="panel rise mb-5 px-5 py-3.5 text-[13.5px] text-body" style={{ ["--i" as string]: 5 }}>
          <Badge tone="warn">Özel Örnek</Badge> <span className="ml-2">{edge.note}</span>
        </p>
      )}

      <Panel i={5} className="mb-5" title="İş Skoru" note="İşin zorluğu ve büyüklüğü: her bileşen tüm taleplerin dağılımına göre ölçülür.">
        <JobScoreBreakdown score={jobScores[ticket.key]} />
      </Panel>

      <Panel i={6} title="Durum Zaman Çizelgesi" note="Her durumda geçen takvim süresi. Çubuk, bu talepteki en uzun duruma göre ölçeklenir.">
        <Legend items={GROUP_LEGEND} />
        <ol className="space-y-2 rounded-xl bg-surface p-2">
          {segs.map((s, i) => {
            const info = STATUS_INFO[s.status];
            return (
              <li key={`${s.status}-${s.start}`} className="rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-micro font-medium tabular-nums text-muted">{i + 1}</span>
                    <span
                      className="inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-micro font-semibold tracking-[0.06em] text-strong"
                      style={{ background: `color-mix(in srgb, ${groupColor[info.group]} 14%, transparent)` }}
                    >
                      <GroupMark group={info.group} size={8} />
                      {jiraCase(s.status)}
                    </span>
                    <span className="text-[14px] font-semibold text-strong">{info.tr}</span>
                    {s.open && <Badge tone="primary">Şu An Burada</Badge>}
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums text-strong">{dur(s.hours)}</span>
                </div>
                <div className="mt-1 text-small text-muted">
                  {fmtDateTime(s.start)}
                  {!s.open && ` → ${fmtDateTime(s.end)}`}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-sunken">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (s.hours / longest) * 100)}%`, background: groupColor[info.group] }} />
                </div>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 border-t border-line pt-4 text-[13px] text-muted">
          <Mono>{ticket.key}</Mono> · {fmtDateTime(ticket.created)}’de oluşturuldu. Etiketler: {ticket.tags.join(", ") || "yok"}.
        </p>
      </Panel>
    </>
  );
}
