"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { JobScoreBadge } from "./JobScore";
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
  /** İş skoru (BR-13) */
  job: { level: string; total: number; splitCandidate: boolean };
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
  const [openKey, setOpenKey] = useState<string | null>(null);
  const durum = useAtamalar();
  // talep → atanan kişi (uygulanmış karar) ve talep → elle seçilen kişi (henüz uygulanmamış): ikisi de ortak depoda
  const done = durum.havuz;
  const pick = durum.secimler;
  const rows = groups.flatMap((g) => g.rows);
  // Kapasiteye sığmayanlar ayrı bölümde, yalnızca numara ve ad ile listelenir
  const unfit = rows.filter((r) => !r.auto);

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
        const fits = g.rows.filter((r) => r.auto);
        return (
          <Panel
            key={g.id}
            i={gi + 2}
            title={`${g.title} (${fits.length})`}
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
            {fits.length === 0 ? (
              <div className="px-4 pb-4 sm:px-5">
                <EmptyState icon="check" title="Havuz Boş">Atanmayı bekleyen iş yok.</EmptyState>
              </div>
            ) : (
              <ul className="mx-4 mb-4 grid items-start gap-2 rounded-xl bg-surface p-2 sm:mx-5 lg:grid-cols-2">
                {fits.map((r) => {
                  const who = chosen(r);
                  const final = done[r.key];
                  return (
                    <li key={r.key} className="flex h-full flex-col gap-2 rounded-lg bg-overlay px-3.5 py-3 shadow-raised">
                      <JobButton row={r} onOpen={setOpenKey}>
                        <span className="text-[12px] text-muted">{r.priority} · {r.effort} adam/gün</span>
                      </JobButton>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                        {final ? <Badge tone="ok">Atandı: {final}</Badge> : <Badge tone="primary">Öneri: {who}</Badge>}
                        {!final && who && (
                          <Button variant="soft" size="sm" onClick={() => assign(r, who)} className="pointer-coarse:h-11">
                            Ata
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        );
      })}

      {unfit.length > 0 && (
        <Panel
          i={groups.length + 2}
          title={`Sığmayan İşler (${unfit.length})`}
          note="Kimsenin kalan kapasitesine sığmadı. Ayrıntı ve elle atama için işe tıkla."
          padded={false}
        >
          <ul aria-label="Sığmayan işler" className="mx-4 mb-4 grid gap-2 rounded-xl bg-surface p-2 sm:mx-5 lg:grid-cols-2">
            {unfit.map((r) => (
              <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-overlay px-3.5 py-2 shadow-raised">
                <JobButton row={r} onOpen={setOpenKey} />
                {done[r.key] && <Badge tone="ok">Atandı: {done[r.key]}</Badge>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {(() => {
        const row = rows.find((x) => x.key === openKey);
        if (!row) return <Sheet open={false} onOpenChange={() => setOpenKey(null)} title="" />;
        const group = groups.find((g) => g.rows.includes(row))!;
        const who = chosen(row);
        const final = done[row.key];
        return (
          <Sheet
            open
            side="right"
            size="lg"
            onOpenChange={(o) => { if (!o) setOpenKey(null); }}
            title="İş Detayı"
            description={`${row.key} · ${row.auto ? "önerilen" : "kapasiteye sığmadı, en uygun"} kişi: ${row.suggestion}`}
          >
            <div className="space-y-5">
              <div className="space-y-1">
                <p className="text-small font-medium text-strong">{row.summary}</p>
                <p className="text-small text-muted">{row.priority} · {row.effort} adam/gün · {row.waited} bekliyor</p>
                <p className="text-small text-muted">{row.meta}</p>
                <div className="flex flex-wrap gap-2 py-1"><JobBadges job={row.job} /></div>
                <Link href={`/talep/${row.key}`} className="inline-flex min-h-8 items-center text-small font-medium text-primary-ink underline underline-offset-2 pointer-coarse:min-h-11">
                  Talep Sayfasını Aç
                </Link>
              </div>
              <section className="space-y-2">
                <h4 className="text-small font-semibold text-strong">Atama</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={who ?? row.suggestion} size={28} />
                  <SelectField
                    compact hideLabel label={`${row.key} için kişi`} className="min-w-44"
                    value={pick[row.key] ?? row.auto ?? ""} disabled={!!final}
                    onChange={(v) => atamaEylemleri.secimYap(row.key, v)}
                    options={[
                      // Bu satır seçim yapıldıktan sonra da listede kalmalı: kalkarsa seçim kutusu değeri hemen sıfırlıyor
                      ...(!row.auto ? [{ value: "", label: `Seçilmedi (öneri: ${row.suggestion})` }] : []),
                      ...group.people.map((n) => ({ value: n, label: n + (n === row.auto ? " (otomatik)" : "") })),
                    ]}
                  />
                  {final ? (
                    <Badge tone="ok">Atandı: {final}</Badge>
                  ) : (
                    <Button variant="soft" size="sm" disabled={!who} onClick={() => who && assign(row, who)} className="pointer-coarse:h-11">
                      Ata
                    </Button>
                  )}
                  <span className="text-small tabular-nums text-muted">Puan {Math.round(row.score)}</span>
                </div>
              </section>
              <section className="space-y-2">
                <h4 className="text-small font-semibold text-strong">Neden Bu Kişi?</h4>
                {row.why && <WhyPersonView why={row.why} />}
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

function JobBadges({ job }: { job: PoolRow["job"] }) {
  return (
    <>
      <JobScoreBadge level={job.level} total={job.total} />
      {job.splitCandidate && <Badge tone="neutral">Bölünmeye Aday</Badge>}
    </>
  );
}

/** İşin numarası ve adı: tıklayınca iş detayı paneli açılır. */
function JobButton({ row, onOpen, children }: { row: PoolRow; onOpen: (key: string) => void; children?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(row.key)}
      aria-haspopup="dialog"
      className="t-brand group flex min-w-0 flex-1 items-center gap-2 rounded-md text-left pointer-coarse:min-h-11"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-[12.5px] text-primary-ink">{row.key}</span>
          <JobBadges job={row.job} />
          {children}
        </span>
        <span className="block text-[14.5px] font-medium text-strong group-hover:underline">{row.summary}</span>
      </span>
      <Icon name="chevron" size={14} className="shrink-0 text-muted" />
    </button>
  );
}
