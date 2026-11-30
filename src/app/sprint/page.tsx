import Link from "next/link";
import { Accent, Avatar, Badge, PageHead, Panel } from "@/components/ui";
import { currentStatus } from "@/lib/analytics";
import { dataset, developerHistory, developerLoads, developers } from "@/lib/data";
import { fmtDate, num } from "@/lib/format";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { STATUS_INFO } from "@/lib/statuses";
import type { Priority, Ticket } from "@/lib/types";

export const metadata = { title: "Sprint Planı · Talep Akış Analizi" };

const PRIO_COLOR: Record<Priority, string> = {
  Highest: "var(--st-critical)",
  High: "var(--st-serious)",
  Medium: "var(--text-muted)",
  Low: "var(--text-muted)",
  Lowest: "var(--text-muted)",
};

const gün = (x: number) => `${num(x, 2)} gün`;

function Meta({ t }: { t: Ticket }) {
  return (
    <p className="mt-1.5 text-[12px] leading-snug text-muted">
      {t.module} · {t.customer} · {fmtDate(t.created)}’de açıldı · {STATUS_INFO[currentStatus(t)].tr}
      {t.scoped && " · kapsamlı iş, ücret teklifi gerekir"}
    </p>
  );
}

function KeyRow({ t }: { t: Ticket }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Link href={`/talep/${t.key}`} className="font-mono text-[12.5px] text-primary-ink underline-offset-2 hover:underline">{t.key}</Link>
      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-body">
        <span aria-hidden className="size-1.5 rounded-full" style={{ background: PRIO_COLOR[t.priority] }} />
        {t.priority}
      </span>
    </div>
  );
}

export default function SprintPage() {
  // BR-07: Sprint Planı yalnızca geliştiricilere öneri yapar.
  const { tickets } = dataset;
  const people = developers;
  const plan = planSprint(sprintCandidates(tickets), people, developerHistory, developerLoads());
  const { placed, unplaced, loads, used } = plan;
  const candidates = placed.length + unplaced.length;
  const over = plan.diff > 0;
  const smallestUnplaced = unplaced.length ? Math.min(...unplaced.map((u) => u.ticket.effortDays)) : 0;
  const signed = `${plan.diff > 0 ? "+" : plan.diff < 0 ? "−" : ""}${gün(Math.abs(plan.diff))}`;

  return (
    <>
      <PageHead
        eyebrow="Sprint Planı"
        title={<>Sprint Planı <Accent>Taslağı</Accent></>}
        lede={`Geliştirmeye hazır ${candidates} iş, yalnızca ${people.length} geliştiriciye önerilir. Her iş için kapasiteye sığan en yüksek puanlı kişi seçilir; kimsenin kapasitesine sığmayan iş kimseye atanmaz, “Sığmayan İşler” bölümünde önerilen kişiyle listelenir (${unplaced.length} iş). Toplantıda tartışmak için bir başlangıç, karar değil.`}
      />

      <section className="panel rise mb-5 p-5 sm:p-6" style={{ ["--i" as string]: 1 }} aria-label="Kapasite özeti">
        <p className="text-[15px] font-semibold text-strong">
          Planlanan iş: {gün(plan.plannedEffort)} · Boş kapasite: {gün(plan.freeCapacity)} · Fark: {signed}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px] text-body">
          {over ? (
            <>
              <Badge tone="critical">İş Kapasiteden Fazla</Badge>
              <span>İş, boş kapasiteden {gün(plan.diff)} fazla: en az bu kadar iş sonraki sprinte kalır.</span>
            </>
          ) : (
            <>
              <Badge tone="ok">Kapasite Yeterli</Badge>
              <span>Toplam boş kapasite işi karşılıyor.</span>
            </>
          )}
        </p>
        <p className="mt-3 border-t border-line pt-3 text-[13.5px] text-body">
          Yerleştirmeden sonra kalan boş kapasite: <span className="font-semibold text-strong">{gün(plan.remainingFree)}</span>{" "}
          (en büyük kişisel boşluk: <span className="font-semibold text-strong">{gün(plan.largestGap)}</span>
          {plan.largestGapPerson && plan.largestGap > 0 ? `, ${plan.largestGapPerson}` : ""})
        </p>
        {unplaced.length > 0 && (
          <p className="mt-1.5 text-[12.5px] leading-snug text-muted">
            Boşluk kişilere bölündüğü için {unplaced.length} iş ({gün(plan.unplacedEffort)}) sığmadı: en küçük sığmayan iş{" "}
            {gün(smallestUnplaced)}, en büyük kişisel boşluk {gün(plan.largestGap)}.
            {!over && " Toplam kapasite yeterli görünse bile bir iş bölünemediği için tek bir kişinin boşluğuna sığmalıdır."}
          </p>
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {people.map((p, k) => {
          const now = loads[p.name] ?? 0;
          const after = used[p.name] ?? 0;
          const full = after > p.capacityDays;
          const mine = placed.filter((x) => x.pick.person.id === p.id);
          return (
            <section key={p.id} className="panel rise flex flex-col" style={{ ["--i" as string]: k + 2 }} aria-label={`${p.name} sütunu`}>
              <header className="border-b border-line p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-semibold">{p.name}</h2>
                    <p className="truncate text-[12px] text-muted">{p.modules.join(" · ")}</p>
                  </div>
                  <span className="text-right text-[13px] text-body">
                    <span className="font-semibold text-strong">{num(after)}</span> / {p.capacityDays}
                  </span>
                </div>
                <div className="relative mt-3 h-2 rounded-full bg-sunken" aria-hidden>
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (after / p.capacityDays) * 100)}%`, background: full ? "var(--st-critical)" : "var(--primary)" }} />
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (now / p.capacityDays) * 100)}%`, background: "var(--text-body)" }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11.5px] text-muted">
                  <span>Mevcut yük {num(now)} gün</span>
                  {full && <Badge tone="critical">Kapasiteyi Aşıyor</Badge>}
                </div>
              </header>

              <ul className="flex flex-1 flex-col gap-2.5 p-3">
                {mine.length === 0 && (
                  <li className="rounded-md border border-dashed border-line-strong px-3 py-6 text-center text-[13px] text-muted">
                    Bu sprint için iş önerilmedi
                  </li>
                )}
                {mine.map(({ ticket: t, pick }) => (
                  <li key={t.key} className="rounded-md border border-line bg-page p-3.5">
                    <KeyRow t={t} />
                    <p className="mt-1.5 text-[14px] font-medium leading-snug text-strong">{t.summary}</p>
                    <Meta t={t} />
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Badge tone="primary">{num(t.effortDays)} adam/gün</Badge>
                      <span className="text-[12px] tabular-nums text-muted">Puan {num(pick.score, 0)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {unplaced.length > 0 && (
        <Panel
          i={9}
          className="mt-5"
          title="Sığmayan İşler (sonraki sprint)"
          note="Hiç kimsenin kalan kapasitesine sığmadığı için kimseye atanmadı. Önerilen kişi, işin sırası geldiğinde en yüksek puanı alan kişidir; yüklenmesi için kapasite açılması gerekir."
        >
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {unplaced.map(({ ticket: t, suggestion }) => (
              <li key={t.key} className="rounded-md border border-line bg-page p-3.5">
                <KeyRow t={t} />
                <p className="mt-1.5 text-[14px] font-medium leading-snug text-strong">{t.summary}</p>
                <Meta t={t} />
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <Badge tone="primary">{num(t.effortDays)} adam/gün</Badge>
                  <Badge tone="serious">Sonraki Sprint</Badge>
                </div>
                <p className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-[13px] text-body">
                  <Avatar name={suggestion.person.name} size={24} />
                  <span>
                    Öneri: <span className="font-medium text-strong">{suggestion.person.name}</span>
                    <span className="tabular-nums text-muted"> · Puan {num(suggestion.score, 0)}</span>
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel i={10} className="mt-5">
        <p className="text-[13px] leading-relaxed text-muted">
          Kapasite çubuğu: koyu parça mevcut açık iş yükü (devam eden işlerin kalan eforu), renkli parça bu taslakla eklenenler.
          Sığmayan işler çubuğa eklenmez. Sprint başına adam/gün kapasite bir varsayımdır.
        </p>
      </Panel>
    </>
  );
}
