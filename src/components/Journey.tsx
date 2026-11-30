import type { CSSProperties } from "react";
import type { Group } from "@/lib/statuses";
import { Icon } from "./Icon";
import { GroupMark, groupColor, jiraCase } from "./ui";

export interface JourneyStep {
  /** Jira durum adı */
  status: string;
  /** Türkçe ad */
  tr: string;
  group: Group;
  note: string;
  /** Kim yürütüyor / kim takip ediyor */
  owner: string;
  /** Genelde kalış süresi (ortanca), biçimlenmiş; yoksa null */
  typical: string | null;
  /** Yalnızca büyük (ücret teklifi gereken) işte görülen adım */
  optional?: boolean;
}

export interface JourneyPhase {
  title: string;
  who: string;
  steps: JourneyStep[];
}

/**
 * Bir talebin yolculuğu. Sprint panosuyla AYNI görsel dil (dev-starter "board" dili): her aşama gri bir kuyu, adımlar
 * kuyunun içinde beyaz, yükseltilmiş kartlar; kartın üstünde büyük harfli Jira durum adı, altında Türkçe adı.
 * Kartın tek kenarına renkli şerit konmaz; sahip rengi durum adının zemininde ve küçük işarette (biçimle birlikte) durur.
 *
 * Her aşama satırı tam genişliği doldurur (satırlar aynı hizada biter). Geniş ekranda adımlar yan yana oklarla, orta
 * ekranda iki sütun, telefonda alt alta aşağı oklarla akar. Oklar yalnızca aynı aşamadaki adımlar arasındadır.
 */
export function Journey({ phases }: { phases: JourneyPhase[] }) {
  // Adım numarası aşamalar boyunca sürer (1…12); render sırasında sayaç değiştirmemek için başlangıçlar önceden hesaplanır.
  const starts = phases.map((_, i) => phases.slice(0, i).reduce((sum, ph) => sum + ph.steps.length, 0));
  return (
    <ol className="space-y-4">
      {phases.map((ph, pi) => (
        <li key={ph.title} aria-label={`Aşama ${pi + 1}: ${ph.title}`}>
          <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary-wash text-small font-semibold tabular-nums text-primary-ink">
              {pi + 1}
            </span>
            <h3 className="text-[14px] font-semibold text-strong">{ph.title}</h3>
            <span className="text-small text-muted">{ph.who}</span>
          </div>
          <ol
            className="grid gap-2 rounded-xl bg-surface p-2 md:grid-cols-2 lg:gap-4 lg:p-2.5 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
            style={{ ["--n" as string]: ph.steps.length } as CSSProperties}
          >
            {ph.steps.map((s, i) => {
              const n = starts[pi] + i + 1;
              const last = i === ph.steps.length - 1;
              return (
                <li key={s.status} className="relative min-w-0">
                  <div className={`flex h-full flex-col gap-1.5 rounded-lg bg-overlay p-3 shadow-raised ${s.optional ? "ring-1 ring-inset ring-line-strong" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="inline-flex min-w-0 items-start gap-1.5 rounded-sm px-1.5 py-0.5 text-micro font-semibold leading-tight tracking-[0.06em] text-strong"
                        style={{ background: `color-mix(in srgb, ${groupColor[s.group]} 14%, transparent)` }}
                      >
                        <GroupMark group={s.group} size={8} className="mt-[2px]" />
                        <span className="break-words">{jiraCase(s.status)}</span>
                      </span>
                      <span className="shrink-0 text-micro font-medium tabular-nums text-muted">{n}</span>
                    </div>
                    <h4 className="text-[14px] font-semibold leading-tight tracking-tight text-strong">{s.tr}</h4>
                    <p className="flex-1 text-small leading-snug text-body">{s.note}</p>
                    {s.optional && (
                      <span className="self-start rounded-sm bg-raised px-1.5 py-0.5 text-micro font-medium text-body">Yalnızca büyük iş</span>
                    )}
                    <dl className="mt-1 space-y-0.5 border-t border-line pt-2 text-small">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Sahibi</dt>
                        <dd className="text-right text-strong">{s.owner}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Genelde kalır</dt>
                        <dd className="font-medium tabular-nums text-strong">{s.typical ?? "—"}</dd>
                      </div>
                    </dl>
                  </div>
                  {!last && (
                    <>
                      <span aria-hidden className="absolute -right-[14px] top-1/2 z-10 hidden -translate-y-1/2 text-muted lg:block">
                        <Icon name="arrow" size={14} />
                      </span>
                      <span aria-hidden className="mt-1 flex justify-center text-muted md:hidden">
                        <Icon name="arrow" size={14} className="rotate-90" />
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ol>
  );
}
