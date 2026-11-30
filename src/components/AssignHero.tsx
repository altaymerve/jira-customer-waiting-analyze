import Link from "next/link";
import { CalendarDays, History, Wrench } from "lucide-react";
import { AvailabilityStrip } from "./Why";
import type { AgendaDay } from "@/lib/calendar";

/** Genel Bakış'ın öne çıkan bölümü: sistem bir işi hangi üç şeye bakarak kime atar, canlı bir örnekle. Sunucu bileşeni, durumsuz. */
export interface AssignHeroProps {
  /** Geçmişten öğrendiği tamamlanmış iş sayısı */
  historyCount: number;
  /** Teknik becerisi tanımlı kişi ve toplam beceri sayısı */
  skilledPeople: number;
  skillCount: number;
  /** Önümüzdeki 10 iş gününde izin, toplantı ya da eğitimde olan kişi ve toplam gün */
  offPeople: number;
  offDays: number;
  /** Canlı örnek: havuzdaki bir iş ve sistemin seçimi */
  example: {
    key: string;
    summary: string;
    person: string;
    headline: string;
    shares: { history: number; skill: number | null; availability: number };
    days: AgendaDay[];
  } | null;
  poolCount: number;
}

const Pillar = ({ icon: Icon, title, value, text }: { icon: typeof History; title: string; value: string; text: string }) => (
  <li className="rounded-lg bg-overlay p-4 shadow-raised">
    <div className="flex items-center gap-2 text-small font-semibold text-strong">
      <span className="inline-grid size-7 place-items-center rounded-md bg-primary-wash text-primary-ink">
        <Icon aria-hidden className="size-4" strokeWidth={1.75} />
      </span>
      {title}
    </div>
    <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-strong">{value}</p>
    <p className="mt-2 text-small leading-snug text-muted">{text}</p>
  </li>
);

export function AssignHero({ historyCount, skilledPeople, skillCount, offPeople, offDays, example, poolCount }: AssignHeroProps) {
  return (
    <section aria-labelledby="atama-uyum" className="mb-5 rounded-xl bg-surface p-2">
      <div className="px-3 pb-3 pt-3.5">
        <p className="text-micro font-semibold uppercase tracking-[0.08em] text-primary-ink">Otomatik Atama ve Uyum</p>
        <h2 id="atama-uyum" className="mt-1 text-[20px] font-semibold tracking-tight text-strong">İş, Doğru Kişiye Kendiliğinden Gider</h2>
        <p className="mt-1 max-w-[70ch] text-small leading-snug text-body">
          Sistem her işi üç şeye bakarak atar: kişinin geçmişte yaptığı benzer işlere, teknik becerisine ve takvimdeki müsaitliğine.
          Seçimin nedeni her zaman yazılıdır.
        </p>
      </div>

      <ul className="grid gap-2 md:grid-cols-3">
        <Pillar
          icon={History} title="Geçmiş İşler" value={`${historyCount} iş`}
          text="Tamamlanan işlerden öğrenir: talebe en çok benzeyen üç işe bakar (modül, konu, ifade, büyüklük, müşteri)."
        />
        <Pillar
          icon={Wrench} title="Teknik Beceri" value={`${skilledPeople} kişi · ${skillCount} beceri`}
          text="Talepten çıkan konuları (API, rapor, sayaç...) kişinin uzmanlık seviyesiyle eşleştirir; uyumun %30’u buradan gelir."
        />
        <Pillar
          icon={CalendarDays} title="Müsaitlik Takvimi" value={`${offPeople} kişi · ${offDays} gün`}
          text="Önümüzdeki 10 iş gününde izin, toplantı ya da eğitimde olanların kapasitesi azalır; uygun tarih buna göre kayar."
        />
      </ul>

      {example && (
        <div className="mt-2 rounded-lg bg-overlay p-4 shadow-raised">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1">
              <p className="text-micro font-semibold text-muted">Canlı Örnek</p>
              <p className="mt-1 text-small font-medium text-strong">
                <Link href={`/talep/${example.key}`} className="font-mono text-primary-ink underline-offset-2 hover:underline">{example.key}</Link>
                {" "}→ <span className="font-semibold">{example.person}</span>
              </p>
              <p className="mt-0.5 line-clamp-1 text-small text-muted" title={example.summary}>{example.summary}</p>
              <p className="mt-2 max-w-[75ch] text-small leading-snug text-body">{example.headline}</p>
            </div>
            <dl className="flex gap-2" aria-label="Puanın dayanakları">
              {[
                ["Geçmiş", example.shares.history],
                ["Beceri", example.shares.skill],
                ["Müsaitlik", example.shares.availability],
              ].map(([k, v]) => (
                <div key={String(k)} className="min-w-[4.5rem] rounded-lg bg-surface px-2.5 py-2">
                  <dt className="text-micro text-muted">{k}</dt>
                  <dd className="text-[18px] font-semibold tabular-nums text-strong">{v === null ? "–" : `%${v}`}</dd>
                </div>
              ))}
            </dl>
          </div>
          <AvailabilityStrip days={example.days} className="mt-3 max-w-xl" />
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/havuz"
              className="inline-flex h-9 items-center rounded-md bg-cta px-3.5 text-small font-semibold text-on-brand shadow-cta hover:brightness-95 pointer-coarse:h-11"
            >
              {poolCount} İşi Otomatik Ata
            </Link>
            <Link
              href="/atama"
              className="inline-flex h-9 items-center rounded-md bg-overlay px-3.5 text-small font-semibold text-strong shadow-sm hover:shadow-md pointer-coarse:h-11"
            >
              Atama Önerisini Dene
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
