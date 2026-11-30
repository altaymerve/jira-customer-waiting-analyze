"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { num } from "@/lib/format";
import { PRIORITIES, type Priority } from "@/lib/types";
import { Icon } from "./Icon";
import { Avatar, Badge, EmptyState, Segmented, TickMeter } from "./ui";

export type ColId = "backlog" | "hazir" | "gelistirme" | "teste-hazir" | "testte" | "musteri";

export const BOARD_COLUMNS: { id: ColId; label: string; hint: string }[] = [
  { id: "backlog", label: "Backlog", hint: "Ne zaman yapılacağı belirsiz" },
  { id: "hazir", label: "Geliştirmeye Hazır", hint: "Geliştirici havuzu" },
  { id: "gelistirme", label: "Geliştiriliyor", hint: "In Progress" },
  { id: "teste-hazir", label: "Teste Hazır", hint: "Code Review" },
  { id: "testte", label: "Testte", hint: "Ekip içi test" },
  { id: "musteri", label: "Müşteri Testi / Canlı", hint: "Müşteri onayı bekleniyor" },
];

/** Sığmayan işlerin şeridi: kimseye atanmamıştır. */
export const LANE_NONE = "Sığmayan (sonraki sprint)";

export interface BoardCard {
  key: string;
  summary: string;
  module: string;
  customer: string;
  priority: Priority;
  effort: number;
  column: ColId;
  /** Geliştirici adı ya da LANE_NONE */
  lane: string;
  statusTr: string;
  analyst: string | null;
  waitedLabel: string;
  waitedHours: number;
  /** Sığmayan işte önerilen kişi */
  suggestion: string | null;
  /** Yalnızca Backlog ve Geliştirmeye Hazır kartlar sayfada yönetilebilir */
  movable: boolean;
}

export interface BoardLane {
  name: string;
  modules: string;
  capacity: number;
  /** Açık geliştirme işlerinin kalan eforu (adam/gün) */
  load: number;
}

const PRIO_DOT: Record<Priority, string> = {
  Highest: "var(--st-critical)", High: "var(--st-serious)", Medium: "var(--text-muted)", Low: "var(--text-muted)", Lowest: "var(--text-muted)",
};

const sel =
  "min-h-9 rounded-md border border-line-strong bg-surface px-2.5 text-[13px] text-strong pointer-coarse:min-h-11";
const btn = "t-brand inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-medium pointer-coarse:min-h-11";

type SortKey = "key" | "summary" | "column" | "priority" | "effort" | "lane" | "analyst" | "waited" | "module";
const COL_INDEX = Object.fromEntries(BOARD_COLUMNS.map((c, i) => [c.id, i])) as Record<ColId, number>;

/**
 * Sprint panosu (Jira board) ve iş listesi (Jira work list). Geliştirici şeritleri × durum sütunları.
 * Backlog ve Geliştirmeye Hazır kartlar sayfada yönetilir: durum ve geliştirici değiştirilir, kapasite çubuğu anında güncellenir.
 * Değişiklikler yalnızca bu sayfada durur (Jira'ya yazılmaz), yenileyince sıfırlanır.
 */
export function SprintBoard({ cards, lanes }: { cards: BoardCard[]; lanes: BoardLane[] }) {
  const [view, setView] = useState<"Pano" | "Liste">("Pano");
  const [over, setOver] = useState<Record<string, { column?: ColId; lane?: string }>>({});
  const [prio, setPrio] = useState<Priority | "">("");
  const [mod, setMod] = useState("");
  const [person, setPerson] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "priority", dir: 1 });

  const laneNames = [...lanes.map((l) => l.name), LANE_NONE];
  const modules = useMemo(() => [...new Set(cards.map((c) => c.module))].sort((a, b) => a.localeCompare(b, "tr")), [cards]);
  const effective = useMemo(() => cards.map((c) => ({ ...c, ...over[c.key] })), [cards, over]);
  const shown = effective.filter((c) => (!prio || c.priority === prio) && (!mod || c.module === mod) && (!person || c.lane === person));
  const changes = Object.keys(over).length;

  // Şerit başına sprint taslağına eklenen efor: Backlog + Geliştirmeye Hazır kartlar (canlı)
  const added = (lane: string) =>
    effective.filter((c) => c.movable && c.lane === lane && (c.column === "backlog" || c.column === "hazir")).reduce((s, c) => s + c.effort, 0);

  const set = (key: string, patch: { column?: ColId; lane?: string }) => setOver((o) => ({ ...o, [key]: { ...o[key], ...patch } }));

  const card = (c: (typeof effective)[number]) => (
    <li key={c.key} className="rounded-md border border-line bg-page p-3">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/talep/${c.key}`} className="font-mono text-[12px] text-primary-ink underline-offset-2 hover:underline">{c.key}</Link>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-body">
          <span aria-hidden className="size-1.5 rounded-full" style={{ background: PRIO_DOT[c.priority] }} />
          {c.priority}
        </span>
      </div>
      <p className="mt-1.5 line-clamp-3 text-[13.5px] font-medium leading-snug text-strong">{c.summary}</p>
      <p className="mt-1 text-[11.5px] leading-snug text-muted">{c.module} · {c.customer}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="primary">{num(c.effort)} g</Badge>
        {c.waitedHours >= 168 ? <Badge tone="warn">{c.waitedLabel}</Badge> : <span className="text-[11.5px] text-muted">{c.waitedLabel}</span>}
        {c.lane === LANE_NONE && c.suggestion && <span className="text-[11.5px] text-muted">öneri: {c.suggestion}</span>}
      </div>
      {c.movable && (
        <details className="mt-2">
          <summary className="inline-flex min-h-8 items-center gap-1 text-[12px] font-medium text-primary-ink pointer-coarse:min-h-11">
            <Icon name="chevron" size={12} className="chev t-brand" />
            Yönet
          </summary>
          <div className="mt-1 space-y-2">
            <label className="block text-[11.5px] text-muted">
              Durum
              <select value={c.column} onChange={(e) => set(c.key, { column: e.target.value as ColId })} className={`${sel} mt-0.5 w-full`}>
                <option value="backlog">Backlog</option>
                <option value="hazir">Geliştirmeye Hazır</option>
              </select>
            </label>
            <label className="block text-[11.5px] text-muted">
              Geliştirici
              <select value={c.lane} onChange={(e) => set(c.key, { lane: e.target.value })} className={`${sel} mt-0.5 w-full`}>
                {laneNames.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
        </details>
      )}
    </li>
  );

  const sorted = [...shown].sort((a, b) => {
    const v: Record<SortKey, (c: typeof a) => string | number> = {
      key: (c) => c.key, summary: (c) => c.summary, column: (c) => COL_INDEX[c.column], priority: (c) => PRIORITIES.indexOf(c.priority),
      effort: (c) => c.effort, lane: (c) => c.lane, analyst: (c) => c.analyst ?? "", waited: (c) => c.waitedHours, module: (c) => c.module,
    };
    const x = v[sort.key](a);
    const y = v[sort.key](b);
    const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr");
    return (r || a.key.localeCompare(b.key)) * sort.dir;
  });
  const th = (key: SortKey, label: string) => (
    <th scope="col" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className="py-2.5 pr-3 font-medium">
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))}
        className="inline-flex min-h-8 items-center gap-1 uppercase tracking-wide hover:text-strong pointer-coarse:min-h-11"
      >
        {label}
        <span aria-hidden>{sort.key === key ? (sort.dir === 1 ? "↑" : "↓") : ""}</span>
      </button>
    </th>
  );

  return (
    <section aria-label="Sprint panosu">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-[190px]">
          <Segmented<"Pano" | "Liste"> label="Görünüm" options={["Pano", "Liste"]} value={view} onChange={setView} />
        </div>
        <label className="text-[12px] text-muted">
          <span className="mb-1 block">Öncelik</span>
          <select value={prio} onChange={(e) => setPrio(e.target.value as Priority | "")} className={sel} aria-label="Önceliğe göre süz">
            <option value="">Tümü</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="text-[12px] text-muted">
          <span className="mb-1 block">Modül</span>
          <select value={mod} onChange={(e) => setMod(e.target.value)} className={sel} aria-label="Modüle göre süz">
            <option value="">Tümü</option>
            {modules.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="text-[12px] text-muted">
          <span className="mb-1 block">Geliştirici</span>
          <select value={person} onChange={(e) => setPerson(e.target.value)} className={sel} aria-label="Geliştiriciye göre süz">
            <option value="">Tümü</option>
            {laneNames.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <div className="ml-auto flex items-center gap-3" role="status" aria-live="polite">
          <span className="text-[12.5px] text-muted">{shown.length} / {cards.length} iş</span>
          {changes > 0 && (
            <>
              <span className="text-[12.5px] text-strong">{changes} değişiklik (kalıcı değil)</span>
              <button type="button" onClick={() => setOver({})} className={`${btn} bg-sunken text-strong hover:bg-raised`}>Taslağı Sıfırla</button>
            </>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState title="Bu süzgece uyan iş yok">Süzgeçleri temizleyip tekrar dene.</EmptyState>
      ) : view === "Pano" ? (
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[1240px]">
            <div className="mb-2 grid grid-cols-6 gap-3 pl-0">
              {BOARD_COLUMNS.map((col) => (
                <div key={col.id} className="px-1">
                  <div className="flex items-baseline justify-between text-[13px] font-semibold text-strong">
                    <span>{col.label}</span>
                    <span className="text-[12px] font-normal text-muted">{shown.filter((c) => c.column === col.id).length}</span>
                  </div>
                  <div className="text-[11.5px] text-muted">{col.hint}</div>
                </div>
              ))}
            </div>
            {laneNames.map((lane) => {
              const info = lanes.find((l) => l.name === lane);
              const inLane = shown.filter((c) => c.lane === lane);
              if (person === "" && inLane.length === 0 && !info) return null;
              const add = info ? added(lane) : 0;
              const exceeds = info ? info.load + add > info.capacity + 1e-9 : false;
              return (
                <div key={lane} className="mb-5">
                  <div className="mb-2 flex flex-wrap items-center gap-3">
                    {info ? <Avatar name={info.name} size={28} /> : <span aria-hidden className="inline-flex size-7 items-center justify-center rounded-full bg-sunken text-muted"><Icon name="clock" size={14} /></span>}
                    <span className="text-[14px] font-semibold text-strong">{lane}</span>
                    {info && <span className="text-[12px] text-muted">{info.modules}</span>}
                    {info && (
                      <span className="ml-auto flex w-[260px] items-center gap-3">
                        <span className="min-w-0 flex-1">
                          <TickMeter capacity={info.capacity} base={info.load} added={add} label={`${info.name} kapasitesi`} valueText={`${num(info.load + add)} / ${info.capacity} adam/gün`} />
                        </span>
                        <span className="whitespace-nowrap text-[12.5px] text-body"><span className="font-semibold text-strong">{num(info.load + add)}</span> / {info.capacity}</span>
                      </span>
                    )}
                    {exceeds && <Badge tone="critical">Kapasiteyi Aşıyor</Badge>}
                  </div>
                  <div className="grid grid-cols-6 gap-3">
                    {BOARD_COLUMNS.map((col) => {
                      const list = inLane.filter((c) => c.column === col.id);
                      return (
                        <ul key={col.id} aria-label={`${lane} · ${col.label}`} className="min-h-[56px] space-y-2 rounded-md bg-sunken p-2">
                          {list.map(card)}
                        </ul>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[13.5px]">
            <thead className="text-[11.5px] text-muted">
              <tr className="border-b border-line">
                {th("key", "Anahtar")}{th("summary", "Özet")}{th("column", "Durum")}{th("priority", "Öncelik")}{th("effort", "Efor")}
                {th("lane", "Geliştirici")}{th("analyst", "Analist")}{th("waited", "Durumda")}{th("module", "Modül")}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sorted.map((c) => (
                <tr key={c.key} className="align-top">
                  <td className="py-2.5 pr-3 font-mono text-[12px]"><Link href={`/talep/${c.key}`} className="text-primary-ink underline-offset-2 hover:underline">{c.key}</Link></td>
                  <td className="py-2.5 pr-3 text-strong">{c.summary}</td>
                  <td className="py-2.5 pr-3 text-body">{BOARD_COLUMNS[COL_INDEX[c.column]].label}</td>
                  <td className="py-2.5 pr-3 text-body"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full" style={{ background: PRIO_DOT[c.priority] }} />{c.priority}</span></td>
                  <td className="py-2.5 pr-3 text-body">{num(c.effort)} g</td>
                  <td className="py-2.5 pr-3 text-body">{c.lane}</td>
                  <td className="py-2.5 pr-3 text-body">{c.analyst ?? "—"}</td>
                  <td className="py-2.5 pr-3 text-body">{c.waitedLabel}</td>
                  <td className="py-2.5 text-body">{c.module}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
