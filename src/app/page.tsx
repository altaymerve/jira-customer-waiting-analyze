import { AreaChart } from "@/components/AreaChart";
import {
  Accent, BarList, GROUP_LEGEND, Legend, PageHead, Panel, ShareBar, StatTile, groupColor,
} from "@/components/ui";
import {
  firstResponseByPriority, firstResponseHours, isOpen, monthKey, monthLabel, monthlyMedian,
  resolutionDays, resolvedAt, statusStats, waitByGroup, waitByModule, waitPareto,
} from "@/lib/analytics";
import Link from "next/link";
import { analystLoads, analystPool, analysts, dataset, developerLoads, developers } from "@/lib/data";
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
  const dRows = developers.map((d) => ({ name: d.name, v: dLoads[d.name] ?? 0, cap: d.capacityDays })).sort((x, y) => y.v - x.v);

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

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile i={1} label="İlk Dönüş (Ekim, Medyan)" value={hr(frOct)} delta={`${num(frOct / frJun)}× arttı`} tone="critical"
          spark={fr.map((p) => p.value)} foot={`Haziran: ${hr(frJun)}`} />
        <StatTile i={2} label="Çözüm Süresi (Ekim, Medyan)" value={dur(resOct * 24)} delta={`${num(resOct / resJul)}× arttı`} tone="serious"
          spark={res.map((p) => p.value)} sparkColor="var(--s-orange)" foot={`Temmuz: ${dur(resJul * 24)}`} />
        <StatTile i={3} label="Açık Talep" value={open.length} foot={`${reminders.length} tanesi müşteri yanıtı bekliyor`} />
        <StatTile i={4} label="Kapanışa 4 Gün ve Altı" value={closing} delta={closing ? "Takip Et" : undefined} tone="warn"
          foot="14 gün kuralına yaklaşan müşteri beklemeleri" />
      </div>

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
          <Panel i={6} title="İlk Dönüş Süresi" note="Aylık medyan, saat. Kasım devam ediyor (kesikli); açık taleplerde geçen süre alt sınırdır.">
            <AreaChart id="fr" points={fr.map((p) => ({ label: monthLabel(p.month), value: p.value, n: p.n }))}
              format={hr} partialLast ariaLabel="Aylık medyan ilk dönüş süresi (saat)" />
          </Panel>
          <Panel i={7} title="Çözüm Süresi" note="Talebin çözüldüğü aya göre medyan, gün.">
            <AreaChart id="res" points={res.map((p) => ({ label: monthLabel(p.month), value: p.value, n: p.n }))}
              format={(v) => `${num(v)} gün`} color="var(--s-orange)" partialLast ariaLabel="Aylık medyan çözüm süresi (gün)" />
          </Panel>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <div className="space-y-5">
          <Panel i={8} title="Zaman Nerede Kaybediliyor?" note="Yalnızca bekleme durumları: toplam süre, pay ve kümülatif oran (Pareto).">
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
          <Panel i={10} title="Öncelik Sırası İşliyor mu?" note="Dönüşler Highest → Lowest sırasıyla yapılmalı. Önceliğe göre medyan ilk dönüş:">
            <BarList
              rows={byPrio.map((p) => ({
                label: p.priority, hint: `${p.n} talep`, value: p.median ?? 0, color: "var(--primary)", text: dur(p.median),
              }))}
            />
            <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-body">
              {inverted
                ? `Highest taleplerin medyan dönüşü (${dur(highest)}), Medium’unkinden (${dur(medium)}) belirgin biçimde kısa değil: öncelik sırası pratikte işlemiyor.`
                : `Highest talepler (${dur(highest)}) Medium’dan (${dur(medium)}) daha hızlı karşılanıyor; öncelik sırası medyanda korunuyor. Tek tek taleplerde istisna çıkabilir (Statüler sayfasındaki uç durumlara bak).`}
            </p>
          </Panel>
          </div>
          <div className="space-y-5">
          <Panel i={9} title="Bir Durumda Bir Kez Ne Kadar Kalınıyor?" note="Durum başına ziyaret medyanı, yüksekten alçağa.">
            <Legend items={GROUP_LEGEND} />
            <BarList
              rows={stats.map((s) => ({
                label: STATUS_INFO[s.status].tr,
                hint: `${s.visits} ziyaret`,
                value: s.medianHours,
                color: groupColor[s.group],
                group: s.group,
                text: dur(s.medianHours),
              }))}
            />
          </Panel>
          <Panel i={11} title="Hangi Modülün Talepleri En Çok Bekliyor?" note="Bir talebin toplam bekleme süresinin (Destek + Müşteri + Satış) medyanı.">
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
          </div>
        </div>

        <Panel
          i={12}
          title="İşler Kişilere Nasıl Dağılıyor?"
          note="Analist: açık iş sayısı (müşteri yanıtı bekleyenler dâhil). Geliştirici: açık işlerin kalan eforu (adam/gün). Havuzdaki işler kimseye ait değildir."
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <h3 className="mb-3 text-[14px] font-semibold text-strong">Analistler</h3>
              <BarList
                rows={[
                  ...aRows.map((r) => ({ label: r.name, value: r.v, text: `${r.v} iş`, color: "var(--primary)" })),
                  { label: "Havuz (atanmamış)", hint: "otomatik atama bekliyor", value: analystPool.length, text: `${analystPool.length} iş`, color: "var(--s-gray)" },
                ]}
              />
              <p className="mt-4 text-[13px] text-body">
                En yüklü ile en az yüklü analist arasında <span className="font-semibold text-strong">{aSpread} işlik</span> fark var.{" "}
                <Link href="/ekip" className="font-medium text-primary-ink underline underline-offset-2">Yükü dağıtma önerisi</Link>
                {" · "}
                <Link href="/havuz" className="font-medium text-primary-ink underline underline-offset-2">Otomatik atama</Link>
              </p>
            </div>
            <div>
              <h3 className="mb-3 text-[14px] font-semibold text-strong">Geliştiriciler</h3>
              <BarList
                rows={dRows.map((r) => ({
                  label: r.name, hint: `kapasite ${r.cap} gün`, value: r.v, text: `${num(r.v)} gün`, color: "var(--primary)",
                }))}
                max={Math.max(...dRows.map((r) => r.cap))}
              />
              <p className="mt-4 text-[13px] text-body">
                Açık iş kapasiteyi doldurmuş durumda; geliştirmeyi bekleyen işler için{" "}
                <Link href="/sprint" className="font-medium text-primary-ink underline underline-offset-2">Sprint panosuna</Link> bak.
              </p>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
