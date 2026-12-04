import { Icon } from "@/components/Icon";
import { PoolAssign, type PoolRow } from "@/components/PoolAssign";
import { Accent, BannerAlert, Mono, PageHead, StatTile } from "@/components/ui";
import { currentStatus, segments } from "@/lib/analytics";
import { toQuery, type Ranked } from "@/lib/assign";
import { autoAssignAnalysts } from "@/lib/autoassign";
import { whyPerson } from "@/lib/explain";
import {
  ANALYST_DEFAULT_CAPACITY, analystFactors, analystHistory, analystLoads, analystPool, analysts, dataset, developerHistory, developerLoads,
  developers, little,
} from "@/lib/data";
import { dur, num } from "@/lib/format";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { STATUS_INFO } from "@/lib/statuses";
import type { Ticket } from "@/lib/types";

export const metadata = { title: "Otomatik Atama" };

const JQL = `# analist havuzu
project = MDM AND assignee IS EMPTY
AND status = "Waiting for Support"

# geliştirici havuzu
project = MDM AND "Developer" IS EMPTY
AND status IN ("Ready For Development",
  "Backlog")`;

export default function PoolPage() {
  const { nowMs } = dataset;
  const waited = (t: Ticket) => dur(segments(t, nowMs).at(-1)!.hours);
  const meta = (t: Ticket) => `${t.module} · ${t.customer} · ${STATUS_INFO[currentStatus(t)].tr}`;

  // 1) Analist havuzu: yeni gelen, kimsenin üstlenmediği talepler
  const { assignments } = autoAssignAnalysts(analystPool, analysts, analystHistory, analystLoads(), {
    capacity: ANALYST_DEFAULT_CAPACITY, lambdaPerDay: little.lambdaPerAnalyst, factors: analystFactors, nowMs,
  });
  const analystRows: PoolRow[] = assignments.map((a) => ({
    key: a.ticket.key, summary: a.ticket.summary, meta: meta(a.ticket), priority: a.ticket.priority, effort: a.ticket.effortDays,
    waited: waited(a.ticket), auto: a.person.name, suggestion: a.person.name, score: a.score, reason: a.reason, why: a.why,
    alternatives: a.alternatives.map((x) => ({
      name: x.person.name, score: x.score, note: x.waitDays === 0 ? "şimdi uygun" : `${x.waitDays} gün sonra uygun`,
    })),
  }));

  // 2) Geliştirici havuzu: analizi biten, geliştirmeyi bekleyen işler (sprint planı kapasiteye göre dağıtır)
  const plan = planSprint(sprintCandidates(dataset.tickets), developers, developerHistory, developerLoads());
  const devRows: PoolRow[] = [
    ...plan.placed.map((p) => ({ ticket: p.ticket, person: p.pick.person.name, score: p.pick.score, reason: "", fit: p.pick.fit, ok: true, ranked: p.pick as Ranked })),
    ...plan.unplaced.map((u) => ({ ticket: u.ticket, person: u.suggestion.person.name, score: u.suggestion.score, reason: "", fit: u.suggestion.fit, ok: false, ranked: u.suggestion as Ranked })),
  ].map((x) => ({
    why: whyPerson(x.ranked, toQuery(x.ticket), { nowMs, unit: "adam/gün" }),
    key: x.ticket.key, summary: x.ticket.summary, meta: meta(x.ticket), priority: x.ticket.priority, effort: x.ticket.effortDays,
    waited: waited(x.ticket), auto: x.ok ? x.person : null, suggestion: x.person, score: x.score,
    reason: x.ok
      ? `Uyum %${Math.round(x.fit * 100)}. ${x.person} bu işe kapasitesi yettiği için seçildi (sprint kapasitesi: adam/gün).`
      : `Uyum %${Math.round(x.fit * 100)} ile en yüksek puanlı kişi ${x.person}, ama kimsenin kalan kapasitesine ${x.ticket.effortDays} adam/gün sığmıyor. Sonraki sprinte kalır.`,
    alternatives: developers.filter((d) => d.name !== x.person).map((d) => ({
      name: d.name, score: 0, note: `kalan ${num(Math.max(0, d.capacityDays - (plan.used[d.name] ?? 0)))} gün`,
    })),
  }));

  const total = analystRows.length + devRows.length;
  const auto = analystRows.length + devRows.filter((r) => r.auto).length;

  return (
    <>
      <PageHead
        eyebrow="Otomatik Atama"
        title={<>İşler Havuzdan <Accent>Kendiliğinden</Accent> Dağılsın</>}
        lede="İşleri havuzdan seçmek yerine sistem atar: benzer işlere, yüke ve kapasiteye bakar, nedenini yazar."
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile i={1} label="Havuzdaki İş" value={total} foot={`${analystRows.length} analist havuzunda, ${devRows.length} geliştirici havuzunda`} />
        <StatTile i={2} label="Otomatik Atanabilen" value={auto} foot="Kapasiteye sığan, kişisi seçilen işler" />
        <StatTile
          i={3} label="Kapasiteye Sığmayan" value={devRows.length - devRows.filter((r) => r.auto).length}
          delta={plan.diff > 0 ? `${num(plan.diff)} gün fazla` : undefined} tone="serious" foot="Sonraki sprinte kalır, kimseye atanmaz"
        />
      </div>

      {plan.diff > 0 && (
        <BannerAlert tone="warn" title="Geliştirici Havuzu Kapasiteyi Aşıyor" className="mb-5" i={4}>
          Geliştirmeyi bekleyen işler boş kapasiteden {num(plan.diff)} adam/gün fazla. Otomatik atama yalnızca kapasiteye sığanları atar;
          sığmayanlar için en uygun kişi önerilir.
        </BannerAlert>
      )}

      <PoolAssign
        groups={[
          {
            id: "analist", title: "Analist Havuzu",
            note: "Yeni gelen, henüz kimsenin üstlenmediği talepler. Seçim: önce şimdi iş alabilenler arasında en uygunu; herkes doluysa en erken boşalan.",
            people: analysts.map((a) => a.name), rows: analystRows,
          },
          {
            id: "gelistirici", title: "Geliştirici Havuzu",
            note: "Analizi biten, geliştirmeyi bekleyen işler. Seçim: önce öncelik, sonra benzer işleri yapmış, kapasitesi yeten geliştirici.",
            people: developers.map((d) => d.name), rows: devRows,
          },
        ]}
      />

      <details className="panel mt-5 px-5 py-1.5 sm:px-6">
        <summary className="flex min-h-11 items-center justify-between gap-3 text-[14px] font-medium text-strong">
          <span>Gerçek Jira’da Nasıl Çalışır?</span>
          <Icon name="chevron" size={16} className="chev t-brand text-muted" />
        </summary>
        <p className="pb-3 pt-1 text-[13px] text-muted">Uygulama Jira’ya bağlı değil; kural mantığı hazır, gönderimi Jira Automation yapar.</p>
        <div className="grid gap-5 pb-4 lg:grid-cols-2">
          <ol className="list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-body">
            <li>Kural tetikleyicisi: talep açıldığında ya da <Mono>Ready For Development</Mono> durumuna geçtiğinde.</li>
            <li>Koşul: işin atanan kişisi boş (havuzda).</li>
            <li>Bu uygulamanın seçimi (puan, yük, kapasite) bir web isteği (<Mono>Send web request</Mono>) ile alınır.</li>
            <li>Eylem: dönen kişi <Mono>Assign issue</Mono> ile atanır ve nedeni yorum olarak eklenir.</li>
            <li>Herkes doluysa iş atanmaz; <Mono>Sonraki Sprint</Mono> etiketi eklenir ve ekip lideri bilgilendirilir.</li>
          </ol>
          <pre className="panel-sunken whitespace-pre-wrap break-words p-4 font-mono text-[12.5px] leading-relaxed text-strong">{JQL}</pre>
        </div>
      </details>
    </>
  );
}
