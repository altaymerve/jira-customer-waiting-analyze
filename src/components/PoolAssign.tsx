"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";
import { Avatar, Badge, EmptyState, Panel } from "./ui";

/** Havuzdaki bir iş ve otomatik atama kararı (sunucuda hesaplanır, buraya düz veri olarak gelir). */
export interface PoolRow {
  key: string;
  summary: string;
  meta: string;
  priority: string;
  effort: number;
  waited: string;
  /** Otomatik seçilen kişi; kapasiteye sığmadıysa null */
  auto: string | null;
  /** Sığmayan işte önerilen kişi */
  suggestion: string;
  score: number;
  reason: string;
  alternatives: { name: string; score: number; note: string }[];
}

interface Group {
  id: string;
  title: string;
  note: string;
  /** Elle seçilebilecek kişiler */
  people: string[];
  rows: PoolRow[];
}

const btn =
  "t-brand inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium pointer-coarse:min-h-11";

/**
 * Havuz ekranı: işler havuzda bekler, otomatik atama her biri için kişiyi seçer ve nedenini yazar.
 * "Tümünü Otomatik Ata" kararları uygular; satırda kişi elle değiştirilebilir. Değişiklikler yalnızca bu sayfada durur
 * (gerçek Jira'da bunu Jira Automation kuralı yapar), yenileyince sıfırlanır.
 */
export function PoolAssign({ groups }: { groups: Group[] }) {
  // key → atanan kişi (uygulanmış karar)
  const [done, setDone] = useState<Record<string, string>>({});
  // key → elle seçilen kişi (henüz uygulanmamış)
  const [pick, setPick] = useState<Record<string, string>>({});

  const chosen = (r: PoolRow) => pick[r.key] ?? r.auto;
  const applyAll = (g: Group) =>
    setDone((d) => {
      const next = { ...d };
      for (const r of g.rows) {
        const who = chosen(r);
        if (who) next[r.key] = who;
      }
      return next;
    });
  const reset = () => {
    setDone({});
    setPick({});
  };
  const total = groups.reduce((s, g) => s + g.rows.length, 0);
  const assigned = Object.keys(done).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3" role="status" aria-live="polite">
        <span className="text-[14px] text-body">
          Havuzdaki {total} işin <span className="font-semibold text-strong">{assigned}</span>’i atandı.
        </span>
        {assigned > 0 && (
          <button type="button" onClick={reset} className={`${btn} bg-sunken text-strong hover:bg-raised`}>
            Sıfırla
          </button>
        )}
      </div>

      {groups.map((g, gi) => {
        const todo = g.rows.filter((r) => !done[r.key] && chosen(r)).length;
        return (
          <Panel
            key={g.id}
            i={gi + 2}
            title={`${g.title} (${g.rows.length})`}
            note={g.note}
            padded={false}
            aside={
              g.rows.length > 0 && (
                <button
                  type="button"
                  disabled={todo === 0}
                  onClick={() => applyAll(g)}
                  className={`${btn} shrink-0 ${todo === 0 ? "bg-sunken text-muted" : "bg-cta"}`}
                >
                  <Icon name="check" size={15} />
                  Tümünü Otomatik Ata
                </button>
              )
            }
          >
            {g.rows.length === 0 ? (
              <div className="px-4 pb-4 sm:px-5">
                <EmptyState icon="check" title="Havuz boş">Atanmayı bekleyen iş yok.</EmptyState>
              </div>
            ) : (
              <ul className="mx-4 mb-4 grid items-start gap-2 rounded-xl bg-surface p-2 sm:mx-5 lg:grid-cols-2">
                {g.rows.map((r) => {
                  const who = chosen(r);
                  const final = done[r.key];
                  return (
                    <li key={r.key} className="rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                      <div className="grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2">
                            <Link href={`/talep/${r.key}`} className="font-mono text-[12.5px] text-primary-ink underline-offset-2 hover:underline">
                              {r.key}
                            </Link>
                            <span className="text-[12px] text-muted">{r.priority} · {r.effort} iş günü · {r.waited} bekliyor</span>
                          </div>
                          <p className="mt-0.5 text-[14.5px] font-medium text-strong">{r.summary}</p>
                          <p className="mt-0.5 text-[12.5px] text-muted">{r.meta}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {final ? (
                            <Badge tone="ok">Atandı: {final}</Badge>
                          ) : who ? (
                            <Badge tone="primary">Öneri: {who}</Badge>
                          ) : (
                            <Badge tone="serious">Kapasiteye Sığmadı</Badge>
                          )}
                        </div>
                        <div className="col-span-2 flex flex-wrap items-center gap-3">
                          {who ? <Avatar name={who} size={28} /> : <Avatar name={r.suggestion} size={28} />}
                          <label className="flex items-center gap-2 text-[12.5px] text-muted">
                            Kişi
                            <select
                              value={pick[r.key] ?? r.auto ?? ""}
                              disabled={!!final}
                              onChange={(e) => setPick((p) => ({ ...p, [r.key]: e.target.value }))}
                              aria-label={`${r.key} için kişi`}
                              className="min-h-9 rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-strong pointer-coarse:min-h-11"
                            >
                              {!r.auto && !pick[r.key] && <option value="">Seçilmedi (öneri: {r.suggestion})</option>}
                              {g.people.map((n) => (
                                <option key={n} value={n}>{n}{n === r.auto ? " (otomatik)" : ""}</option>
                              ))}
                            </select>
                          </label>
                          {!final && who && (
                            <button
                              type="button"
                              onClick={() => setDone((d) => ({ ...d, [r.key]: who }))}
                              className={`${btn} bg-sunken text-strong hover:bg-raised`}
                            >
                              Ata
                            </button>
                          )}
                          <span className="text-[12.5px] tabular-nums text-muted">Puan {Math.round(r.score)}</span>
                        </div>
                      </div>
                      <details className="mt-3">
                        <summary className="inline-flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-primary-ink pointer-coarse:min-h-11">
                          <Icon name="chevron" size={14} className="chev t-brand" />
                          Neden bu kişi?
                        </summary>
                        <div className="mt-2 space-y-2 text-[13.5px] leading-snug text-body sm:pl-5">
                          <p>{r.reason}</p>
                          <ul className="flex flex-wrap gap-2 text-[12.5px]">
                            {r.alternatives.map((a) => (
                              <li key={a.name} className="rounded-full bg-sunken px-3 py-1 text-body">
                                {a.name}: puan {Math.round(a.score)} · {a.note}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
