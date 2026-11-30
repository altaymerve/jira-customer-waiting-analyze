import { SprintBoard, LANE_NONE, type BoardCard, type BoardLane, type ColId } from "@/components/SprintBoard";
import { Accent, BannerAlert, PageHead, Panel } from "@/components/ui";
import { currentStatus, isOpen, segments } from "@/lib/analytics";
import { dataset, developerHistory, developerLoads, developers } from "@/lib/data";
import { dur, num } from "@/lib/format";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { STATUS_INFO } from "@/lib/statuses";
import type { StatusName } from "@/lib/types";

export const metadata = { title: "Sprint Planı · Talep Akış Analizi" };

const gün = (x: number) => `${num(x, 2)} gün`;

/** Panodaki geliştirme akışı: durum → sütun. Analiz durumları ve Done/Cancelled panoda yoktur. */
const COLUMN_OF: Partial<Record<StatusName, ColId>> = {
  Backlog: "backlog",
  "Ready For Development": "hazir",
  "In Development": "gelistirme",
  "Ready For Test": "teste-hazir",
  "In Test": "testte",
  "Customer Test": "musteri",
  "Waiting For Prod": "musteri",
};

export default function SprintPage() {
  // BR-07: Sprint Planı yalnızca geliştiricilere öneri yapar.
  const { tickets, nowMs } = dataset;
  const plan = planSprint(sprintCandidates(tickets), developers, developerHistory, developerLoads());
  const { placed, unplaced } = plan;
  const over = plan.diff > 0;
  const smallestUnplaced = unplaced.length ? Math.min(...unplaced.map((u) => u.ticket.effortDays)) : 0;
  const signed = `${plan.diff > 0 ? "+" : plan.diff < 0 ? "−" : ""}${gün(Math.abs(plan.diff))}`;

  const cards: BoardCard[] = tickets
    .filter((t) => isOpen(t) && COLUMN_OF[currentStatus(t)])
    .map((t) => {
      const st = currentStatus(t);
      const column = COLUMN_OF[st]!;
      const pl = placed.find((p) => p.ticket.key === t.key);
      const un = unplaced.find((u) => u.ticket.key === t.key);
      const hours = segments(t, nowMs).at(-1)!.hours;
      return {
        key: t.key, summary: t.summary, module: t.module, customer: t.customer, priority: t.priority, effort: t.effortDays,
        column, lane: pl ? pl.pick.person.name : un ? LANE_NONE : (t.developer ?? LANE_NONE),
        statusTr: STATUS_INFO[st].tr, analyst: t.analyst, waitedLabel: dur(hours), waitedHours: hours,
        suggestion: un ? un.suggestion.person.name : null, movable: column === "backlog" || column === "hazir",
      };
    });
  const lanes: BoardLane[] = developers.map((d) => ({
    name: d.name, modules: d.modules.join(" · "), capacity: d.capacityDays, load: plan.loads[d.name] ?? 0,
  }));
  const count = (c: ColId) => cards.filter((x) => x.column === c).length;

  return (
    <>
      <PageHead
        eyebrow="Sprint Planı"
        title={<>Sprint <Accent>Panosu</Accent></>}
        lede={`Geliştirme akışındaki ${cards.length} iş tek panoda: ${count("backlog")} Backlog, ${count("hazir")} geliştirmeye hazır, ${count("gelistirme")} geliştiriliyor. Backlog ve hazır işler ${developers.length} geliştiriciye kapasiteye göre dağıtılır; kimsenin kapasitesine sığmayan ${unplaced.length} iş kimseye atanmaz, “${LANE_NONE}” şeridinde önerilen kişiyle durur. Kartları buradan yönetebilirsin. Toplantıda tartışmak için bir başlangıç, karar değil.`}
      />

      <section className="panel rise mb-5 p-5 sm:p-6" style={{ ["--i" as string]: 1 }} aria-label="Kapasite özeti">
        <p className="text-[15px] font-semibold text-strong">
          Planlanan iş: {gün(plan.plannedEffort)} · Boş kapasite: {gün(plan.freeCapacity)} · Fark: {signed}
        </p>
        {over ? (
          <BannerAlert tone="critical" title="İş Kapasiteden Fazla" className="mt-3">
            İş, boş kapasiteden {gün(plan.diff)} fazla: en az bu kadar iş sonraki sprinte kalır.
          </BannerAlert>
        ) : (
          <BannerAlert tone="ok" title="Kapasite Yeterli" className="mt-3">
            Toplam boş kapasite işi karşılıyor.
          </BannerAlert>
        )}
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

      <SprintBoard cards={cards} lanes={lanes} />

      <Panel i={9} className="mt-5">
        <p className="text-[13px] leading-relaxed text-muted">
          Kapasite çubuğu: her çentik 1 iş günü. Koyu parça şu an üzerindeki yük (devam eden işlerin kalan kısmı), renkli parça Backlog ve
          geliştirmeye hazır işlerden bu taslakla eklenenler; kapasiteyi aşan çentikler kırmızıdır. Sığmayan işler çubuğa eklenmez. Karttaki
          “Yönet” ile durum ve geliştirici değiştirilir, çubuk anında güncellenir; değişiklikler Jira’ya yazılmaz ve yenileyince sıfırlanır.
          Sprint başına iş günü kapasitesi bir varsayımdır.
        </p>
      </Panel>
    </>
  );
}
