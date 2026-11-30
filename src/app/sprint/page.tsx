import { SprintBoard, LANE_NONE, type BoardCard, type BoardLane, type ColId } from "@/components/SprintBoard";
import { Accent, Badge, Glossary, MiniStat, PageHead } from "@/components/ui";
import { currentStatus, isOpen, segments } from "@/lib/analytics";
import { dataset, developerHistory, developerLoads, developers } from "@/lib/data";
import { dur, num } from "@/lib/format";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { STATUS_INFO } from "@/lib/statuses";
import type { StatusName } from "@/lib/types";

export const metadata = { title: "Sprint Planı · Talep Akış Analizi" };

const gün = (x: number) => `${num(x, 1)} gün`;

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

  return (
    <>
      <PageHead
        eyebrow="Sprint Planı"
        title={<>Sprint <Accent>Panosu</Accent></>}
        lede="Geliştirme akışındaki işler tek panoda. Kimseye sığmayanlar ayrı şeritte durur."
      />

      {/* Kompakt özet: dört gösterge, uzun paragraf yok */}
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat i={1} label="Planlanan iş" value={gün(plan.plannedEffort)} sub={`${placed.length + unplaced.length} iş`} />
        <MiniStat i={2} label="Boş kapasite" value={gün(plan.freeCapacity)} sub={`${developers.length} geliştirici`} />
        <MiniStat
          i={3} label="Fark" value={signed}
          badge={over ? <Badge tone="critical">Kapasiteden fazla</Badge> : <Badge tone="ok">Yeterli</Badge>}
          sub={over ? "En az bu kadar iş sonraki sprinte kalır" : "Toplam kapasite yetiyor"}
        />
        <MiniStat
          i={4} label="Sığmayan" value={`${unplaced.length} iş`}
          sub={`${gün(plan.unplacedEffort)} · sonraki sprint`}
        />
      </div>

      <details className="mb-4 text-small text-body">
        <summary className="inline-flex min-h-8 cursor-pointer items-center font-medium text-primary-ink pointer-coarse:min-h-11">
          Bu sayılar nasıl hesaplanıyor?
        </summary>
        <p className="mt-1.5 max-w-[70ch] leading-snug text-muted">
          Yerleştirmeden sonra {gün(plan.remainingFree)} boş kapasite kalıyor, ama en büyük kişisel boşluk yalnızca {gün(plan.largestGap)}
          {plan.largestGapPerson && plan.largestGap > 0 ? ` (${plan.largestGapPerson})` : ""}. Bir iş bölünemediği için tek bir kişinin
          boşluğuna sığmalıdır; en küçük sığmayan iş bile bundan büyükse toplamda yer olsa da yerleşemez. Değişiklikler Jira’ya yazılmaz.
        </p>
      </details>

      <SprintBoard cards={cards} lanes={lanes} />

      <Glossary items={["sprint", "backlog", "isGunu", "kapasite"]} />
    </>
  );
}
