"use client";

import { useMemo, useState } from "react";
import { dur, num } from "@/lib/format";
import {
  DENSITY_LABEL, NO_FILTER, TEAM_SORTS, densityOf, filterMembers, loadSentence, ratioOf, sortMembers,
  type Density, type TeamFilter, type TeamMember, type TeamSort,
} from "@/lib/teamView";
import { Avatar, Badge, EmptyState, Ring, TickMeter } from "./ui";

const field =
  "min-h-10 rounded-md border border-line-strong bg-surface px-3 text-[13.5px] text-strong placeholder:text-muted pointer-coarse:min-h-11";
const DENSITY_TONE: Record<Density, "ok" | "warn" | "critical"> = { musait: "ok", dolu: "warn", asiri: "critical" };

/** Hız puanı halkası: 50 = ekiple aynı hız. Halka rengi puanı, yanındaki sayı da aynı bilgiyi verir (renk tek başına değil). */
function SpeedRing({ score }: { score: number | null }) {
  return (
    <Ring value={(score ?? 0) / 100} size={64} stroke={6} color={score !== null && score >= 50 ? "var(--primary)" : "var(--st-warn)"}>
      <span className="text-[18px] font-semibold tabular-nums leading-none text-strong">{score === null ? "—" : Math.round(score)}</span>
    </Ring>
  );
}

function MemberCard({ m, i }: { m: TeamMember; i: number }) {
  const ratio = ratioOf(m);
  const density = densityOf(ratio);
  const analyst = m.role === "Analist";
  return (
    <li className="panel rise flex h-full flex-col p-5" style={{ ["--i" as string]: Math.min(i, 8) }}>
      <div className="flex items-start gap-3.5">
        <Avatar name={m.name} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] font-semibold leading-tight tracking-tight text-strong">{m.name}</h3>
          <p className="mt-0.5 text-[13.5px] text-body">{m.title}</p>
        </div>
        <Badge tone="primary">{m.role}</Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Badge tone={DENSITY_TONE[density]}>{DENSITY_LABEL[density]}</Badge>
        <span className="text-[13px] text-body">
          Doluluk <span className="font-semibold text-strong">%{Number.isFinite(ratio) ? Math.round(ratio * 100) : "∞"}</span>
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-[1fr_auto_auto] items-end gap-x-6 gap-y-2">
        <div className="min-w-0">
          <dt className="text-[12px] text-muted">Şu an üzerinde</dt>
          <dd className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">{num(m.load)}</span>
            <span className="text-[13px] text-muted">{m.unit}</span>
          </dd>
        </div>
        <div className="text-center">
          <dt className="mb-1.5 text-[12px] text-muted">Hız puanı</dt>
          <dd className="flex justify-center"><SpeedRing score={m.speed} /></dd>
        </div>
        <div className="text-right">
          <dt className="text-[12px] text-muted">Bitirdiği iş</dt>
          <dd className="mt-1 text-[34px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-strong">{m.done}</dd>
        </div>
        <div className="col-span-3">
          <TickMeter
            capacity={m.capacity}
            base={m.load}
            label={`${m.name} yükü`}
            valueText={`${num(m.load)} / ${num(m.capacity)} ${m.unit}`}
          />
        </div>
      </dl>

      <p className="mt-3 text-[13px] leading-snug text-body">{loadSentence(m)}</p>

      <p className="mt-2 text-[12.5px] text-muted">
        {m.medianLabel}:{" "}
        <span className="font-medium text-strong">{m.medianHours === null ? "—" : dur(m.medianHours)}</span>
        {" · "}her çentik 1 {analyst ? "iş" : "iş günü"}
      </p>

      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Uzmanlık modülleri">
        {m.modules.map((mod) => (
          <li key={mod} className="rounded-full bg-sunken px-2.5 py-1 text-[12px] text-body">{mod}</li>
        ))}
      </ul>

      <p className="mt-auto border-t border-line pt-3 text-[13px] leading-snug text-body">{m.duty}</p>
    </li>
  );
}

/**
 * Ekip kartları: isme/unvana/modüle göre arama, rol, doluluk ve modül süzgeçleri, altı sıralama ölçütü.
 * Seçimler yalnızca bu sayfada durur, yenileyince sıfırlanır.
 */
export function TeamRoster({ members, modules }: { members: TeamMember[]; modules: string[] }) {
  const [f, setF] = useState<TeamFilter>(NO_FILTER);
  const [sort, setSort] = useState<TeamSort>("rol");
  const set = (patch: Partial<TeamFilter>) => setF((x) => ({ ...x, ...patch }));
  const shown = useMemo(() => sortMembers(filterMembers(members, f), sort), [members, f, sort]);
  const active = f.q !== "" || f.role !== "hepsi" || f.density !== "hepsi" || f.module !== "";

  const count = (patch: Partial<TeamFilter>) => filterMembers(members, { ...f, ...patch }).length;
  const chip = (on: boolean, text: string, n: number, click: () => void) => (
    <button
      key={text}
      type="button"
      aria-pressed={on}
      onClick={click}
      className={`t-brand min-h-9 rounded-full px-3.5 text-[13px] pointer-coarse:min-h-11 ${
        on ? "bg-primary-wash font-medium text-primary-ink" : "bg-surface text-body hover:bg-raised"
      }`}
    >
      {text} <span className="text-muted">({n})</span>
    </button>
  );

  return (
    <section aria-label="Ekip kartları">
      <div className="panel mb-5 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[200px] flex-1 text-[12px] text-muted">
            <span className="mb-1 block">Ara (isim, unvan, modül)</span>
            <input
              type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="ör. deniz, kıdemli, portal"
              className={`${field} w-full`} autoComplete="off"
            />
          </label>
          <label className="text-[12px] text-muted">
            <span className="mb-1 block">Modül</span>
            <select value={f.module} onChange={(e) => set({ module: e.target.value })} className={field}>
              <option value="">Tümü</option>
              {modules.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="text-[12px] text-muted">
            <span className="mb-1 block">Sırala</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as TeamSort)} className={field} aria-label="Sıralama ölçütü">
              {TEAM_SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Role göre süz">
            <span className="text-[12px] text-muted">Rol</span>
            {chip(f.role === "hepsi", "Tümü", count({ role: "hepsi" }), () => set({ role: "hepsi" }))}
            {chip(f.role === "Analist", "Analist", count({ role: "Analist" }), () => set({ role: "Analist" }))}
            {chip(f.role === "Geliştirici", "Geliştirici", count({ role: "Geliştirici" }), () => set({ role: "Geliştirici" }))}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Doluluğa göre süz">
            <span className="text-[12px] text-muted">Doluluk</span>
            {chip(f.density === "hepsi", "Tümü", count({ density: "hepsi" }), () => set({ density: "hepsi" }))}
            {(["musait", "dolu", "asiri"] as Density[]).map((d) =>
              chip(f.density === d, DENSITY_LABEL[d], count({ density: d }), () => set({ density: d })),
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p role="status" aria-live="polite" className="text-[13px] text-body">
            <span className="font-semibold text-strong">{shown.length}</span> / {members.length} kişi gösteriliyor
          </p>
          <p className="text-[12px] text-muted">Doluluk = şu an üzerindeki iş / rahatça taşıyabileceği: %50’nin altı müsait, %100’e kadar dolu, üstü aşırı yüklü.</p>
          {active && (
            <button
              type="button"
              onClick={() => setF(NO_FILTER)}
              className="t-brand min-h-9 rounded-full bg-sunken px-3.5 text-[13px] font-medium text-strong hover:bg-raised pointer-coarse:min-h-11"
            >
              Süzgeçleri Temizle
            </button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState title="Bu süzgece uyan kimse yok">Aramayı ya da süzgeçleri değiştirip tekrar dene.</EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((m, i) => <MemberCard key={m.id} m={m} i={i} />)}
        </ul>
      )}
    </section>
  );
}
