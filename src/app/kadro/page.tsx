import { TeamRoster } from "@/components/TeamRoster";
import { Accent, Badge, Glossary, GroupMark, PageHead, Panel, StatTile } from "@/components/ui";
import type { HistoryItem } from "@/lib/assign";
import { agenda, availabilitySentence } from "@/lib/calendar";
import {
  ANALYST_DEFAULT_CAPACITY, analystHistory, analystLoads, analysts, dataset, developerHistory, developerLoads, developers, durations,
} from "@/lib/data";
import { median, speedScore, type Metric } from "@/lib/similarStats";
import { STATUS_INFO } from "@/lib/statuses";
import { loadSentence, ratioOf, type TeamMember } from "@/lib/teamView";
import { MODULES, type Person, type StatusName } from "@/lib/types";

export const metadata = { title: "Ekip" };

/** Süreçte hangi durumu kim üstleniyor (README ve analiz dokümanıyla aynı eşleştirme). */
const FLOW: { status: StatusName; owner: "Analist" | "Geliştirici" | "Müşteri" | "Destek / Havuz"; note: string }[] = [
  { status: "Waiting for Support", owner: "Destek / Havuz", note: "Analist havuzunda; otomatik atama bir analist seçer." },
  { status: "In Analyze", owner: "Analist", note: "İhtiyaç netleşir, işin süresi çıkarılır." },
  { status: "Waiting for Customer", owner: "Müşteri", note: "Bilgi bekleniyor; analist işi kapatamaz, yüküne dahil." },
  { status: "Customer Signature", owner: "Müşteri", note: "Süre ve ücret onayı; analist takip eder." },
  { status: "Ready For Development", owner: "Destek / Havuz", note: "Geliştirici havuzunda; otomatik atama / sprint planı." },
  { status: "In Development", owner: "Geliştirici", note: "Geliştirme (Jira: In Progress)." },
  { status: "Ready For Test", owner: "Geliştirici", note: "Geliştirme bitti, inceleme/teste hazırlık (Jira: Code Review)." },
  { status: "In Test", owner: "Analist", note: "Ekip içi test." },
  { status: "Customer Test", owner: "Müşteri", note: "Müşteri kabul testi; analist takip eder." },
  { status: "Waiting For Prod", owner: "Müşteri", note: "Canlı onayı; analist takip eder." },
];

function hoursOf(history: HistoryItem[], name: string, metric: Metric): number[] {
  return history.filter((h) => h.assignee === name).map((h) => durations[h.key]?.[metric]).filter((x): x is number => Number.isFinite(x));
}

/** Bir kişiyi kart verisine çevirir: yük, kapasite, tamamlanan iş, tipik süre ve hız puanı. */
function member(p: Person, kind: "analist" | "gelistirici"): TeamMember {
  const history = kind === "analist" ? analystHistory : developerHistory;
  const metric: Metric = kind === "analist" ? "analysisH" : "devH";
  const mine = hoursOf(history, p.name, metric);
  const team = history.map((h) => durations[h.key]?.[metric]).filter((x): x is number => Number.isFinite(x));
  return {
    id: p.id, name: p.name, title: p.title, role: p.role, duty: p.duty, modules: p.modules,
    load: kind === "analist" ? (analystLoads()[p.name] ?? 0) : (developerLoads()[p.name] ?? 0),
    capacity: kind === "analist" ? ANALYST_DEFAULT_CAPACITY : p.capacityDays,
    unit: kind === "analist" ? "iş" : "adam/gün",
    done: history.filter((h) => h.assignee === p.name).length,
    medianHours: mine.length ? median(mine) : null,
    medianLabel: kind === "analist" ? "Tipik analiz süresi" : "Tipik geliştirme süresi",
    speed: speedScore(mine, team),
    skills: p.skills,
    agenda: agenda(p, dataset.nowMs),
    availability: availabilitySentence(p, dataset.nowMs),
  };
}

export default function TeamRosterPage() {
  const members = [...analysts.map((p) => member(p, "analist")), ...developers.map((p) => member(p, "gelistirici"))];
  // Ziyaretçinin ilk sorusu: kim müsait, kim dolu? Cevap en üstte.
  const byRatio = [...members].sort((a, b) => ratioOf(a) - ratioOf(b) || a.name.localeCompare(b.name, "tr"));
  const freest = byRatio[0];
  const busiest = byRatio[byRatio.length - 1];
  const first = (n: string) => n.split(" ")[0];

  return (
    <>
      <PageHead
        eyebrow="Ekip"
        title={<>Ekipte Kim Ne <Accent>Yapıyor?</Accent></>}
        lede="Kim ne iş yapıyor, kim ne kadar dolu: ara, filtrele, sırala."
      />

      <Glossary className="-mt-4 mb-5" items={["uzerinde", "kapasite", "isGunu", "doluluk", "hiz", "tipik"]} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          i={1} label="En Müsait Kişi" value={first(freest.name)}
          foot={`${freest.name} · ${freest.title}. ${loadSentence(freest)}`}
        />
        <StatTile
          i={2} label="En Dolu Kişi" value={first(busiest.name)}
          delta={ratioOf(busiest) > 1 ? `kapasitenin ${ratioOf(busiest).toFixed(1).replace(".", ",")} katı` : undefined} tone="critical"
          foot={`${busiest.name} · ${busiest.title}. ${loadSentence(busiest)}`}
        />
        <StatTile i={3} label="Ekip" value={members.length} foot={`${analysts.length} analist, ${developers.length} geliştirici`} />
        <StatTile i={4} label="Bitirilen İş" value={analystHistory.length} foot="Atama ve hız puanının dayandığı geçmiş" />
      </div>

      <TeamRoster members={members} modules={[...MODULES]} />

      <Panel i={8} className="mt-5" title="Süreçte Kim Hangi Aşamada?" note="Bir iş her durumda bir sahibe bağlıdır. Analist yükü ve geliştirici yükü bu eşleştirmeden hesaplanır.">
        <ul className="space-y-2 rounded-xl bg-surface p-2">
          {FLOW.map((f) => {
            const info = STATUS_INFO[f.status];
            return (
              <li key={f.status} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-overlay px-3.5 py-2.5 shadow-raised sm:grid-cols-[minmax(13rem,1.1fr)_9rem_1.6fr]">
                <span className="flex min-w-0 items-start gap-2">
                  <GroupMark group={info.group} className="mt-1.5" />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-strong">{info.tr}</span>
                    <span className="block font-mono text-micro text-muted">{f.status}</span>
                  </span>
                </span>
                <Badge tone={f.owner === "Analist" ? "primary" : f.owner === "Geliştirici" ? "ok" : "neutral"}>{f.owner}</Badge>
                <span className="col-span-2 text-[13px] text-body sm:col-span-1">{f.note}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[12.5px] text-muted">
          Unvanlar sahte veride yer tutucudur; gerçek kadroyla değiştirilmelidir. Hız puanı: kişinin işlerindeki tipik süre, ekibin tipik süresiyle
          kıyaslanır (50 = ekiple aynı, yüksek = daha hızlı). Sahte veride süreler rastgele üretildiği için kişiler arası fark gerçek beceri
          göstermez.
        </p>
      </Panel>
    </>
  );
}
