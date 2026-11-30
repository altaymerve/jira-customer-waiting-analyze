import Link from "next/link";
import type { AgendaDay, DayState } from "@/lib/calendar";
import type { WhyPerson } from "@/lib/explain";
import { SKILL_SHARE_PCT } from "@/lib/explain";
import { cn } from "@/lib/utils";

/** Takvim durumu: renk + harf birlikte (renk tek başına anlam taşımaz). */
const DAY: Record<DayState, { cls: string; mark: string; name: string }> = {
  musait: { cls: "bg-success-wash text-success", mark: "", name: "Müsait" },
  izin: { cls: "bg-danger-wash text-danger", mark: "İ", name: "İzinli" },
  toplanti: { cls: "bg-warning-wash text-warning", mark: "T", name: "Toplantıda" },
  egitim: { cls: "bg-primary-wash text-primary-ink", mark: "E", name: "Eğitimde" },
};

/**
 * Önümüzdeki iş günleri: kim hangi gün müsait. Her kutu bir iş günü; müsait olmayan günde neden harfle yazılır
 * (İ izin, T toplantı, E eğitim) ve üzerine gelince tam açıklama çıkar. Ekran okuyucu tüm günleri sırayla okur.
 */
export function AvailabilityStrip({ days, className }: { days: AgendaDay[]; className?: string }) {
  const off = days.filter((d) => d.state !== "musait").length;
  return (
    <div className={className}>
      <ul
        aria-label={`Müsaitlik takvimi: ${days.length} iş gününün ${days.length - off}'i müsait`}
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((d) => {
          const s = DAY[d.state];
          return (
            <li
              key={d.iso}
              title={`${d.label}: ${s.name}${d.note ? ` (${d.note})` : ""}`}
              className={cn("flex min-w-0 flex-col items-center rounded-md px-0.5 py-1 text-center leading-tight", s.cls)}
            >
              <span className="text-micro opacity-80">{d.weekday}</span>
              <span className="text-small font-semibold tabular-nums">{d.day}</span>
              <span className="h-3 text-micro font-bold">{s.mark}</span>
              <span className="sr-only">{`${d.label}: ${s.name}${d.note ? `, ${d.note}` : ""}`}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-micro text-muted">
        <span className="font-semibold text-success">Yeşil</span> müsait · <span className="font-semibold text-danger">İ</span> izin ·{" "}
        <span className="font-semibold text-warning">T</span> toplantı · <span className="font-semibold text-primary-ink">E</span> eğitim
      </p>
    </div>
  );
}

function Block({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h4 className="text-small font-semibold text-strong">{title}</h4>
      {note && <p className="text-small leading-snug text-muted">{note}</p>}
      {children}
    </section>
  );
}

const LEVEL_DOTS = (n: number) => "●".repeat(n) + "○".repeat(3 - n);

/**
 * "Neden Bu Kişi?": seçilme gerekçesi. Üç dayanak ve her birinin kanıtı:
 * hangi geçmiş işlere benzediği (talep numarası, benzerlik, nedenleri), hangi teknik konularda becerisi olduğu,
 * önümüzdeki iş günlerinde müsait olup olmadığı. Sunucuda ya da istemcide çizilebilir (durumsuz).
 */
export function WhyPersonView({ why, className }: { why: WhyPerson; className?: string }) {
  return (
    <div className={cn("space-y-4", className)}>
      <p className="rounded-lg bg-surface p-3 text-small leading-snug text-strong">{why.headline}</p>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Puanın dayanakları">
        {[
          { label: "Geçmiş İşler", v: why.shares.history },
          { label: "Teknik Beceri", v: why.shares.skill },
          { label: "Müsaitlik", v: why.shares.availability },
        ].map((x) => (
          <div key={x.label} className="rounded-lg bg-surface p-2.5">
            <div className="text-micro text-muted">{x.label}</div>
            <div className="text-[18px] font-semibold tabular-nums text-strong">{x.v === null ? "–" : `%${x.v}`}</div>
          </div>
        ))}
      </div>
      <p className="-mt-2 text-micro text-muted">
        Uyumun %{100 - SKILL_SHARE_PCT}’i geçmiş işlerden, %{SKILL_SHARE_PCT}’u teknik beceriden gelir. Müsaitlik yük ve takvimden hesaplanır.
      </p>

      <Block title="Benzer İşler" note={why.jobsNote}>
        {why.jobs.length > 0 && (
          <ul className="space-y-2">
            {why.jobs.map((j) => (
              <li key={j.key} className="rounded-lg bg-overlay p-2.5 shadow-raised">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/talep/${j.key}`} className="font-mono text-micro text-primary-ink underline-offset-2 hover:underline">{j.key}</Link>
                  <span className="inline-flex h-5 items-center rounded-sm bg-primary-wash px-1.5 text-micro font-semibold tabular-nums text-primary-ink">
                    %{j.pct} benzer
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-small font-medium leading-snug text-strong" title={j.summary}>{j.summary}</p>
                <p className="mt-1 text-micro text-muted">{j.module} · {new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(j.effortDays)} adam/gün</p>
                {j.reasons.length > 0 && (
                  <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Benzerlik nedenleri">
                    {j.reasons.map((r) => (
                      <li key={r} className="rounded-sm bg-raised px-1.5 py-0.5 text-micro text-body">{r}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Teknik Beceriler" note={why.skillNote}>
        {why.skills.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {why.skills.map((s) => (
              <li
                key={s.tag}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-small",
                  s.matched ? "bg-primary-wash text-primary-ink" : "border border-dashed border-line-strong text-muted",
                )}
              >
                <span className="font-medium">{s.tag}</span>
                <span aria-hidden className="text-micro tracking-wider">{LEVEL_DOTS(s.level)}</span>
                <span className="text-micro">{s.levelLabel}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block title="Müsaitlik" note={`${why.loadText}. ${why.calendar.sentence}`}>
        <AvailabilityStrip days={why.calendar.days} />
      </Block>
    </div>
  );
}

/** Becerileri seviye noktalarıyla gösteren rozetler (ekip kartlarında). Seviye: ●●● uzman, ●●○ iyi, ●○○ temel. */
export function SkillChips({ skills, className }: { skills: { tag: string; level: 1 | 2 | 3 }[]; className?: string }) {
  const NAME = ["", "Temel", "İyi", "Uzman"];
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Teknik beceriler">
      {[...skills].sort((a, b) => b.level - a.level || a.tag.localeCompare(b.tag, "tr")).map((s) => (
        <li key={s.tag} title={`${s.tag}: ${NAME[s.level]}`} className="inline-flex items-center gap-1.5 rounded-md bg-primary-wash px-2 py-0.5 text-small text-primary-ink">
          <span className="font-medium">{s.tag}</span>
          <span aria-hidden className="text-micro tracking-wider">{LEVEL_DOTS(s.level)}</span>
          <span className="sr-only">{NAME[s.level]}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Ekip takvimi: satırlar kişiler, sütunlar önümüzdeki iş günleri. Kim hangi gün müsait olmadığı (izin, toplantı, eğitim) tek bakışta.
 * Atama puanı, uygun tarih ve geliştirici sprint kapasitesi bu takvimden hesaplanır.
 */
export function TeamCalendar({ rows }: { rows: { name: string; fullName: string; role: string; days: AgendaDay[] }[] }) {
  const header = rows[0]?.days ?? [];
  return (
    <div className="overflow-hidden rounded-xl bg-surface p-2">
      <div role="table" aria-label="Ekip müsaitlik takvimi" className="space-y-1">
        <div role="row" className="grid items-end gap-1 px-1" style={{ gridTemplateColumns: `minmax(7rem, 11rem) repeat(${header.length}, minmax(0, 1fr))` }}>
          <span role="columnheader" className="text-micro text-muted">Kişi</span>
          {header.map((d) => (
            <span key={d.iso} role="columnheader" className="text-center text-micro leading-tight text-muted">
              {d.weekday}<br /><span className="font-semibold tabular-nums text-body">{d.day}</span>
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.name} role="row" className="grid items-center gap-1 rounded-lg bg-overlay p-1.5 shadow-raised" style={{ gridTemplateColumns: `minmax(7rem, 11rem) repeat(${r.days.length}, minmax(0, 1fr))` }}>
            <span role="rowheader" className="min-w-0 pr-1">
              <span className="block truncate text-small font-medium text-strong">{r.fullName}</span>
              <span className="block text-micro text-muted">{r.role}</span>
            </span>
            {r.days.map((d) => {
              const s = DAY[d.state];
              return (
                <span
                  key={d.iso}
                  role="cell"
                  title={`${r.fullName} · ${d.label}: ${s.name}${d.note ? ` (${d.note})` : ""}`}
                  className={cn("flex h-8 items-center justify-center rounded-md text-small font-bold", s.cls)}
                >
                  {s.mark || <span aria-hidden className="size-1.5 rounded-full bg-current opacity-60" />}
                  <span className="sr-only">{`${d.label}: ${s.name}${d.note ? `, ${d.note}` : ""}`}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-2 px-1 text-micro text-muted">
        <span className="font-semibold text-success">Nokta</span> müsait · <span className="font-semibold text-danger">İ</span> izin ·{" "}
        <span className="font-semibold text-warning">T</span> toplantı · <span className="font-semibold text-primary-ink">E</span> eğitim
      </p>
    </div>
  );
}
