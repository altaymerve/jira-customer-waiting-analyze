import { AreaChart } from "@/components/ds/area-chart";
import { AssignHero } from "@/components/AssignHero";
import {
  Accent, BarList, GROUP_LEGEND, Glossary, Legend, PageHead, Panel, ShareBar, StatTile, TickMeter, groupColor,
} from "@/components/ui";
import {
  firstResponseByPriority, firstResponseHours, isOpen, monthKey, monthLabel, monthlyMedian,
  resolutionDays, resolvedAt, statusStats, waitByGroup, waitByModule, waitPareto,
} from "@/lib/analytics";
import Link from "next/link";
import { agenda, offDays } from "@/lib/calendar";
import { toQuery } from "@/lib/assign";
import { autoAssignAnalysts } from "@/lib/autoassign";
import { whyPerson } from "@/lib/explain";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import {
  ANALYST_DEFAULT_CAPACITY, analystFactors, analystHistory, analystLoads, analystPool, analysts, dataset, developerHistory, developerLoads, developers, little,
} from "@/lib/data";
import { dur, num, pct } from "@/lib/format";
import { allReminders } from "@/lib/reminders";
import { STATUS_INFO } from "@/lib/statuses";
import { MODULES } from "@/lib/types";

/** İlk dönüş her yerde saat cinsinden (dashboard ile aynı birim). */
const hr = (h: number) => `${Math.round(h)} sa`;
const MONTHS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"];

export default function Overview() {
  const { tickets, nowMs } = dataset;

  const fr = monthlyMedian(tickets, MONTHS, (t) => {
    const v = firstResponseHours(t, nowMs);
    return v === null ? null : { month: monthKey(t.created), value: v };
  });
  const res = monthlyMedian(tickets, MONTHS, (t) => {
    const d = resolutionDays(t);
    const at = resolvedAt(t);
    return d === null || at === null ? null : { month: monthKey(at), value: d };
  });
  /** Verisi olmayan ay (boş) grafikte 0 gibi görünüp yanıltmasın: önceki ayın değeri taşınır. */
  const carry = (pts: typeof fr) => {
    let last = 0;
    return pts.map((p) => (last = p.value ?? last));
  };
  const val = (pts: typeof fr, m: string) => pts.find((p) => p.month === m)?.value ?? 0;
  const frJun = val(fr, "2026-06"), frOct = val(fr, "2026-10");
  const resJul = val(res, "2026-07"), resOct = val(res, "2026-10");

  const open = tickets.filter(isOpen);
  const reminders = allReminders(tickets, nowMs);
  const closing = reminders.filter((r) => r.daysLeft <= 4).length;

  const groups = waitByGroup(tickets, nowMs);
  const customerShare = groups.find((g) => g.group === "Müşteri")!.share;
  const pareto = waitPareto(tickets, nowMs);
  const stats = statusStats(tickets, nowMs).sort((a, b) => b.medianHours - a.medianHours);
  const byPrio = firstResponseByPriority(tickets, nowMs);
  const byModule = waitByModule(tickets, MODULES, nowMs);

  const highest = byPrio.find((p) => p.priority === "Highest")?.median ?? 0;
  const medium = byPrio.find((p) => p.priority === "Medium")?.median ?? 0;
  const inverted = highest >= medium * 0.9;
  const worstModule = [...byModule].sort((a, b) => (b.median ?? 0) - (a.median ?? 0))[0];

  // İşler kişilere nasıl dağılıyor? (analist: açık iş sayısı, geliştirici: adam/gün)
  const aLoads = analystLoads();
  const dLoads = developerLoads();
  const aRows = analysts.map((a) => ({ name: a.name, v: aLoads[a.name] ?? 0 })).sort((x, y) => y.v - x.v);
  const aSpread = aRows[0].v - aRows[aRows.length - 1].v;
  // Durum başına tipik kalış: iki sütuna bölünür, çubuklar aynı ölçeği kullanır
  const statRows = stats.map((r) => ({
    label: STATUS_INFO[r.status].tr, hint: `${r.visits} kez`, value: r.medianHours, color: groupColor[r.group], group: r.group, text: dur(r.medianHours),
  }));
  const statMax = Math.max(...statRows.map((r) => r.value), 1);
  const half = Math.ceil(statRows.length / 2);
  const dRows = developers.map((d) => ({ name: d.name, v: dLoads[d.name] ?? 0, cap: d.capacityDays })).sort((x, y) => y.v - x.v);

  // Öne çıkan bölüm: otomatik atama + uyum + takvim, havuzdaki ilk işle canlı örnek
  const everyone = [...analysts, ...developers];
  // Canlı örnek: havuzdaki işler arasından üç dayanağı da en iyi gösteren atama (en yüksek teknik beceri payı)
  const analystAssign = autoAssignAnalysts(analystPool, analysts, analystHistory, analystLoads(), {
    capacity: ANALYST_DEFAULT_CAPACITY, lambdaPerDay: little.lambdaPerAnalyst, factors: analystFactors, nowMs,
  }).assignments;
  const devPlan = planSprint(sprintCandidates(tickets), developers, developerHistory, developerLoads());
  const choices = [
    ...analystAssign.flatMap((x) => (x.why ? [{ ticket: x.ticket, person: x.person, why: x.why }] : [])),
    ...devPlan.placed.map((x) => ({ ticket: x.ticket, person: x.pick.person, why: whyPerson(x.pick, toQuery(x.ticket), { nowMs, unit: "adam/gün" as const }) })),
  ].sort((p, q) => (q.why.shares.skill ?? -1) - (p.why.shares.skill ?? -1) || q.why.shares.history - p.why.shares.history);
  const first = choices[0];
  const assignHero = {
    historyCount: analystHistory.length,
    skilledPeople: everyone.filter((p) => p.skills?.length).length,
    skillCount: everyone.reduce((n, p) => n + (p.skills?.length ?? 0), 0),
    offPeople: everyone.filter((p) => offDays(p, nowMs) > 0).length,
    offDays: everyone.reduce((n, p) => n + offDays(p, nowMs), 0),
    poolCount: analystPool.length + devPlan.placed.length + devPlan.unplaced.length,
    example: first
      ? { key: first.ticket.key, summary: first.ticket.summary, person: first.person.fullName, headline: first.why.headline, shares: first.why.shares, days: agenda(first.person, nowMs) }
      : null,
  };

  return (
    <>
      <PageHead
        eyebrow="Genel Bakış · 17 Kasım 2026"
        title={<>Talepler Nerede <Accent>Bekliyor?</Accent></>}
        lede={
          <>
            Haziran’dan Ekim’e ilk dönüş süresi {hr(frJun)} → {hr(frOct)} oldu. Toplam bekleme süresinin {pct(customerShare)}’i
            müşteri tarafında geçiyor; destek tarafındaki gecikme ise Ağustos’ta {hr(val(fr, "2026-08"))} iken Eylül’de{" "}
            {hr(val(fr, "2026-09"))}’e sıçradı.
          </>
        }
      />

      <Glossary className="-mt-3 mb-4" items={["ilkDonus", "cozum", "bekleme", "tipik"]} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile i={1} label="İlk Dönüş (Ekim, Tipik)" value={hr(frOct)} delta={`${num(frOct / frJun)}× arttı`} tone="critical"
          spark={fr.map((p) => p.value)} foot={`Haziran: ${hr(frJun)}`} />
        <StatTile i={2} label="Çözüm Süresi (Ekim, Tipik)" value={dur(resOct * 24)} delta={`${num(resOct / resJul)}× arttı`} tone="serious"
          spark={res.map((p) => p.value)} sparkColor="var(--s-orange)" foot={`Temmuz: ${dur(resJul * 24)}`} />
        <StatTile i={3} label="Açık Talep" value={open.length} foot={`${reminders.length} tanesi müşteri yanıtı bekliyor`} />
        <StatTile i={4} label="Kapanışa 4 Gün ve Altı" value={closing} delta={closing ? "Takip Et" : undefined} tone="warn"
          foot="14 gün kuralına yaklaşan müşteri beklemeleri" />
      </div>

      <AssignHero {...assignHero} />

      <div className="grid gap-5">
        <Panel i={5} title="Üç Bekleme Türü" note="Tüm taleplerde biriken toplam bekleme süresinin kimin kontrolünde geçtiği.">
          <ShareBar
            parts={groups.map((g) => ({
              label: { Destek: "Destek (NAR Sistem)", Müşteri: "Müşteri", Satış: "Satış ve Müşteri", Ekip: "Ekip" }[g.group],
              share: g.share,
              color: groupColor[g.group],
              group: g.group,
              detail: `${num(g.hours / 24, 0)} gün toplam`,
            }))}
          />
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel i={6} title="İlk Dönüş Süresi" note="Aylık tipik, saat. Kasım devam ediyor (kesikli); açık taleplerde geçen süre alt sınırdır.">
            <AreaChart
              title="Aylık Tipik İlk Dönüş Süresi" unit="sa" valueFormat={{ maximumFractionDigits: 1 }} partialLast
              labels={fr.map((p) => monthLabel(p.month))} series={[{ label: "İlk dönüş", values: carry(fr), series: 1 }]}
            />
          </Panel>
          <Panel i={7} title="Çözüm Süresi" note="Talebin çözüldüğü aya göre tipik süre, gün.">
            <AreaChart
              title="Aylık Tipik Çözüm Süresi" unit="gün" valueFormat={{ maximumFractionDigits: 1 }} partialLast
              labels={res.map((p) => monthLabel(p.month))} series={[{ label: "Çözüm", values: carry(res), series: 3 }]}
            />
          </Panel>
        </div>

        {/* Hizalı satırlar: her satırdaki iki panel eşit yükseklikte biter */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel className="h-full" i={8} title="Zaman Nerede Kaybediliyor?" note="Yalnızca bekleme durumları: her birinde toplam kaç gün kaybedildiği, payı ve şimdiye kadarki toplam payı.">
            <Legend items={GROUP_LEGEND.slice(0, 3)} />
            <BarList
              rows={pareto.map((p) => ({
                label: STATUS_INFO[p.status].tr,
                hint: p.status,
                value: p.totalHours,
                color: groupColor[p.group],
                group: p.group,
                text: `${num(p.totalHours / 24, 0)} gün · ${pct(p.share)} · küm. ${pct(p.cumulative)}`,
              }))}
            />
          </Panel>
          <Panel className="h-full" i={10} title="Öncelik Sırası İşliyor mu?" note="Dönüşler Highest → Lowest sırasıyla yapılmalı. Önceliğe göre tipik ilk dönüş:">
            <BarList
              rows={byPrio.map((p) => ({
                label: p.priority, hint: `${p.n} talep`, value: p.median ?? 0, color: "var(--primary)", text: dur(p.median),
              }))}
            />
            <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-body">
              {inverted
                ? `Highest taleplerin tipik dönüşü (${dur(highest)}), Medium’unkinden (${dur(medium)}) belirgin biçimde kısa değil: öncelik sırası pratikte işlemiyor.`
                : `Highest talepler (${dur(highest)}) Medium’dan (${dur(medium)}) daha hızlı karşılanıyor; öncelik sırası genel olarak korunuyor. Tek tek taleplerde istisna çıkabilir (Statüler sayfasındaki uç durumlara bak).`}
            </p>
          </Panel>
        </div>

        <Panel i={9} title="Bir Durumda Bir Kez Ne Kadar Kalınıyor?" note="Bir işin her durumda genelde ne kadar kaldığı, uzundan kısaya. Çubuklar aynı ölçektedir.">
          <Legend items={GROUP_LEGEND} />
          <div className="grid gap-x-12 gap-y-3.5 lg:grid-cols-2">
            <BarList rows={statRows.slice(0, half)} max={statMax} />
            <BarList rows={statRows.slice(half)} max={statMax} />
          </div>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel className="h-full" i={11} title="Hangi Modülün Talepleri En Çok Bekliyor?" note="Bir talebin toplam bekleme süresinin (Destek + Müşteri + Satış) tipik değeri.">
            <BarList
              rows={byModule.map((m) => ({
                label: m.module, hint: `${m.n} talep`, value: m.median ?? 0, color: "var(--primary)", text: dur(m.median),
              }))}
            />
            {worstModule && (
              <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-body">
                En uzun bekleyen modül: <span className="font-medium text-strong">{worstModule.module}</span> ({dur(worstModule.median)}).
              </p>
            )}
          </Panel>
          <Panel
            className="h-full"
            i={12}
            title="İşler Kişilere Nasıl Dağılıyor?"
            note="Analist: üzerindeki iş sayısı. Geliştirici: devam eden işlerin kalan adam/gün. Havuzdaki işler henüz kimsenin değildir."
          >
            <h3 className="mb-3 text-[14px] font-semibold text-strong">Analistler</h3>
            <BarList
              rows={[
                ...aRows.map((r) => ({ label: r.name, value: r.v, text: `${r.v} iş`, color: "var(--primary)" })),
                { label: "Havuz (atanmamış)", hint: "otomatik atama bekliyor", value: analystPool.length, text: `${analystPool.length} iş`, color: "var(--s-gray)" },
              ]}
            />
            <p className="mt-3 text-[13px] text-body">
              En yüklü ile en az yüklü analist arasında <span className="font-semibold text-strong">{aSpread} işlik</span> fark var.{" "}
              <Link href="/ekip" className="font-medium text-primary-ink underline underline-offset-2">Yükü dağıtma önerisi</Link>
              {" · "}
              <Link href="/havuz" className="font-medium text-primary-ink underline underline-offset-2">Otomatik atama</Link>
            </p>
            <h3 className="mb-3 mt-6 border-t border-line pt-5 text-[14px] font-semibold text-strong">Geliştiriciler</h3>
            <ul className="space-y-3.5">
              {dRows.map((r) => (
                <li key={r.name}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13.5px]">
                    <span className="text-strong">{r.name}</span>
                    <span className="text-body"><span className="font-semibold text-strong">{num(r.v)}</span> / {r.cap} gün</span>
                  </div>
                  <TickMeter capacity={r.cap} base={r.v} label={`${r.name} üzerindeki iş`} valueText={`${num(r.v)} / ${r.cap} adam/gün`} />
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] text-body">
              Geliştirmeyi bekleyen işler için{" "}
              <Link href="/sprint" className="font-medium text-primary-ink underline underline-offset-2">Sprint panosuna</Link> bak.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
