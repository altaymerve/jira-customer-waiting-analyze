import type { CSSProperties } from "react";
import type { Group } from "@/lib/statuses";
import { Icon } from "./Icon";
import { GroupMark, groupColor } from "./ui";

export interface JourneyStep {
  /** Jira durum adı */
  status: string;
  /** Türkçe ad */
  tr: string;
  group: Group;
  note: string;
  /** Kim yürütüyor / kim takip ediyor */
  owner: string;
  /** Tipik kalış (ortanca), biçimlenmiş; yoksa null */
  typical: string | null;
  /** Yalnızca kapsamlı işte görülen adım */
  optional?: boolean;
}

export interface JourneyPhase {
  title: string;
  who: string;
  steps: JourneyStep[];
}

/**
 * Bir talebin yolculuğu: aşamalara bölünmüş, numaralı adımlar. Her aşama satırı tam genişliği doldurur (satırlar aynı
 * hizada biter); büyük ekranda adımlar yan yana oklarla, orta ekranda iki sütun, telefonda alt alta aşağı oklarla akar.
 * Oklar yalnızca aynı aşama içindeki adımlar arasındadır; satır sonunda yalnız kalan ok yoktur.
 */
export function Journey({ phases }: { phases: JourneyPhase[] }) {
  // Adım numarası aşamalar boyunca sürer (1…12); render sırasında sayaç değiştirmemek için başlangıçlar önceden hesaplanır.
  const starts = phases.map((_, i) => phases.slice(0, i).reduce((sum, ph) => sum + ph.steps.length, 0));
  return (
    <ol className="space-y-6">
      {phases.map((ph, pi) => (
        <li key={ph.title} aria-label={`Aşama ${pi + 1}: ${ph.title}`}>
          <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="inline-flex items-center rounded-full bg-primary-wash px-2.5 py-[3px] text-[11.5px] font-semibold text-primary-ink">
              Aşama {pi + 1}
            </span>
            <h3 className="text-[15px] font-semibold text-strong">{ph.title}</h3>
            <span className="text-[12.5px] text-muted">{ph.who}</span>
          </div>
          <ol
            className="grid gap-3 md:grid-cols-2 lg:gap-5 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
            style={{ ["--n" as string]: ph.steps.length } as CSSProperties}
          >
            {ph.steps.map((s, i) => {
              const n = starts[pi] + i + 1;
              const last = i === ph.steps.length - 1;
              return (
                <li key={s.status} className="relative">
                  <div
                    className={`panel-sunken relative flex h-full flex-col px-3.5 pb-3 pt-3.5 ${
                      s.optional ? "border border-dashed border-line-strong" : ""
                    }`}
                  >
                    <span aria-hidden className="absolute inset-x-3.5 top-0 h-[3px] rounded-b-full" style={{ background: groupColor[s.group] }} />
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex size-6 items-center justify-center rounded-full bg-raised text-[11.5px] font-semibold tabular-nums text-body">
                        {n}
                      </span>
                      {s.optional && (
                        <span className="rounded-full bg-raised px-2 py-[2px] text-[11px] font-medium text-body">Yalnızca kapsamlı iş</span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold leading-tight text-strong">
                      <GroupMark group={s.group} size={10} />
                      {s.tr}
                    </div>
                    <div className="font-mono text-[11px] text-muted">{s.status}</div>
                    <p className="mt-2 flex-1 text-[12.5px] leading-snug text-body">{s.note}</p>
                    <dl className="mt-3 space-y-0.5 border-t border-line pt-2 text-[12px]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Sahibi</dt>
                        <dd className="text-right text-strong">{s.owner}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Genelde kalır</dt>
                        <dd className="font-medium text-strong">{s.typical ?? "—"}</dd>
                      </div>
                    </dl>
                  </div>
                  {!last && (
                    <>
                      <span aria-hidden className="absolute -right-[18px] top-1/2 z-10 hidden -translate-y-1/2 text-muted lg:block">
                        <Icon name="arrow" size={16} />
                      </span>
                      <span aria-hidden className="mt-1.5 flex justify-center text-muted md:hidden">
                        <Icon name="arrow" size={16} className="rotate-90" />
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
