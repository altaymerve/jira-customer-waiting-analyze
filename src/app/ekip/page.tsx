import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Accent, Avatar, BannerAlert, Badge, EmptyState, Glossary, GroupMark, PageHead, Panel, StatTile, TickMeter } from "@/components/ui";
import { TeamCalendar } from "@/components/Why";
import { agenda } from "@/lib/calendar";
import { analystOverview, openAnalystTickets } from "@/lib/capacity";
import { ANALYST_DEFAULT_CAPACITY, analystFactors, analystHistory, analysts, dataset, developerHistory, developerLoads, developers, little } from "@/lib/data";
import { availabilityText, dur, fmtDate, num, pct, sentenceCase } from "@/lib/format";
import { rebalanceAnalysts } from "@/lib/rebalance";
import { planSprint, sprintCandidates } from "@/lib/sprint";
import { STATUS_INFO } from "@/lib/statuses";

export const metadata = { title: "Ekip Yükü" };

export default function TeamPage() {
  const { tickets, nowMs } = dataset;
  const cap = ANALYST_DEFAULT_CAPACITY;
  const rows = analystOverview(tickets, analysts.map((a) => a.name), cap, little.lambdaPerAnalyst, nowMs, analystFactors);
  const person = (name: string) => analysts.find((a) => a.name === name)!;

  const totalOpen = rows.reduce((s, r) => s + r.load, 0);
  const totalCap = cap * analysts.length;
  const allFull = rows.every((r) => r.waitDays > 0);
  const earliest = rows[0];

  const plan = planSprint(sprintCandidates(tickets), developers, developerHistory, developerLoads());
  // Yük dağıtımı: en yüklüden en az yüklüye, yeni sahibiyle en uyumlu işi taşıyan öneriler
  const rb = rebalanceAnalysts(openAnalystTickets(tickets), analysts, analystHistory);
  const devCap = developers.reduce((s, d) => s + d.capacityDays, 0);
  const devLoad = developers.reduce((s, d) => s + (plan.loads[d.name] ?? 0), 0);

  const when = (days: number) => sentenceCase(availabilityText(days, nowMs));
  const dateOf = (days: number) => fmtDate(nowMs + days * 86_400_000);

  return (
    <>
      <PageHead
        eyebrow="Ekip Yükü"
        title={<>Ekip Ne Kadar <Accent>Dolu?</Accent></>}
        lede="Kim ne kadar dolu, yeni işi kim alabilir, geliştirici kapasitesi yetiyor mu: tek bakışta."
      />

      <Glossary className="-mt-4 mb-5" items={["uzerinde", "kapasite", "isGunu", "uygunTarih", "sprint"]} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          i={1} label="Analistlerin Üzerindeki İş" value={totalOpen}
          delta={totalOpen > totalCap ? `${num(totalOpen / totalCap)}× kapasite` : undefined} tone="serious"
          foot={`Dördü birlikte rahatça ${num(totalCap)} iş taşıyabilir (kişi başı ${num(cap)})`}
        />
        <StatTile
          i={2} label="Yeni İşi İlk Kim Alabilir?"
          value={earliest.waitDays === 0 ? "Şimdi" : Number.isFinite(earliest.waitDays) ? dateOf(earliest.waitDays) : "Yok"}
          foot={`${earliest.name}${earliest.waitDays > 0 && Number.isFinite(earliest.waitDays) ? ` · ${earliest.waitDays} gün sonra` : ""}`}
        />
        <StatTile
          i={3} label="Geliştiricilerde Dolu Adam/Gün" value={`${num(devLoad)} gün`}
          delta={devLoad >= devCap ? "Kapasite Dolu" : undefined} tone="critical"
          foot={`Toplam ${num(devCap)} adam/gün kapasiteden ${num(devLoad)}’i, devam eden işlerin kalan kısmıyla dolu`}
        />
        <StatTile
          i={4} label="Sprint'e Sığmayan İş" value={plan.unplaced.length}
          delta={plan.diff > 0 ? `${num(plan.diff)} gün fazla` : undefined} tone="serious"
          foot={`${plan.unplaced.length + plan.placed.length} adaydan ${plan.unplaced.length}’i; toplam ${num(plan.unplacedEffort)} adam/günlük iş sonraki sprinte kalır`}
        />
      </div>

      <div className="mb-5 grid gap-3">
        {allFull && (
          <BannerAlert tone="warn" title="Hiçbir Analist Yeni İş Alamıyor" i={5}>
            Herkesin üzerinde, rahatça taşıyabileceğinden ({num(cap)} iş) fazla iş var. En erken boşalan {earliest.name}: {availabilityText(earliest.waitDays, nowMs)}.
            Tarihler tahmindir: analistlerin kapanış hızının sabit kalacağı varsayılır.
          </BannerAlert>
        )}
        {plan.diff > 0 && (
          <BannerAlert tone="critical" title="Geliştirici Kapasitesi Yetmiyor" i={6}>
            Geliştirmeye hazır işler, boş kapasiteden {num(plan.diff)} adam/gün fazla. Ayrıntı için{" "}
            <Link href="/sprint" className="font-medium text-primary-ink underline underline-offset-2">Sprint Planı</Link>.
          </BannerAlert>
        )}
      </div>

      <Panel
        i={6}
        title="Müsaitlik Takvimi"
        note="Önümüzdeki 10 iş günü: kim hangi gün izinli, toplantıda ya da eğitimde. Atama puanı, uygun tarih ve sprint kapasitesi bu takvime göre hesaplanır."
        padded={false}
      >
        <div className="mx-4 mb-4 sm:mx-5">
          <TeamCalendar rows={[...analysts, ...developers].map((p) => ({ name: p.name, fullName: p.fullName, role: p.role, days: agenda(p, nowMs) }))} />
        </div>
      </Panel>

      <Panel
        i={7}
        title="Analistler"
        note={`Her kutucuk 1 iş. Kırmızı kutucuklar, kişinin rahatça taşıyabileceğinin (${num(cap)} iş) üstündeki işlerdir. Satıra tıklayınca işler açılır.`}
        padded={false}
      >
        <ul className="mx-4 mb-4 space-y-2 rounded-xl bg-surface p-2 sm:mx-5">
          {rows.map((r) => {
            const p = person(r.name);
            const free = r.waitDays === 0;
            return (
              <li key={r.name} className="rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                <details>
                  <summary className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-3 pointer-coarse:min-h-11">
                    <Avatar name={r.name} size={40} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-strong">{r.name}</span>
                      <span title={p.modules.join(" · ")} className="block truncate text-[12.5px] text-muted">{p.modules.join(" · ")}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge tone={free ? "ok" : "serious"}>{when(r.waitDays)}</Badge>
                      <Icon name="chevron" size={16} className="chev t-brand text-muted" />
                    </span>
                    <span className="col-span-3 sm:col-start-2 sm:col-span-2">
                      <span className="mb-1.5 flex justify-between gap-2 text-[12.5px] text-body">
                        <span>Şu an üzerinde</span>
                        <span className="text-strong">{r.load} iş <span className="font-normal text-muted">· rahat kapasite {num(cap)}</span></span>
                      </span>
                      <TickMeter capacity={cap} base={r.load} label={`${r.name} üzerindeki iş`} valueText={`${r.load} iş var, rahat kapasite ${num(cap)}`} />
                    </span>
                  </summary>
                  <div className="mt-4 sm:pl-[3.5rem]">
                    {r.tickets.length === 0 ? (
                      <p className="text-[13px] text-muted">Üzerinde iş yok.</p>
                    ) : (
                      <ul className="panel-sunken divide-y divide-line">
                        {r.tickets.map(({ ticket: t, status, hoursInStatus }) => {
                          const info = STATUS_INFO[status];
                          return (
                            <li key={t.key} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 px-4 py-3">
                              <Link href={`/talep/${t.key}`} className="font-mono text-[12px] text-primary-ink underline-offset-2 hover:underline">
                                {t.key}
                              </Link>
                              <span className="min-w-0">
                                <span title={t.summary} className="block truncate text-[13.5px] text-strong">{t.summary}</span>
                                <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                                  <GroupMark group={info.group} size={9} />
                                  {info.tr} · {t.customer} · {t.priority}
                                </span>
                              </span>
                              <span className="text-[12.5px] text-body">{dur(hoursInStatus)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel
        i={7}
        className="mt-5"
        title="Yükü Dağıt"
        note="Önerilen iş taşımaları: en yüklü analistten en az yüklüye, yeni sahibiyle en uyumlu iş seçilir; fark 2 işin altına inene kadar sürer. Uygulanmaz, ekip liderinin kararıdır."
      >
        {rb.moves.length === 0 ? (
          <EmptyState icon="check" title="Yük Zaten Dengeli">En yüklü ve en az yüklü analist arasındaki fark 2 işten az.</EmptyState>
        ) : (
          <>
            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              {[{ t: "Şimdi", c: rb.before, s: rb.spreadBefore }, { t: "Öneriler uygulanırsa", c: rb.after, s: rb.spreadAfter }].map((x) => (
                <div key={x.t} className="rounded-md bg-sunken px-4 py-3">
                  <div className="flex items-baseline justify-between text-[12.5px] text-muted">
                    <span>{x.t}</span>
                    <span>en yüklü − en az yüklü: <span className="font-semibold text-strong">{x.s}</span> iş</span>
                  </div>
                  <p className="mt-1 text-[14px] text-strong">
                    {Object.entries(x.c).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v}`).join(" · ")}
                  </p>
                </div>
              ))}
            </div>
            <ul className="space-y-2 rounded-xl bg-surface p-2">
              {rb.moves.map((m) => (
                <li key={m.ticket.key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                  <span className="min-w-0">
                    <Link href={`/talep/${m.ticket.key}`} className="font-mono text-[12.5px] text-primary-ink underline-offset-2 hover:underline">{m.ticket.key}</Link>
                    <span className="ml-2 text-[14px] text-strong">{m.ticket.summary}</span>
                    <span className="mt-0.5 block text-[12.5px] text-muted">{m.ticket.module} · {m.ticket.customer} · {m.ticket.priority}</span>
                  </span>
                  <span className="text-right text-[13px] text-body">
                    <span className="block font-medium text-strong">{m.from} → {m.to}</span>
                    <span className="block text-[12px] text-muted">uyum {pct(m.fitFrom)} → {pct(m.fitTo)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      <Panel
        i={8}
        className="mt-5"
        title="Geliştiriciler"
        note="Yük = devam eden geliştirme işlerinin kalan kısmı (adam/gün). Her kutucuk 1 adam/gün; renkli parça Sprint Planı taslağıyla eklenenler."
      >
        <ul className="grid gap-2 rounded-xl bg-surface p-2 md:grid-cols-2">
          {developers.map((d) => {
            const load = plan.loads[d.name] ?? 0;
            const used = plan.used[d.name] ?? 0;
            const mine = plan.placed.filter((x) => x.pick.person.name === d.name);
            return (
              <li key={d.id} className="flex h-full flex-col rounded-lg bg-overlay p-3.5 shadow-raised">
                <div className="flex items-center gap-3">
                  <Avatar name={d.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium text-strong">{d.name}</div>
                    <div title={d.modules.join(" · ")} className="truncate text-[12.5px] text-muted">{d.modules.join(" · ")}</div>
                  </div>
                  <span className="text-right text-[13px] text-body">
                    <span className="font-semibold text-strong">{num(used)}</span> / {d.capacityDays}
                  </span>
                </div>
                <div className="mt-3">
                  <TickMeter
                    capacity={d.capacityDays} base={load} added={Math.max(0, used - load)}
                    label={`${d.name} kapasitesi`} valueText={`${num(used)} / ${d.capacityDays} adam/gün dolu, şu an üzerinde ${num(load)}`}
                  />
                </div>
                <p className="mt-auto pt-3 text-[12.5px] text-muted">
                  Şu an üzerinde {num(load)} adam/gün · sprint taslağında {mine.length} iş ({num(mine.reduce((s, x) => s + x.ticket.effortDays, 0))} gün) · kalan boşluk{" "}
                  {num(Math.max(0, d.capacityDays - used), 2)} gün
                </p>
              </li>
            );
          })}
        </ul>
      </Panel>

      <Panel i={9} className="mt-5">
        <p className="text-[13px] leading-relaxed text-muted">
          Analistin rahatça taşıyabileceği iş sayısı geçmişten hesaplanır: bir analist günde ortalama {num(little.lambdaPerAnalyst, 2)} iş bitirmiş ve her iş analistte tipik {num(little.medianDays)} gün kalmış, yani aynı anda yaklaşık {num(cap)} iş. Bu sayı Atama Önerisi sayfasından değiştirilebilir. Geliştiricinin kapasitesi, sprint başına kaç adam/gün iş alabileceğine dair bir varsayımdır. Tarihler tahmindir.
        </p>
      </Panel>
    </>
  );
}
