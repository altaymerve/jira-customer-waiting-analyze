"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  SCORE_FORMULA, WEIGHTS, daysUntilAvailable, detectTags, estimateEffort, rankAssignees, scoreBreakdown,
  type HistoryItem, type Query,
} from "@/lib/assign";
import type { Durations } from "@/lib/durations";
import { availabilityText, dur, num, pct, sentenceCase } from "@/lib/format";
import { METRICS, similarJobStats, speedScore } from "@/lib/similarStats";
import { CUSTOMERS, MODULES, PRIORITIES, type Customer, type ModuleName, type Person, type Priority } from "@/lib/types";
import { Icon } from "./Icon";
import { Avatar, BannerAlert, Badge, EmptyState, Panel, Ring, Segmented, TickMeter } from "./ui";

const field =
  "w-full min-h-11 rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-[15px] text-strong placeholder:text-muted focus:border-primary";
const label = "mb-2 block text-[13px] font-medium text-body";

const PART_LABEL: Record<keyof typeof WEIGHTS, string> = {
  module: "Modül", tags: "Teknik etiket", text: "Metin", effort: "Efor", customer: "Müşteri",
};

export function AssignForm({
  history, people, loads, defaultCapacity, lambdaPerDay, medianDays, nowMs, durations,
}: {
  /** Tamamlanan işlerin aşama süreleri (talep no → saat) */
  durations: Record<string, Durations>;
  history: HistoryItem[];
  /** Yalnızca analistler (BR-07) */
  people: Person[];
  /** Analist başına açık iş sayısı (BR-02) */
  loads: Record<string, number>;
  /** Little Yasası ile hesaplanan varsayılan kapasite (analist başına açık iş) */
  defaultCapacity: number;
  /** Analist başına günde kapanan iş (λ) */
  lambdaPerDay: number;
  /** İşlerin analist durumlarında geçirdiği ortanca gün (W) */
  medianDays: number;
  /** "Şimdi" (sahte verinin sabit zamanı) */
  nowMs: number;
}) {
  const [summary, setSummary] = useState("EPİAŞ’a giden sayaç verisinde zaman damgası kayıyor, servis cevabı gecikince kayıt tekrar gönderiliyor");
  const [module, setModule] = useState<ModuleName>("Entegrasyonlar");
  const [priority, setPriority] = useState<Priority>("High");
  const [customer, setCustomer] = useState<Customer>("EDAŞ-A");
  const [effort, setEffort] = useState(3);
  const [off, setOff] = useState<string[]>([]);
  // Uyum ağırlığı (%). Yalnızca bu sayfanın durumunda tutulur: sayfa yenilenince varsayılana (%40) döner.
  const [fitPct, setFitPct] = useState(Math.round(SCORE_FORMULA.fit * 100));
  const fitW = fitPct / 100;
  const availPct = 100 - fitPct;
  // Analist kapasitesi (açık iş sayısı). Yalnızca sayfa durumunda: yenilenince Little varsayılanına döner.
  const [capacity, setCapacity] = useState(defaultCapacity);

  const detected = useMemo(() => detectTags(summary), [summary]);
  const tags = detected.filter((t) => !off.includes(t));
  const q: Query = { summary, module, priority, customer, effortDays: effort, tags };

  const ranked = useMemo(() => rankAssignees(q, history, people, loads, fitW, capacity), [summary, module, priority, customer, effort, off, fitW, capacity]); // eslint-disable-line react-hooks/exhaustive-deps
  const estimate = useMemo(() => estimateEffort(q, history), [summary, module, customer, off]); // eslint-disable-line react-hooks/exhaustive-deps
  // Benzer 5 tamamlanmış işte aşama süreleri; kişi başına hız puanı bunlarla kıyaslanır.
  const similar = useMemo(() => similarJobStats(q, history, durations, 5), [summary, module, priority, customer, effort, off]); // eslint-disable-line react-hooks/exhaustive-deps
  const speedOf = (r: { matches: { item: { key: string } }[] }) =>
    speedScore(
      r.matches.map((m) => durations[m.item.key]?.analysisH).filter((x): x is number => Number.isFinite(x)),
      similar.jobs.map((j) => j.durations.analysisH),
    );
  const best = ranked[0];
  const bd = (r: { score: number; fit: number }) => scoreBreakdown(r, fitW);
  const bestParts = bd(best);
  // Her analist için tahmini uygun tarih: yeni iş alabilene kadar gün (0 = şimdi).
  const wait = (r: { load: number }) => daysUntilAvailable(r.load, capacity, lambdaPerDay);
  const phrase = (r: { load: number }) => availabilityText(wait(r), nowMs);
  const when = (r: { load: number }) => sentenceCase(phrase(r));
  const allFull = ranked.every((r) => wait(r) > 0);
  const bestFit = allFull ? [...ranked].sort((a, b) => b.fit - a.fit)[0] : null;
  const earliest = allFull ? [...ranked].sort((a, b) => wait(a) - wait(b) || b.score - a.score)[0] : null;
  const capNote =
    capacity < 1 ? "Rahat kapasite 1 işin altında: kimse yeni iş alamaz, herkes dolu görünür."
    : capacity > 6 ? "Rahat kapasite çok yüksek: herkes müsait görünür, iş yükü puanı neredeyse etkilemez."
    : null;
  const weightNote =
    fitPct === 0 ? "Yalnızca müsaitlik sayılıyor: geçmiş işlerdeki deneyim puana hiç katılmıyor."
    : fitPct === 100 ? "Yalnızca uyum sayılıyor: kişinin mevcut iş yükü puana hiç katılmıyor."
    : fitPct < 20 ? "Uyum çok düşük ağırlıkta: deneyimi olmayan ama boş kişiler öne çıkabilir."
    : fitPct > 80 ? "Müsaitlik çok düşük ağırlıkta: dolu kişiler de öne çıkabilir."
    : null;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
      <Panel i={1} title="Yeni Talep" note="Bilgileri değiştir, öneri anında güncellenir.">
        <form onSubmit={(e) => e.preventDefault()} className="space-y-5">
          <div>
            <label htmlFor="summary" className={label}>Talep Özeti</label>
            <textarea id="summary" rows={4} value={summary} onChange={(e) => setSummary(e.target.value)} className={`${field} resize-y leading-snug`} />
          </div>
          <div>
            <label htmlFor="module" className={label}>Modül</label>
            <select id="module" value={module} onChange={(e) => setModule(e.target.value as ModuleName)} className={field}>
              {MODULES.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <span className={label}>Öncelik</span>
            <Segmented label="Öncelik" options={PRIORITIES} value={priority} onChange={setPriority} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cust" className={label}>Müşteri</label>
              <select id="cust" value={customer} onChange={(e) => setCustomer(e.target.value as Customer)} className={field}>
                {CUSTOMERS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="effort" className={label}>Tahmini iş süresi (iş günü)</label>
              <input id="effort" type="number" min={0.5} max={30} step={0.5} value={effort}
                onChange={(e) => setEffort(Math.max(0.5, Number(e.target.value) || 0.5))} className={`${field} tabular-nums`} />
            </div>
          </div>
          {estimate !== null && (
            <p className="-mt-2 text-[13px] text-muted">
              Benzer 5 işin ortancası: <span className="text-body">{num(estimate)} gün</span>
              {estimate !== effort && (
                <button type="button" onClick={() => setEffort(estimate)} className="ml-2 min-h-8 font-medium text-primary-ink underline underline-offset-2 pointer-coarse:min-h-11">
                  Bunu Kullan
                </button>
              )}
            </p>
          )}
          <div>
            <span className={label}>Metinden Bulunan Teknik Etiketler</span>
            {detected.length === 0 ? (
              <p className="text-[13px] text-muted">Etiket bulunamadı; modül ve metin benzerliği kullanılır.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {detected.map((t) => {
                  const on = !off.includes(t);
                  return (
                    <li key={t}>
                      <button type="button" aria-pressed={on}
                        onClick={() => setOff((o) => (on ? [...o, t] : o.filter((x) => x !== t)))}
                        className={`t-brand min-h-9 rounded-full px-3 text-[13px] pointer-coarse:min-h-11 ${
                          on ? "bg-primary-wash font-medium text-primary-ink" : "bg-surface text-muted line-through"
                        }`}>
                        {t}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-2 text-[12px] text-muted">Yanlış bulunan etiketi tıklayarak devre dışı bırak.</p>
          </div>
          <div>
            <label htmlFor="fitw" className={label}>Puan Ağırlığı</label>
            <input id="fitw" type="range" min={0} max={100} step={5} value={fitPct}
              onChange={(e) => setFitPct(Number(e.target.value))}
              aria-valuetext={`%${fitPct} uyum, %${availPct} müsaitlik`}
              className="h-6 w-full cursor-pointer accent-[var(--primary)] pointer-coarse:h-11" />
            <div className="mt-1 flex justify-between text-[13px] tabular-nums text-body">
              <span>Uyum <span className="font-semibold text-strong">%{fitPct}</span></span>
              <span>Müsaitlik <span className="font-semibold text-strong">%{availPct}</span></span>
            </div>
            <p className="mt-2 text-[12px] text-muted">
              Varsayılan %{Math.round(SCORE_FORMULA.fit * 100)} uyum, %{Math.round(SCORE_FORMULA.availability * 100)} müsaitlik. Sayfa yenilenince varsayılana döner; Sprint Planı her zaman varsayılanı kullanır.
            </p>
            {weightNote && <p className="mt-1.5 text-[12px] font-medium text-body">{weightNote}</p>}
          </div>
          <div>
            <label htmlFor="cap" className={label}>Aynı anda taşıyabileceği iş (analist başına)</label>
            <input id="cap" type="range" min={0.5} max={10} step={0.1} value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              aria-valuetext={`Analist başına aynı anda ${num(capacity)} iş`}
              className="h-6 w-full cursor-pointer accent-[var(--primary)] pointer-coarse:h-11" />
            <div className="mt-1 flex justify-between text-[13px] text-body">
              <span>Analist başına <span className="font-semibold text-strong">{num(capacity)}</span> iş</span>
              {capacity !== defaultCapacity && (
                <button type="button" onClick={() => setCapacity(defaultCapacity)} className="min-h-8 font-medium text-primary-ink underline underline-offset-2 pointer-coarse:min-h-11">
                  Varsayılana Dön
                </button>
              )}
            </div>
            <p className="mt-2 text-[12px] leading-snug text-muted">
              Varsayılan {num(defaultCapacity)} iş: geçmişte bir analist günde ortalama {num(lambdaPerDay, 2)} iş bitirmiş ve her iş analistte ortanca {num(medianDays)} gün kalmış; bu yüzden aynı anda yaklaşık {num(defaultCapacity)} iş taşıması beklenir. “Şu an üzerinde” sayısı, analistin bitirmediği işlerdir (müşteri yanıtı bekleyenler dâhil). Sayfa yenilenince varsayılana döner.
            </p>
            {capNote && <p className="mt-1.5 text-[12px] font-medium text-body">{capNote}</p>}
          </div>
        </form>
      </Panel>

      <div aria-live="polite" className="space-y-5">
        {allFull && bestFit && earliest && (
          <BannerAlert tone="warn" title="Herkes Dolu" i={1}>
            <p>
              Şu an hiçbir analist yeni iş alamıyor (rahatça taşıyabileceği {num(capacity)} iş).{" "}
              <span className="font-medium text-strong">Uyumu en yüksek: {bestFit.person.name}</span>, {phrase(bestFit)}.{" "}
              <span className="font-medium text-strong">En erken boşalan: {earliest.person.name}</span>, {phrase(earliest)}.
              {bestFit.person.id === earliest.person.id
                ? " İkisi aynı kişi: işi ona vermek hem uyumlu hem en hızlı çözüm."
                : " Acil değilse uyumlu olanı bekleyin; acilse en erken boşalana verin."}
            </p>
            <p className="mt-1.5 text-[12px] text-muted">Tarihler tahmindir: analistlerin kapanış hızının sabit kalacağı varsayılır.</p>
          </BannerAlert>
        )}
        <div className="panel rise relative overflow-hidden p-6" style={{ ["--i" as string]: 2 }}>
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-48 rounded-full bg-primary-wash blur-2xl" />
          <div className="relative flex flex-wrap items-center gap-5">
            <Ring value={best.score / 100} size={84} stroke={7}>
              <span className="text-[24px] font-semibold leading-none tracking-tight text-strong tabular-nums">{bestParts.total}</span>
            </Ring>
            <div className="min-w-0 flex-1">
              <Badge tone="primary">Önerilen Kişi</Badge>
              <div className="mt-2 flex items-center gap-3">
                <Avatar name={best.person.name} size={40} />
                <h2 className="text-[26px] font-semibold tracking-[-0.02em]">{best.person.name}</h2>
              </div>
              <p className="mt-2 text-[14px] font-medium text-strong">
                {bestParts.total} puan = Uyum katkısı {bestParts.fit} + Müsaitlik katkısı {bestParts.availability}
              </p>
              <p className="mt-1.5 text-[13.5px] text-body">
                {best.experience} tamamlanmış işten, en benzer {best.matches.length} tanesine göre. {best.person.modules.join(" · ")}
              </p>
              <p className="mt-1 text-[13px] text-muted">{when(best)}</p>
            </div>
          </div>
        </div>

        <Panel
          i={3}
          title="Benzer İşler Ne Kadar Sürdü?"
          note={`Bu talebe en çok benzeyen ${similar.jobs.length} tamamlanmış işin ortanca süreleri (takvim saati). Geçmiş iş yoksa kutular boş kalır.`}
        >
          {similar.jobs.length === 0 ? (
            <EmptyState title="Benzer tamamlanmış iş bulunamadı">Süre tahmini için geçmiş gerekir.</EmptyState>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {METRICS.map((m) => (
                  <div key={m.id} className="rounded-md bg-sunken px-3 py-2.5">
                    <dt className="text-[12px] text-muted">{m.label}</dt>
                    <dd className="mt-0.5 text-[16px] font-semibold text-strong">{similar.medians[m.id] === null ? "—" : dur(similar.medians[m.id]!)}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-[12.5px] leading-snug text-muted">
                Dayandığı işler:{" "}
                {similar.jobs.map((j, i) => (
                  <span key={j.item.key}>
                    {i > 0 && ", "}
                    <Link href={`/talep/${j.item.key}`} className="font-mono text-primary-ink underline-offset-2 hover:underline">{j.item.key}</Link> {pct(j.total)}
                  </span>
                ))}
                . Hız puanı: kişinin kendi benzer işlerindeki analiz süresinin bu ortancayla kıyası (50 = aynı hız, yüksek = daha hızlı).
              </p>
            </>
          )}
        </Panel>

        <Panel i={3} title="Tüm Adaylar" note="Kişiye tıklayınca en benzer geçmiş işleri görürsün." padded={false}>
          <p className="px-4 pb-2 text-[13px] text-body sm:px-5">
            Puan = %{fitPct} uyum + %{availPct} müsaitlik
          </p>
          <ol className="mx-4 mb-4 space-y-2 rounded-xl bg-surface p-2 sm:mx-5">
            {ranked.map((r, i) => (
              <li key={r.person.id} className="rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                <details open={i === 0}>
                  <summary className="grid grid-cols-[2rem_auto_1fr_auto] items-center gap-x-3 gap-y-3">
                    <span className="text-[13px] font-medium tabular-nums text-muted">{i + 1}</span>
                    <Avatar name={r.person.name} />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-strong">{r.person.name}</span>
                      <span className="block truncate text-[12.5px] text-muted">{r.person.modules.join(" · ")}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="text-[22px] font-semibold tabular-nums leading-none text-strong">{bd(r).total}</span>
                      <Icon name="chevron" size={16} className="chev t-brand text-muted" />
                    </span>
                    <span className="col-span-3 col-start-2 text-[12.5px] text-muted">
                      {bd(r).total} puan = Uyum katkısı {bd(r).fit} + Müsaitlik katkısı {bd(r).availability}
                      {" · "}{when(r)}
                      {" · "}Hız puanı {(() => { const sp = speedOf(r); return sp === null ? "—" : Math.round(sp); })()}
                    </span>
                    <span className="col-span-3 col-start-2 grid grid-cols-2 gap-x-5">
                      <Meter name="Benzer İşlerle Uyum" value={r.fit} text={pct(r.fit)} />
                      <span className="block">
                        <span className="flex justify-between gap-2 text-[12.5px] text-body">
                          <span>Müsaitlik</span>
                          <span className="text-strong">{num(r.load)} iş var · rahat kapasite {num(r.capacity)}</span>
                        </span>
                        <span className="mt-2 block">
                          <TickMeter
                            capacity={r.capacity}
                            base={r.load}
                            label={`${r.person.name} üzerindeki iş`}
                            valueText={`${num(r.load)} iş var, rahat kapasite ${num(r.capacity)}`}
                          />
                        </span>
                      </span>
                    </span>
                  </summary>
                  <div className="mt-4 sm:pl-[3.75rem]">
                    {r.matches.length === 0 ? (
                      <EmptyState title="Bu kişinin tamamlanmış işi yok">
                        Uyum hesaplanamadığı için puan yalnızca müsaitliğe dayanır.
                      </EmptyState>
                    ) : (
                      <ul className="panel-sunken divide-y divide-line">
                        {r.matches.map((m) => (
                          <li key={m.item.key} className="t-brand grid grid-cols-[auto_1fr_auto] gap-x-3 px-4 py-3 first:rounded-t-md last:rounded-b-md hover:bg-raised">
                            <Link href={`/talep/${m.item.key}`} className="font-mono text-[12px] text-primary-ink underline-offset-2 hover:underline">
                              {m.item.key}
                            </Link>
                            <span className="text-[13.5px] text-strong">
                              <Link href={`/talep/${m.item.key}`} className="hover:text-primary-ink">{m.item.summary}</Link>
                              <span className="mt-0.5 block text-[12px] text-muted">
                                {(Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[])
                                  .filter((k) => m.parts[k] > 0)
                                  .map((k) => `${PART_LABEL[k]} ${pct(m.parts[k])}`)
                                  .join(" · ")}
                              </span>
                            </span>
                            <span className="text-[14px] font-semibold tabular-nums text-strong">{pct(m.total)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </Panel>

        <p className="max-w-[70ch] px-1 text-[12.5px] leading-relaxed text-muted">
          Puan = %{fitPct} × uyum + %{availPct} × müsaitlik. Uyum, kişinin tamamladığı işlerden
          talebe en çok benzeyen üçünün ortalamasıdır (az deneyimde hafif düşürülür). Benzerlik: modül {pct(WEIGHTS.module)}, teknik
          etiket {pct(WEIGHTS.tags)}, metin {pct(WEIGHTS.text)}, iş süresi yakınlığı {pct(WEIGHTS.effort)}, müşteri {pct(WEIGHTS.customer)}.
          Bu bir ön analizdir; karar sprint toplantısındadır.
        </p>
      </div>
    </div>
  );
}

function Meter({ name, value, text }: { name: string; value: number; text: string }) {
  return (
    <span className="block">
      <span className="flex justify-between gap-2 text-[12.5px] text-body">
        <span>{name}</span>
        <span className="text-strong">{text}</span>
      </span>
      <span className="mt-1.5 block h-1.5 rounded-full bg-sunken">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, value * 100)}%` }} />
      </span>
    </span>
  );
}
