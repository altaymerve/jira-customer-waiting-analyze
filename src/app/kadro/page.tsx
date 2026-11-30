import { Accent, Avatar, Badge, GroupMark, PageHead, Panel, StatTile } from "@/components/ui";
import {
  analystHistory, analystLoads, analysts, developerHistory, developerLoads, developers, durations,
} from "@/lib/data";
import { dur, num } from "@/lib/format";
import { median, speedScore, type Metric } from "@/lib/similarStats";
import { STATUS_INFO } from "@/lib/statuses";
import type { HistoryItem } from "@/lib/assign";
import type { Person, StatusName } from "@/lib/types";

export const metadata = { title: "Ekip · Talep Akış Analizi" };

/** Süreçte hangi durumu kim üstleniyor (README ve analiz dokümanıyla aynı eşleştirme). */
const FLOW: { status: StatusName; owner: "Analist" | "Geliştirici" | "Müşteri" | "Destek / Havuz"; note: string }[] = [
  { status: "Waiting for Support", owner: "Destek / Havuz", note: "Analist havuzunda; otomatik atama bir analist seçer." },
  { status: "In Analyze", owner: "Analist", note: "Analiz, kapsam ve efor." },
  { status: "Waiting for Customer", owner: "Müşteri", note: "Bilgi bekleniyor; analist işi kapatamaz, yüküne dâhil." },
  { status: "Customer Signature", owner: "Müşteri", note: "Efor onayı; analist takip eder." },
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

function PersonCard({ p, kind }: { p: Person; kind: "analist" | "gelistirici" }) {
  const history = kind === "analist" ? analystHistory : developerHistory;
  const metric: Metric = kind === "analist" ? "analysisH" : "devH";
  const mine = hoursOf(history, p.name, metric);
  const team = history.map((h) => durations[h.key]?.[metric]).filter((x): x is number => Number.isFinite(x));
  const score = speedScore(mine, team);
  const done = history.filter((h) => h.assignee === p.name).length;
  const load = kind === "analist" ? (analystLoads()[p.name] ?? 0) : (developerLoads()[p.name] ?? 0);

  return (
    <li className="panel rise p-5">
      <div className="flex items-start gap-3">
        <Avatar name={p.name} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] font-semibold text-strong">{p.name}</h3>
          <p className="text-[13px] text-body">{p.title}</p>
        </div>
        <Badge tone="primary">{p.role}</Badge>
      </div>
      <p className="mt-3 text-[13.5px] leading-snug text-body">{p.duty}</p>
      <p className="mt-2 text-[12.5px] text-muted">Uzmanlık: {p.modules.join(" · ")}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[13px]">
        <div>
          <dt className="text-muted">Açık yük</dt>
          <dd className="font-semibold text-strong">{kind === "analist" ? `${load} iş` : `${num(load)} adam/gün`}</dd>
        </div>
        <div>
          <dt className="text-muted">Tamamladığı iş</dt>
          <dd className="font-semibold text-strong">{done}</dd>
        </div>
        <div>
          <dt className="text-muted">{kind === "analist" ? "Medyan analiz süresi" : "Medyan geliştirme süresi"}</dt>
          <dd className="font-semibold text-strong">{mine.length ? dur(median(mine)!) : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted">Hız puanı</dt>
          <dd className="font-semibold text-strong">{score === null ? "—" : Math.round(score)} <span className="font-normal text-muted">/ 100</span></dd>
        </div>
      </dl>
    </li>
  );
}

export default function TeamRosterPage() {
  const teamDone = analystHistory.length;
  return (
    <>
      <PageHead
        eyebrow="Ekip"
        title={<>Ekipte Kim Ne <Accent>Yapıyor?</Accent></>}
        lede={`${analysts.length} analist ve ${developers.length} geliştirici. Analist işi karşılar, analiz eder, müşteriyle ve testle ilgilenir; geliştirici analizi biten işi geliştirir. Atama Önerisi yalnızca analistlere, Sprint Planı yalnızca geliştiricilere öneri yapar.`}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatTile i={1} label="Analist" value={analysts.length} foot="İş analisti ve kıdemli iş analisti" />
        <StatTile i={2} label="Geliştirici" value={developers.length} foot="Yazılım geliştirici ve kıdemli geliştirici" />
        <StatTile i={3} label="Tamamlanan İş" value={teamDone} foot="Atama ve hız puanının dayandığı geçmiş" />
      </div>

      <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Analistler</h2>
      <ul className="mb-8 grid gap-4 md:grid-cols-2">
        {analysts.map((p) => <PersonCard key={p.id} p={p} kind="analist" />)}
      </ul>

      <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Geliştiriciler</h2>
      <ul className="mb-5 grid gap-4 md:grid-cols-2">
        {developers.map((p) => <PersonCard key={p.id} p={p} kind="gelistirici" />)}
      </ul>

      <Panel i={8} title="Süreçte Kim Hangi Aşamada?" note="Bir iş her durumda bir sahibe bağlıdır. Analist yükü ve geliştirici yükü bu eşleştirmeden hesaplanır.">
        <ul className="divide-y divide-line">
          {FLOW.map((f) => {
            const info = STATUS_INFO[f.status];
            return (
              <li key={f.status} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[14rem_9rem_1fr]">
                <span className="flex items-center gap-2 text-[14px] text-strong">
                  <GroupMark group={info.group} />
                  {info.tr}
                  <span className="font-mono text-[11.5px] text-muted">{f.status}</span>
                </span>
                <Badge tone={f.owner === "Analist" ? "primary" : f.owner === "Geliştirici" ? "ok" : "neutral"}>{f.owner}</Badge>
                <span className="col-span-2 text-[13px] text-body sm:col-span-1">{f.note}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[12.5px] text-muted">
          Unvanlar sahte veride yer tutucudur; gerçek kadroyla değiştirilmelidir. Hız puanı: kişinin işlerindeki medyan süre, ekibin medyanıyla
          kıyaslanır (50 = ekiple aynı, yüksek = daha hızlı). Sahte veride süreler rastgele üretildiği için kişiler arası fark gerçek beceri
          göstermez.
        </p>
      </Panel>
    </>
  );
}
