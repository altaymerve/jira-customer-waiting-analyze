"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";
import { Avatar, Badge, EmptyState, Panel } from "./ui";
import { Button } from "./ds/button";
import { Sheet } from "./ds/sheet";
import { WhyPersonView } from "./Why";
import type { WhyPerson } from "@/lib/explain";
import { SelectField } from "./ds/select";
import { toast } from "./ds/toast";
import { atamaEylemleri, useAtamalar } from "./AtamaDeposu";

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
  /** Neden bu kişi (hangi işlere benzediği, becerisi, takvimi) */
  why?: WhyPerson;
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

/**
 * Havuz ekranı: işler havuzda bekler, otomatik atama her biri için kişiyi seçer ve nedenini yazar.
 * "Tümünü Otomatik Ata" kararları uygular; satırda kişi elle değiştirilebilir. Atamalar ortak depoda (`AtamaDeposu`) durur:
 * sayfalar arası geçişte ve yenilemede kalır, Ayarlar'dan geri alınır. Jira'ya yazılmaz (gerçek Jira'da bunu Jira Automation yapar).
 */
export function PoolAssign({ groups }: { groups: Group[] }) {
  const [whyKey, setWhyKey] = useState<string | null>(null);
  const durum = useAtamalar();
  // talep → atanan kişi (uygulanmış karar) ve talep → elle seçilen kişi (henüz uygulanmamış): ikisi de ortak depoda
  const done = durum.havuz;
  const pick = durum.secimler;
  const rows = groups.flatMap((g) => g.rows);

  const chosen = (r: PoolRow) => pick[r.key] ?? r.auto;
  const assign = (r: PoolRow, who: string) => {
    const id = atamaEylemleri.uygula("havuz", `${r.key} → ${who}`, [{ alan: "havuz", anahtar: r.key, deger: who }]);
    if (id) toast.undo(`${r.key} Atandı`, () => atamaEylemleri.kayitGeriAl(id), { description: who });
  };
  const applyAll = (g: Group) => {
    const istekler = g.rows.flatMap((r) => {
      const who = chosen(r);
      return who ? [{ alan: "havuz" as const, anahtar: r.key, deger: who }] : [];
    });
    const id = atamaEylemleri.uygula("havuz", `${g.title}: ${istekler.length} iş otomatik atandı`, istekler);
    if (id) {
      const n = istekler.filter((i) => done[i.anahtar] !== i.deger).length;
      toast.undo("İşler Otomatik Atandı", () => atamaEylemleri.kayitGeriAl(id), { description: `${g.title}: ${n} iş atandı.` });
    }
  };
  const reset = () => {
    const istekler = rows.filter((r) => done[r.key]).map((r) => ({ alan: "havuz" as const, anahtar: r.key, deger: undefined }));
    const id = atamaEylemleri.uygula("havuz", "Otomatik atamalar sıfırlandı", istekler);
    atamaEylemleri.secimleriTemizle();
    if (id) toast.undo("Atamalar Sıfırlandı", () => atamaEylemleri.kayitGeriAl(id), { description: `${istekler.length} atama geri alındı.` });
  };
  const total = rows.length;
  const assigned = rows.filter((r) => done[r.key]).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3" role="status" aria-live="polite">
        <span className="text-[14px] text-body">
          Havuzdaki {total} işin <span className="font-semibold text-strong">{assigned}</span>’i atandı.
        </span>
        {assigned > 0 && (
          <Button variant="secondary" size="sm" onClick={reset} className="pointer-coarse:h-11">Sıfırla</Button>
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
                <Button size="sm" disabled={todo === 0} onClick={() => applyAll(g)} className="shrink-0 pointer-coarse:h-11">
                  <Icon name="check" size={15} />
                  Tümünü Otomatik Ata
                </Button>
              )
            }
          >
            {g.rows.length === 0 ? (
              <div className="px-4 pb-4 sm:px-5">
                <EmptyState icon="check" title="Havuz Boş">Atanmayı bekleyen iş yok.</EmptyState>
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
                            <span className="text-[12px] text-muted">{r.priority} · {r.effort} adam/gün · {r.waited} bekliyor</span>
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
                          <div className="flex items-center gap-2 text-[12.5px] text-muted">
                            <span aria-hidden>Kişi</span>
                            <SelectField
                              compact hideLabel label={`${r.key} için kişi`} className="min-w-44"
                              value={pick[r.key] ?? r.auto ?? ""} disabled={!!final}
                              onChange={(v) => atamaEylemleri.secimYap(r.key, v)}
                              options={[
                                ...(!r.auto && !pick[r.key] ? [{ value: "", label: `Seçilmedi (öneri: ${r.suggestion})` }] : []),
                                ...g.people.map((n) => ({ value: n, label: n + (n === r.auto ? " (otomatik)" : "") })),
                              ]}
                            />
                          </div>
                          {!final && who && (
                            <Button variant="soft" size="sm" onClick={() => assign(r, who)} className="pointer-coarse:h-11">
                              Ata
                            </Button>
                          )}
                          <span className="text-[12.5px] tabular-nums text-muted">Puan {Math.round(r.score)}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="mt-2 -ml-2 text-primary-ink pointer-coarse:h-11" onClick={() => setWhyKey(r.key)}>
                        <Icon name="chevron" size={14} />
                        Neden Bu Kişi?
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        );
      })}

      {(() => {
        const row = rows.find((x) => x.key === whyKey);
        if (!row) return <Sheet open={false} onOpenChange={() => setWhyKey(null)} title="" />;
        return (
          <Sheet
            open
            side="right"
            size="lg"
            onOpenChange={(o) => { if (!o) setWhyKey(null); }}
            title="Neden Bu Kişi?"
            description={`${row.key} · önerilen kişi: ${row.suggestion}`}
          >
            <div className="space-y-5">
              <p className="text-small font-medium text-strong">{row.summary}</p>
              {row.why ? <WhyPersonView why={row.why} /> : <p className="text-small leading-snug text-body">{row.reason}</p>}
              <section className="space-y-1.5">
                <h4 className="text-small font-semibold text-strong">Karar</h4>
                <p className="text-small leading-snug text-body">{row.reason}</p>
              </section>
              {row.alternatives.length > 0 && (
                <section className="space-y-1.5">
                  <h4 className="text-small font-semibold text-strong">Diğer Adaylar</h4>
                  <ul className="flex flex-wrap gap-2 text-small">
                    {row.alternatives.map((a) => (
                      <li key={a.name} className="rounded-full bg-sunken px-3 py-1 text-body">
                        {a.name}: puan {Math.round(a.score)} · {a.note}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </Sheet>
        );
      })()}
    </div>
  );
}
