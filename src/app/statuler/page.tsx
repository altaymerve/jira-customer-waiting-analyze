import { Icon } from "@/components/Icon";
import { Journey, type JourneyPhase } from "@/components/Journey";
import { Accent, GROUP_LEGEND, GroupMark, Legend, Mono, PageHead, Panel } from "@/components/ui";
import { statusStats } from "@/lib/analytics";
import { dataset } from "@/lib/data";
import { dur } from "@/lib/format";
import { ALL_STATUSES, CUSTOMER_DESK, DEV_BOARD, STATUS_INFO } from "@/lib/statuses";
import type { StatusName } from "@/lib/types";

export const metadata = { title: "Statüler · Talep Akış Analizi" };

/** Her durumu kimin yürüttüğü / takip ettiği (README ve docs/analiz.md ile aynı eşleştirme). */
const OWNER: Partial<Record<StatusName, string>> = {
  "Waiting for Support": "Destek · analist havuzu",
  "In Analyze": "Analist",
  "Waiting for Customer": "Müşteri · analist takip",
  "Customer Signature": "Müşteri · analist takip",
  "Waiting For Power": "Satış ve müşteri",
  "Ready For Development": "Geliştirici havuzu",
  "In Development": "Geliştirici",
  "Ready For Test": "Geliştirici (kod incelemesi)",
  "In Test": "Analist",
  "Customer Test": "Müşteri · analist takip",
  "Waiting For Prod": "Müşteri · analist takip",
  Done: "—",
};

/** Kapsamsız işler bu iki adımı atlar. */
const OPTIONAL: StatusName[] = ["Customer Signature", "Waiting For Power"];

const PHASES: { title: string; who: string; statuses: StatusName[] }[] = [
  {
    title: "Analiz ve Onay", who: "Analist yönetir; müşteri ve satış bekleme noktalarıdır",
    statuses: ["Waiting for Support", "In Analyze", "Waiting for Customer", "Customer Signature", "Waiting For Power"],
  },
  {
    title: "Geliştirme ve Test", who: "Geliştirici yapar; ekip içi test analistte",
    statuses: ["Ready For Development", "In Development", "Ready For Test", "In Test"],
  },
  {
    title: "Kabul ve Canlı", who: "Müşteri onaylar; analist takip eder",
    statuses: ["Customer Test", "Waiting For Prod", "Done"],
  },
];

const WAIT_TYPES = [
  { name: "Destek Bekleniyor", group: "Destek" as const, status: "Waiting for Support", who: "NAR Sistem", note: "Talep açıldı, destek ekibi henüz ele almadı. İlk dönüş süresi buradan ölçülür." },
  { name: "Müşteri Bekleniyor", group: "Müşteri" as const, status: "Waiting for Customer · Customer Signature · Customer Test · Waiting For Prod", who: "Müşteri", note: "Müşteri bilgi, efor onayı, test ya da canlı onayı veriyor. 14 gün dönmezse kayıt kapanır." },
  { name: "Satış Bekleniyor", group: "Satış" as const, status: "Waiting For Power", who: "Satış ve müşteri", note: "Kapsamlı iş için ücret teklifi satışta; onay ve ödeme bekleniyor." },
];

const PRACTICES = [
  "Her statünün tek bir sahibi olsun (Destek, Müşteri, Satış, Ekip). “Kimde?” sorusu bir bakışta cevaplansın.",
  "Bekleme statüleri çalışma statülerinden ayrı kalsın; yoksa bekleme süresi ölçülemez ve ekibin hızı müşterinin yavaşlığıyla karışır.",
  "Statüye girerken zaman damgası otomatik tutulur; el ile geçiş yoksa süre analizi güvenilir olur. Bu araç tam olarak bu geçiş kayıtlarını kullanır.",
  "Müşteri statülerinden çıkış kuralı (14 gün, hatırlatma günleri) bir yerde yazılı olsun ve otomasyonla uygulansın.",
  "“Ek geliştirme mi?” kararı için yazılı bir efor eşiği (iş günü) belirlensin; bugün büyüklüğe göre karar veriliyor.",
  "Sprint toplantısına giren her iş: bir cümlelik özet, modül, müşteri ve iş günü eforu ile gelsin.",
];

function Flow({ items, caption }: { items: { name: string; desc: string }[]; caption: string }) {
  return (
    <div>
      <h3 className="mb-3 text-[14px] font-semibold">{caption}</h3>
      <ol className="panel-sunken divide-y divide-line">
        {items.map((s, i) => (
          <li key={s.name} className="grid grid-cols-[1.75rem_1fr] gap-x-2 px-4 py-3">
            <span className="text-[12px] tabular-nums text-muted">{i + 1}</span>
            <span>
              <span className="font-mono text-[12.5px] text-strong">{s.name}</span>
              <span className="block text-[13px] text-body">{s.desc}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function StatusPage() {
  // Tipik kalış: bu durumda bir ziyaretin ortanca süresi (gerçek geçiş kayıtlarından)
  const median = new Map(statusStats(dataset.tickets, dataset.nowMs).map((r) => [r.status, r.medianHours]));
  const phases: JourneyPhase[] = PHASES.map((ph) => ({
    title: ph.title,
    who: ph.who,
    steps: ph.statuses.map((st) => ({
      status: st,
      tr: STATUS_INFO[st].tr,
      group: STATUS_INFO[st].group,
      note: STATUS_INFO[st].desc,
      owner: OWNER[st] ?? "—",
      typical: median.has(st) ? dur(median.get(st)!) : null,
      optional: OPTIONAL.includes(st),
    })),
  }));

  return (
    <>
      <PageHead
        eyebrow="Statüler"
        title={<>Statüler ve <Accent>Bekleme</Accent> Türleri</>}
        lede="Analizin dayandığı statü sözlüğü: Jira’daki iki akış, üç bekleme türü ve her durumun kimin kontrolünde olduğu."
      />

      <Panel
        i={1}
        title="Bir Talebin Yolculuğu"
        note="Kapsamlı bir işin izleyebileceği tam hat, üç aşamada. Her adımda durumu kimin yürüttüğü ve işlerin bu durumda genelde ne kadar kaldığı (ortanca süre) görünür. Kapsamsız işler kesik çizgili iki adımı atlar."
      >
        <Legend items={GROUP_LEGEND} />
        <Journey phases={phases} />
      </Panel>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {WAIT_TYPES.map((w, i) => (
          <div key={w.name} className="panel rise flex flex-col p-5" style={{ ["--i" as string]: i + 2 }}>
            <GroupMark group={w.group} size={14} className="mb-4 block" />
            <h3 className="text-[16px] font-semibold">{w.name}</h3>
            <p className="mt-0.5 text-[12.5px] font-medium text-primary-ink">{w.who}</p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-body">{w.note}</p>
            <p className="mt-auto pt-3 font-mono text-[11.5px] leading-snug text-muted">{w.status}</p>
          </div>
        ))}
      </div>

      <Panel i={5} className="mt-5" title="Jira’daki İki Akış" note="Geliştirme ekibinin panosu ile Customer Desk ayrı statü setleri kullanıyor.">
        <div className="grid gap-6 md:grid-cols-2">
          <Flow caption="Jira (Geliştirme Ekibi)" items={DEV_BOARD} />
          <Flow caption="Jira (Customer Desk)" items={CUSTOMER_DESK} />
        </div>
      </Panel>

      <Panel i={6} className="mt-5" title="Birleşik Statü Sözlüğü" note="İki akış ve üç bekleme türü tek tabloda; her satır bir bekleme sahibine bağlı." padded={false}>
        <div className="overflow-x-auto px-5 pb-5 sm:px-6">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead className="text-[11.5px] uppercase tracking-wide text-muted">
              <tr className="border-b border-line">
                <th className="py-2.5 pr-4 font-medium">Statü</th>
                <th className="py-2.5 pr-4 font-medium">Tür</th>
                <th className="py-2.5 pr-4 font-medium">Sahip</th>
                <th className="py-2.5 font-medium">Anlamı</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ALL_STATUSES.map((s) => {
                const i = STATUS_INFO[s];
                return (
                  <tr key={s} className="align-top">
                    <td className="py-3 pr-4 font-mono text-[12.5px] text-strong">{s}</td>
                    <td className="py-3 pr-4 text-body">{{ wait: "Bekleme", work: "Çalışma", queue: "Sıra", done: "Bitiş" }[i.kind]}</td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-2 text-strong">
                        <GroupMark group={i.group} />
                        {i.group}
                      </span>
                    </td>
                    <td className="py-3 text-body">{i.desc}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-4 max-w-[70ch] text-[12.5px] text-muted">
            Varsayım: kapsamlı işlerde sıra “Customer Signature → Waiting For Power → analiste dönüş → Ready For Development”.
            Gerçek sıra mentorla doğrulanmalı.
          </p>
        </div>
      </Panel>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel i={7} title="Statü Kullanımı İçin Öneriler" note="Doküman kalıplarında ve sprint toplantılarında kullanılmak üzere ön öneriler.">
          <ul className="space-y-3">
            {PRACTICES.map((p) => (
              <li key={p} className="flex gap-3 text-[14px] leading-relaxed text-body">
                <Icon name="check" size={16} className="mt-1 shrink-0 text-primary-ink" />
                {p}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel i={8} title="Veri Setindeki Uç Durumlar" note="Sahte veriye bilerek yerleştirilen sınır durumlar; hesaplamaların bunlarda doğru çalıştığı testlerle kontrol edilir.">
          <ul className="divide-y divide-line">
            {dataset.edgeCases.map((e) => (
              <li key={e.key} className="grid grid-cols-[5.5rem_1fr] gap-x-3 py-2.5 text-[13.5px]">
                <Mono>{e.key}</Mono>
                <span className="text-body">{e.note}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
