"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { num } from "@/lib/format";
import { PRIORITIES, type Priority } from "@/lib/types";
import { Icon } from "./Icon";
import { Avatar, Badge, EmptyState, Segmented, StatusTag, TickMeter } from "./ui";

export type ColId = "backlog" | "gelistirme" | "teste-hazir" | "testte" | "musteri";

/** Jira tarzı sütunlar: büyük harfli durum adı + Türkçe karşılığı. Renk yalnızca zemin tonu; ad her zaman yazılıdır. */
export const BOARD_COLUMNS: { id: ColId; label: string; sub: string; color: string }[] = [
  { id: "backlog", label: "BACKLOG", sub: "Bekleyen işler", color: "var(--s-gray)" },
  { id: "gelistirme", label: "IN PROGRESS", sub: "Geliştiriliyor", color: "var(--primary)" },
  { id: "teste-hazir", label: "CODE REVIEW", sub: "Teste hazır", color: "var(--s-orange)" },
  { id: "testte", label: "IN TEST", sub: "Testte", color: "var(--s-orange)" },
  { id: "musteri", label: "CUSTOMER", sub: "Müşteri onayı", color: "var(--s-aqua)" },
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
  /** Açık geliştirme işlerinin kalan kısmı (iş günü) */
  load: number;
}

/** Öncelik etiketi: ton + yazı (renk tek işaret değil). */
const PRIO: Record<Priority, string> = {
  Highest: "var(--st-critical)", High: "var(--st-serious)", Medium: "var(--text-muted)", Low: "var(--text-muted)", Lowest: "var(--text-muted)",
};
const PRIO_WASH: Record<Priority, number> = { Highest: 16, High: 16, Medium: 12, Low: 9, Lowest: 9 };

function PrioTag({ p }: { p: Priority }) {
  return (
    <span
      className="inline-flex h-5 items-center gap-1 rounded-sm px-1.5 text-micro font-medium text-strong"
      style={{ background: `color-mix(in srgb, ${PRIO[p]} ${PRIO_WASH[p]}%, transparent)` }}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ background: PRIO[p] }} />
      {p}
    </span>
  );
}

const sel =
  "min-h-9 rounded-md border border-line-strong bg-surface px-2.5 text-[12.5px] text-strong pointer-coarse:min-h-11";
const COL_INDEX = Object.fromEntries(BOARD_COLUMNS.map((c, i) => [c.id, i])) as Record<ColId, number>;
type SortKey = "priority" | "column" | "effort" | "waited" | "lane" | "key";
const SORTS: { id: SortKey; label: string }[] = [
  { id: "priority", label: "Öncelik" }, { id: "column", label: "Durum" }, { id: "waited", label: "Durumda geçen süre" },
  { id: "effort", label: "İş süresi" }, { id: "lane", label: "Geliştirici" }, { id: "key", label: "Anahtar" },
];

/**
 * Sprint panosu (Jira board) ve iş listesi (work list). Geliştirici şeritleri × durum sütunları.
 *
 * Genişliğe göre akar, HİÇBİR genişlikte yatay kaydırma ya da kesilme yoktur:
 *  - geniş ekran (≥1280): 5 sütun yan yana, durum başlıkları sayfa kayarken üstte sabit kalır;
 *  - dar ekran: her şeritte durumlar 3/2/1 sütuna dizilir ve her grubun başında kendi durum başlığı durur; boş gruplar gizlenir.
 * Backlog kartları (Backlog + geliştirmeye hazır işler) "Yönet" ile yönetilir (geliştirici değiştirilir); kapasite çubuğu anında güncellenir.
 * Değişiklikler yalnızca bu sayfada durur (Jira'ya yazılmaz), yenileyince sıfırlanır.
 */
export function SprintBoard({ cards, lanes }: { cards: BoardCard[]; lanes: BoardLane[] }) {
  const [view, setView] = useState<"Pano" | "Liste">("Pano");
  const [over, setOver] = useState<Record<string, { lane?: string }>>({});
  const [prio, setPrio] = useState<Priority | "">("");
  const [mod, setMod] = useState("");
  const [person, setPerson] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [desc, setDesc] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const laneNames = [...lanes.map((l) => l.name), LANE_NONE];
  const modules = useMemo(() => [...new Set(cards.map((c) => c.module))].sort((a, b) => a.localeCompare(b, "tr")), [cards]);
  const effective = useMemo(() => cards.map((c) => ({ ...c, ...over[c.key] })), [cards, over]);
  const shown = effective.filter((c) => (!prio || c.priority === prio) && (!mod || c.module === mod) && (!person || c.lane === person));
  const changes = Object.keys(over).length;
  const set = (key: string, patch: { lane?: string }) => setOver((o) => ({ ...o, [key]: { ...o[key], ...patch } }));

  // Geniş ekranda boş sütun dar kalır (yer kaplamasın); Jira sütun sırası bozulmaz.
  const cols = BOARD_COLUMNS.map((col) => (shown.some((c) => c.column === col.id) ? "minmax(0,1fr)" : "minmax(0,0.5fr)")).join(" ");

  // Şerit başına sprint taslağına eklenen iş: Backlog + Geliştirmeye Hazır kartlar (canlı)
  const added = (lane: string) =>
    effective.filter((c) => c.movable && c.lane === lane && c.column === "backlog").reduce((s, c) => s + c.effort, 0);

  const card = (c: (typeof effective)[number]) => (
    <li key={c.key} title={`${c.summary}\n${c.module} · ${c.customer}`} className="rounded-lg bg-overlay p-2.5 shadow-raised">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/talep/${c.key}`} className="shrink-0 whitespace-nowrap font-mono text-micro text-primary-ink underline-offset-2 hover:underline">{c.key}</Link>
        {c.waitedHours >= 168 ? <Badge tone="warn">{c.waitedLabel}</Badge> : <span className="text-micro tabular-nums text-muted">{c.waitedLabel}</span>}
      </div>
      <p title={c.summary} className="mt-1 line-clamp-3 text-small font-medium leading-snug text-strong">{c.summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <PrioTag p={c.priority} />
        <span className="inline-flex h-5 items-center rounded-sm bg-raised px-1.5 text-micro font-medium tabular-nums text-body">{num(c.effort)} gün</span>
        {c.lane === LANE_NONE && c.suggestion && <span className="text-micro text-muted">öneri: {c.suggestion}</span>}
      </div>
      {c.movable && (
        <details className="mt-1.5">
          <summary className="inline-flex min-h-7 items-center gap-1 text-small font-medium text-primary-ink pointer-coarse:min-h-11">
            <Icon name="chevron" size={12} className="chev t-brand" />
            Yönet
          </summary>
          <div className="mt-1 space-y-1.5">
            <label className="block text-micro text-muted">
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
      key: (c) => c.key, priority: (c) => PRIORITIES.indexOf(c.priority), column: (c) => COL_INDEX[c.column],
      effort: (c) => c.effort, waited: (c) => c.waitedHours, lane: (c) => c.lane,
    };
    const x = v[sort](a);
    const y = v[sort](b);
    const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr");
    return (r || a.key.localeCompare(b.key)) * (desc ? -1 : 1);
  });

  return (
    <section aria-label="Sprint panosu">
      <div className="mb-3 flex flex-wrap items-end gap-2.5">
        <div className="w-[150px]">
          <Segmented<"Pano" | "Liste"> label="Görünüm" options={["Pano", "Liste"]} value={view} onChange={setView} />
        </div>
        <label className="text-micro text-muted">
          <span className="mb-0.5 block">Öncelik</span>
          <select value={prio} onChange={(e) => setPrio(e.target.value as Priority | "")} className={sel} aria-label="Önceliğe göre süz">
            <option value="">Tümü</option>
            {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="text-micro text-muted">
          <span className="mb-0.5 block">Modül</span>
          <select value={mod} onChange={(e) => setMod(e.target.value)} className={sel} aria-label="Modüle göre süz">
            <option value="">Tümü</option>
            {modules.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="text-micro text-muted">
          <span className="mb-0.5 block">Geliştirici</span>
          <select value={person} onChange={(e) => setPerson(e.target.value)} className={sel} aria-label="Geliştiriciye göre süz">
            <option value="">Tümü</option>
            {laneNames.map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        {view === "Liste" && (
          <div className="flex items-end gap-1.5">
            <label className="text-micro text-muted">
              <span className="mb-0.5 block">Sırala</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={sel} aria-label="Sıralama ölçütü">
                {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <button
              type="button" onClick={() => setDesc((d) => !d)} aria-label={desc ? "Azalan sıra, artana çevir" : "Artan sıra, azalana çevir"}
              className={`${sel} inline-flex items-center`}
            >
              {desc ? "↓ Azalan" : "↑ Artan"}
            </button>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2.5" role="status" aria-live="polite">
          <span className="text-small text-muted">{shown.length} / {cards.length} iş</span>
          {changes > 0 && (
            <>
              <span className="text-small text-strong">{changes} değişiklik (kalıcı değil)</span>
              <button type="button" onClick={() => setOver({})} className={`${sel} font-medium hover:bg-raised`}>Sıfırla</button>
            </>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="board" title="Bu süzgece uyan iş yok">Süzgeçleri temizleyip tekrar dene.</EmptyState>
      ) : view === "Pano" ? (
        <div style={{ ["--cols" as string]: cols } as CSSProperties}>
          {/* Geniş ekranda sütun başlıkları sayfa kayarken üstte sabit kalır (Jira gibi) */}
          <div className="hidden gap-2 bg-page/90 py-2 backdrop-blur xl:sticky xl:top-16 xl:z-10 xl:grid xl:[grid-template-columns:var(--cols)]">
            {BOARD_COLUMNS.map((col) => (
              <StatusTag key={col.id} label={col.label} sub={col.sub} color={col.color} count={shown.filter((c) => c.column === col.id).length} />
            ))}
          </div>

          {laneNames.map((lane) => {
            const info = lanes.find((l) => l.name === lane);
            const inLane = shown.filter((c) => c.lane === lane);
            if (!info && inLane.length === 0 && person === "") return null;
            const add = info ? added(lane) : 0;
            const exceeds = info ? info.load + add > info.capacity + 1e-9 : false;
            const open = !collapsed[lane];
            return (
              <div key={lane} className="mb-3">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setCollapsed((c) => ({ ...c, [lane]: open }))}
                  className="mb-2 flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-surface px-3 py-2 text-left hover:bg-raised pointer-coarse:min-h-11"
                >
                  <Icon name="chevron" size={14} className={`t-brand shrink-0 text-muted ${open ? "rotate-90" : ""}`} />
                  {info ? <Avatar name={info.name} size={24} /> : <span aria-hidden className="inline-flex size-6 items-center justify-center rounded-full bg-raised text-muted"><Icon name="clock" size={12} /></span>}
                  <span className="text-[13.5px] font-semibold text-strong">{lane}</span>
                  <span className="rounded-full bg-page/70 px-1.5 text-small font-semibold tabular-nums text-body">{inLane.length}</span>
                  {info && <span className="hidden text-small text-muted md:inline">{info.modules}</span>}
                  {info && (
                    <span className="ml-auto flex w-full items-center gap-2.5 sm:w-[240px]">
                      <span className="min-w-0 flex-1">
                        <TickMeter capacity={info.capacity} base={info.load} added={add} label={`${info.name} kapasitesi`} valueText={`${num(info.load + add)} / ${info.capacity} iş günü`} />
                      </span>
                      <span className="whitespace-nowrap text-small text-body"><span className="font-semibold text-strong">{num(info.load + add)}</span> / {info.capacity} gün</span>
                    </span>
                  )}
                  {exceeds && <Badge tone="critical">Kapasiteyi Aşıyor</Badge>}
                </button>
                {open && lane === LANE_NONE && (
                  // Sığmayan işlerin hepsi Backlog'dadır: tek sütuna yığmak yerine kartlar sütunlara yayılır (boş şerit kalmaz).
                  <div className="rounded-xl bg-surface p-2">
                    <ul aria-label={`${lane} · BACKLOG`} className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                      {inLane.map(card)}
                    </ul>
                  </div>
                )}
                {open && lane !== LANE_NONE && (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:[grid-template-columns:var(--cols)]">
                    {BOARD_COLUMNS.map((col) => {
                      const list = inLane.filter((c) => c.column === col.id);
                      return (
                        <div key={col.id} className={`min-w-0 rounded-xl bg-surface p-2 ${list.length === 0 ? "hidden xl:block" : ""}`}>
                          <div className="mb-2 xl:hidden">
                            <StatusTag label={col.label} sub={col.sub} color={col.color} count={list.length} />
                          </div>
                          <ul aria-label={`${lane} · ${col.label}`} className="min-h-[40px] space-y-2">{list.map(card)}</ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          {/* İş listesi (Jira work list): tablo değil satır kartları; hiçbir genişlikte kesilmez */}
          <div aria-hidden className="hidden px-3 pb-1.5 text-micro font-semibold tracking-[0.06em] text-muted lg:grid lg:grid-cols-[76px_minmax(0,1fr)_150px_84px_72px_130px_80px] lg:gap-x-3">
            <span>ANAHTAR</span><span>ÖZET</span><span>DURUM</span><span>ÖNCELİK</span><span>SÜRE</span><span>GELİŞTİRİCİ</span><span>DURUMDA</span>
          </div>
          <ul className="space-y-1.5">
            {sorted.map((c) => {
              const col = BOARD_COLUMNS[COL_INDEX[c.column]];
              return (
                <li
                  key={c.key}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg bg-overlay px-3 py-2 shadow-raised lg:grid-cols-[76px_minmax(0,1fr)_150px_84px_72px_130px_80px]"
                >
                  <Link href={`/talep/${c.key}`} className="font-mono text-micro text-primary-ink underline-offset-2 hover:underline">{c.key}</Link>
                  <span className="truncate text-small font-medium text-strong" title={`${c.summary} · ${c.module} · ${c.customer}`}>{c.summary}</span>
                  <span className="justify-self-end lg:justify-self-start"><StatusTag label={col.label} color={col.color} /></span>
                  <div className="col-span-full flex flex-wrap items-center gap-1.5 lg:contents">
                    <PrioTag p={c.priority} />
                    <span className="text-small tabular-nums text-body">{num(c.effort)} gün</span>
                    <span className="inline-flex items-center gap-1.5 text-small text-body">
                      {c.lane !== LANE_NONE && <Avatar name={c.lane} size={18} />}
                      <span className="truncate">{c.lane === LANE_NONE ? "Sığmadı" : c.lane}</span>
                    </span>
                    <span className="text-small tabular-nums text-muted">{c.waitedLabel}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
