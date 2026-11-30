import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Accent, Badge, Legend, GROUP_LEGEND, GroupMark, Mono, PageHead, Panel, StatTile, groupColor } from "@/components/ui";
import { currentStatus, firstResponseHours, resolutionDays, segments } from "@/lib/analytics";
import { dataset } from "@/lib/data";
import { dur, fmtDateTime, num, pct } from "@/lib/format";
import { STATUS_INFO } from "@/lib/statuses";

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
            {ticket.scoped ? " · Kapsamlı iş (ücret teklifi gerekir)" : ""}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile i={1} label="İlk Dönüş" value={fr === null ? "Yok" : `${Math.round(fr)} sa`} foot="Destek bekleme süresi" />
        <StatTile i={2} label="Çözüm Süresi" value={res === null ? "Açık" : dur(res * 24)} foot={res === null ? `Şu an: ${STATUS_INFO[status].tr}` : "Açılıştan tamamlanmaya kadar"} />
        <StatTile i={3} label="Toplam Bekleme" value={dur(waitHours)} foot={`Sürenin ${pct(totalHours ? waitHours / totalHours : 0)}’i beklemede geçti`} />
        <StatTile i={4} label="Tahmini İş Süresi" value={`${num(ticket.effortDays)} gün`} foot="Tahmini iş günü" />
      </div>

      {edge && (
        <p className="panel rise mb-5 px-5 py-3.5 text-[13.5px] text-body" style={{ ["--i" as string]: 5 }}>
          <Badge tone="warn">Uç Durum</Badge> <span className="ml-2">{edge.note}</span>
        </p>
      )}

      <Panel i={6} title="Durum Zaman Çizelgesi" note="Her durumda geçen takvim süresi. Çubuk, bu talepteki en uzun duruma göre ölçeklenir.">
        <Legend items={GROUP_LEGEND} />
        <ol className="relative space-y-1">
          {segs.map((s, i) => {
            const info = STATUS_INFO[s.status];
            return (
              <li key={`${s.status}-${s.start}`} className="grid grid-cols-[1.25rem_1fr] gap-x-3">
                <span className="relative flex justify-center">
                  <GroupMark group={info.group} size={13} className="mt-2" />
                  {i < segs.length - 1 && <span aria-hidden className="absolute bottom-[-0.25rem] top-6 w-px bg-line-strong" />}
                </span>
                <div className="pb-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                    <span>
                      <span className="text-[14.5px] font-medium text-strong">{info.tr}</span>
                      <span className="ml-2 font-mono text-[11.5px] text-muted">{s.status}</span>
                      {s.open && <span className="ml-2"><Badge tone="primary">Şu An Burada</Badge></span>}
                    </span>
                    <span className="text-[14px] font-semibold text-strong">{dur(s.hours)}</span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted">
                    {fmtDateTime(s.start)}
                    {!s.open && ` → ${fmtDateTime(s.end)}`}
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-sunken">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (s.hours / longest) * 100)}%`, background: groupColor[info.group] }} />
                  </div>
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
