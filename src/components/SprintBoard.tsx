"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties, type DragEvent } from "react";
import { GripVertical, Info, PanelRight, TriangleAlert } from "lucide-react";
import { cardWarnings, checkMove, type LaneLoad } from "@/lib/boardWarnings";
import { num } from "@/lib/format";
import { PRIORITIES, type Priority } from "@/lib/types";
import { Icon } from "./Icon";
import { Avatar, Badge, EmptyState, Segmented, StatusTag, TickMeter } from "./ui";
import { SelectField } from "./ds/select";
import { Button } from "./ds/button";
import { Dialog } from "./ds/dialog";
import { Sheet } from "./ds/sheet";
import { toast } from "./ds/toast";
import { Tooltip } from "./ds/tooltip";
import { atamaEylemleri, useAtamalar } from "./AtamaDeposu";
import { cn } from "@/lib/utils";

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
  /** Tam ad (ad soyad) */
  fullName: string;
  modules: string;
  capacity: number;
  /** Açık geliştirme işlerinin kalan kısmı (adam/gün) */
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

const COL_INDEX = Object.fromEntries(BOARD_COLUMNS.map((c, i) => [c.id, i])) as Record<ColId, number>;
type Patch = { lane?: string; column?: ColId };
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
 * Kartlar sürüklenip başka bir sütuna (durum) ya da başka bir geliştiriciye bırakılabilir; dokunmatik ekran ve klavye için her kartta
 * "Yönet" menüsü aynı işi yapar. Taşımalar ortak depoda (`AtamaDeposu`) durur: sayfalar arası geçişte ve yenilemede kalır, Ayarlar'dan
 * geri alınır. Jira'ya yazılmaz.
 */
export function SprintBoard({ cards, lanes }: { cards: BoardCard[]; lanes: BoardLane[] }) {
  const [view, setView] = useState<"Pano" | "Liste">("Pano");
  const durum = useAtamalar();
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [lastMoved, setLastMoved] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [confirmMove, setConfirmMove] = useState<{ key: string; lane: string; column: ColId; after: number; capacity: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [prio, setPrio] = useState<Priority | "">("");
  const [mod, setMod] = useState("");
  const [person, setPerson] = useState("");
  const [sort, setSort] = useState<SortKey>("priority");
  const [desc, setDesc] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const laneNames = [...lanes.map((l) => l.name), LANE_NONE];
  /** Şerit adının tam hali (ad soyad); sığmayan şeridi ve bilinmeyen adlar olduğu gibi kalır. */
  const full = (n: string) => lanes.find((l) => l.name === n)?.fullName ?? n;
  const laneOptions = laneNames.map((n) => ({ value: n, label: full(n) }));
  const modules = useMemo(() => [...new Set(cards.map((c) => c.module))].sort((a, b) => a.localeCompare(b, "tr")), [cards]);
  // Depodaki taşımalar: bilinmeyen talep, şerit ya da sütun varsa o kayıt yok sayılır (veri değiştiyse sayfa bozulmasın).
  const over = useMemo(() => {
    const out: Record<string, Patch> = {};
    const seritler = new Set([...lanes.map((l) => l.name), LANE_NONE]);
    const talepler = new Set(cards.map((c) => c.key));
    for (const [key, y] of Object.entries(durum.sprint)) {
      if (!talepler.has(key)) continue;
      const lane = y.lane && seritler.has(y.lane) ? y.lane : undefined;
      const column = y.column && y.column in COL_INDEX ? (y.column as ColId) : undefined;
      if (lane || column) out[key] = { ...(lane ? { lane } : {}), ...(column ? { column } : {}) };
    }
    return out;
  }, [durum.sprint, cards, lanes]);
  const effective = useMemo(() => cards.map((c) => ({ ...c, ...over[c.key] })), [cards, over]);
  const shown = effective.filter((c) => (!prio || c.priority === prio) && (!mod || c.module === mod) && (!person || c.lane === person));
  const changes = Object.keys(over).length;

  const colLabel = (c: ColId) => BOARD_COLUMNS[COL_INDEX[c]].label;
  /** Bir geliştiricinin yükü (kapasite aşımı kontrolü ve uyarılar için); sığmayan şeridin kapasitesi yoktur. */
  const loadOf = (laneName: string): LaneLoad | undefined => {
    const info = lanes.find((l) => l.name === laneName);
    return info ? { fullName: info.fullName, capacity: info.capacity, load: info.load, added: added(laneName) } : undefined;
  };

  /** Kartı şeride + sütuna yerleştirir; ilk haline dönerse değişiklik kaydı silinir (sayaç doğru kalır). Sonucu toast söyler, Geri Al'ı vardır. */
  const place = (key: string, lane: string, column: ColId) => {
    const orig = cards.find((c) => c.key === key);
    const cur = effective.find((c) => c.key === key);
    if (!orig || !cur || (cur.lane === lane && cur.column === column)) return;
    const next: Patch = {};
    if (lane !== orig.lane) next.lane = lane;
    if (column !== orig.column) next.column = column;
    const what = [
      cur.lane !== lane ? `${full(cur.lane)} → ${full(lane)}` : null,
      cur.column !== column ? `${colLabel(cur.column)} → ${colLabel(column)}` : null,
    ].filter(Boolean).join(" · ");
    // Tek kayıt satırı: Ayarlar'daki "Son atamayı geri al" ve toast'taki Geri Al aynı satırı geri çevirir.
    const id = atamaEylemleri.uygula("sprint", `${key} taşındı: ${what}`, [{ alan: "sprint", anahtar: key, deger: Object.keys(next).length ? next : undefined }]);
    if (!id) return;
    setLastMoved(key);
    toast.undo(`${key} Taşındı`, () => {
      atamaEylemleri.kayitGeriAl(id);
      setLastMoved(key);
    }, { description: what });
  };

  /** Taşıma: kapasiteyi aşacaksa önce onay penceresi, değilse doğrudan yerleştirir. */
  const move = (key: string, lane: string, column: ColId) => {
    const cur = effective.find((c) => c.key === key);
    if (!cur) return;
    const chk = checkMove({ sameLane: cur.lane === lane, effort: cur.effort, target: loadOf(lane) });
    if (chk.needsConfirm) setConfirmMove({ key, lane, column, after: chk.after, capacity: chk.capacity });
    else place(key, lane, column);
  };

  /** Tüm değişiklikleri geri alır; toast'taki Geri Al hepsini geri getirir. */
  const resetAll = () => {
    const n = Object.keys(over).length;
    const istekler = Object.keys(durum.sprint).map((anahtar) => ({ alan: "sprint" as const, anahtar, deger: undefined }));
    const id = atamaEylemleri.uygula("sprint", "Sprint taşımaları sıfırlandı", istekler);
    setConfirmReset(false);
    if (id) toast.undo("Değişiklikler Sıfırlandı", () => atamaEylemleri.kayitGeriAl(id), { description: `${n} kart özgün yerine döndü.` });
  };

  /** Bırakma hedefi: bir şerit × sütun hücresi. */
  const zone = (lane: string, col: ColId) => {
    const id = `${lane}|${col}`;
    return {
      onDragOver: (e: DragEvent) => {
        if (!dragKey) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (hover !== id) setHover(id);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover((h) => (h === id ? null : h));
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        const k = e.dataTransfer.getData("text/plain") || dragKey;
        setHover(null);
        setDragKey(null);
        if (k) move(k, lane, col);
      },
      className: hover === id ? "ring-2 ring-primary bg-primary-wash" : dragKey ? "outline-dashed outline-1 -outline-offset-1 outline-line-strong" : "",
    };
  };

  // Geniş ekranda boş sütun dar kalır (yer kaplamasın); Jira sütun sırası bozulmaz.
  const cols = BOARD_COLUMNS.map((col) => (shown.some((c) => c.column === col.id) ? "minmax(0,1fr)" : "minmax(0,0.5fr)")).join(" ");

  // Şerit başına sprint taslağına eklenen iş: Backlog + Geliştirmeye Hazır kartlar (canlı)
  const added = (lane: string) =>
    effective.filter((c) => c.movable && c.lane === lane && c.column === "backlog").reduce((s, c) => s + c.effort, 0);

  const card = (c: (typeof effective)[number]) => (
    <li
      key={c.key}
      draggable
      onClick={(e) => {
        // Bağlantı, düğme ve seçim kutuları kendi işini yapar; kartın boş yerine tıklayınca ayrıntı açılır.
        if ((e.target as HTMLElement).closest("a,button,summary,details,input,[role=combobox],[role=listbox]")) return;
        setDetail(c.key);
      }}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", c.key);
        e.dataTransfer.effectAllowed = "move";
        setTimeout(() => setDragKey(c.key), 0); // yerleşim değişimi sürüklemeyi iptal etmesin
      }}
      onDragEnd={() => { setDragKey(null); setHover(null); }}
      onAnimationEnd={() => setLastMoved((k) => (k === c.key ? null : k))}
      className={cn(
        "cursor-grab rounded-lg bg-overlay p-2.5 shadow-raised transition-opacity active:cursor-grabbing",
        dragKey === c.key && "opacity-40",
        over[c.key] && "ring-1 ring-primary/45",
        lastMoved === c.key && "card-drop",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-0.5">
          <GripVertical aria-hidden className="-ml-1 size-3.5 shrink-0 text-muted/70" strokeWidth={1.75} />
          <Link href={`/talep/${c.key}`} className="shrink-0 whitespace-nowrap font-mono text-micro text-primary-ink underline-offset-2 hover:underline">{c.key}</Link>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <Tooltip label={`Bu durumda geçen süre: ${c.waitedLabel}`}>
            <span tabIndex={0} className="inline-flex rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {c.waitedHours >= 168 ? <Badge tone="warn">{c.waitedLabel}</Badge> : <span className="text-micro tabular-nums text-muted">{c.waitedLabel}</span>}
            </span>
          </Tooltip>
          <Tooltip label="Ayrıntıyı Aç">
            <button
              type="button" onClick={() => setDetail(c.key)} aria-label={`${c.key} ayrıntısını aç`}
              className="inline-grid size-6 place-items-center rounded-md text-muted hover:bg-raised hover:text-strong pointer-coarse:size-9"
            >
              <PanelRight aria-hidden className="size-3.5" strokeWidth={1.75} />
            </button>
          </Tooltip>
        </span>
      </div>
      <p title={c.summary} className="mt-1 line-clamp-3 text-small font-medium leading-snug text-strong">{c.summary}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <PrioTag p={c.priority} />
        <span className="inline-flex h-5 items-center rounded-sm bg-raised px-1.5 text-micro font-medium tabular-nums text-body">{num(c.effort)} gün</span>
        {c.lane === LANE_NONE && c.suggestion && <span className="whitespace-nowrap text-micro text-muted">öneri: {full(c.suggestion)}</span>}
      </div>
      {(
        <details className="mt-1.5">
          <summary className="inline-flex min-h-7 items-center gap-1 text-small font-medium text-primary-ink pointer-coarse:min-h-11">
            <Icon name="chevron" size={12} className="chev t-brand" />
            Yönet
          </summary>
          <div className="mt-1 space-y-1.5">
            {c.lane !== LANE_NONE && (
              <SelectField compact label="Durum" value={c.column} onChange={(v) => move(c.key, c.lane, v as ColId)} options={BOARD_COLUMNS.map((x) => ({ value: x.id, label: `${x.label} · ${x.sub}` }))} />
            )}
            <SelectField compact label="Geliştirici" value={c.lane} onChange={(v) => move(c.key, v, c.column)} options={laneOptions} />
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
        <SelectField compact label="Öncelik" className="w-36" value={prio} onChange={(v) => setPrio(v as Priority | "")} options={[{ value: "", label: "Tümü" }, ...PRIORITIES]} />
        <SelectField compact label="Modül" className="w-48" value={mod} onChange={setMod} options={[{ value: "", label: "Tümü" }, ...modules]} />
        <SelectField compact label="Geliştirici" className="w-44" value={person} onChange={setPerson} options={[{ value: "", label: "Tümü" }, ...laneOptions]} />
        {view === "Liste" && (
          <div className="flex items-end gap-1.5">
            <SelectField compact label="Sırala" className="w-44" value={sort} onChange={(v) => setSort(v as SortKey)} options={SORTS.map((s) => ({ value: s.id, label: s.label }))} />
            <Button
              variant="secondary" size="sm" onClick={() => setDesc((d) => !d)} aria-label={desc ? "Azalan sıra, artana çevir" : "Artan sıra, azalana çevir"}
              className="pointer-coarse:h-11"
            >
              {desc ? "↓ Azalan" : "↑ Artan"}
            </Button>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2.5" role="status" aria-live="polite">
          <span className="text-small text-muted">{shown.length} / {cards.length} iş</span>
          {changes > 0 && (
            <>
              <span className="text-small text-strong">{changes} değişiklik (Jira’ya yazılmaz)</span>
              <Button variant="secondary" size="sm" onClick={() => setConfirmReset(true)} className="pointer-coarse:h-11">Sıfırla</Button>
            </>
          )}
        </div>
      </div>

      {view === "Pano" && shown.length > 0 && (
        <p className="mb-2 text-small text-muted">Kartı tutup başka bir sütuna ya da geliştiriciye bırakın; telefonda ve klavyede kartın Yönet menüsünü kullanın.</p>
      )}

      {shown.length === 0 ? (
        <EmptyState icon="board" title="Bu Filtreye Uyan İş Yok">Filtreleri temizleyip tekrar dene.</EmptyState>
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
                  <span className="whitespace-nowrap text-[13.5px] font-semibold text-strong">{full(lane)}</span>
                  <span className="rounded-full bg-page/70 px-1.5 text-small font-semibold tabular-nums text-body">{inLane.length}</span>
                  {info && <span className="hidden text-small text-muted md:inline">{info.modules}</span>}
                  {info && (
                    <span className="ml-auto flex w-full items-center gap-2.5 sm:w-[240px]">
                      <span className="min-w-0 flex-1">
                        <TickMeter capacity={info.capacity} base={info.load} added={add} label={`${info.name} kapasitesi`} valueText={`${num(info.load + add)} / ${info.capacity} adam/gün`} />
                      </span>
                      <span className="whitespace-nowrap text-small text-body"><span className="font-semibold text-strong">{num(info.load + add)}</span> / {info.capacity} gün</span>
                    </span>
                  )}
                  {exceeds && <Badge tone="critical">Kapasiteyi Aşıyor</Badge>}
                </button>
                {open && lane === LANE_NONE && (
                  // Sığmayan işlerin hepsi Backlog'dadır: tek sütuna yığmak yerine kartlar sütunlara yayılır (boş şerit kalmaz).
                  <div {...(({ className: zc, ...zr }) => ({ ...zr, className: cn("rounded-xl bg-surface p-2 transition-shadow", zc) }))(zone(lane, "backlog"))}>
                    <ul aria-label={`${lane} · BACKLOG`} className="grid min-h-[56px] items-start gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                      {inLane.map(card)}
                    </ul>
                  </div>
                )}
                {open && lane !== LANE_NONE && (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:[grid-template-columns:var(--cols)]">
                    {BOARD_COLUMNS.map((col) => {
                      const list = inLane.filter((c) => c.column === col.id);
                      const { className: zc, ...zr } = zone(lane, col.id);
                      return (
                        <div key={col.id} {...zr} className={cn("min-w-0 rounded-xl bg-surface p-2 transition-shadow", list.length === 0 && !dragKey && "hidden xl:block", zc)}>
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
          <div aria-hidden className="hidden px-3 pb-1.5 text-micro font-semibold tracking-[0.06em] text-muted lg:grid lg:grid-cols-[76px_minmax(0,1fr)_150px_84px_72px_160px_80px] lg:gap-x-3">
            <span>ANAHTAR</span><span>ÖZET</span><span>DURUM</span><span>ÖNCELİK</span><span>SÜRE</span><span>GELİŞTİRİCİ</span><span>DURUMDA</span>
          </div>
          <ul className="space-y-1.5">
            {sorted.map((c) => {
              const col = BOARD_COLUMNS[COL_INDEX[c.column]];
              return (
                <li
                  key={c.key}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("a,button")) return;
                    setDetail(c.key);
                  }}
                  className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-lg bg-overlay px-3 py-2 shadow-raised hover:bg-surface lg:grid-cols-[76px_minmax(0,1fr)_150px_84px_72px_160px_80px]"
                >
                  <Link href={`/talep/${c.key}`} className="font-mono text-micro text-primary-ink underline-offset-2 hover:underline">{c.key}</Link>
                  <span className="truncate text-small font-medium text-strong" title={`${c.summary} · ${c.module} · ${c.customer}`}>{c.summary}</span>
                  <span className="justify-self-end lg:justify-self-start"><StatusTag label={col.label} color={col.color} /></span>
                  <div className="col-span-full flex flex-wrap items-center gap-1.5 lg:contents">
                    <PrioTag p={c.priority} />
                    <span className="text-small tabular-nums text-body">{num(c.effort)} gün</span>
                    <span className="inline-flex items-center gap-1.5 text-small text-body">
                      {c.lane !== LANE_NONE && <Avatar name={c.lane} size={18} />}
                      <span className="whitespace-nowrap" title={c.lane === LANE_NONE ? undefined : full(c.lane)}>{c.lane === LANE_NONE ? "Sığmadı" : full(c.lane)}</span>
                    </span>
                    <span className="text-small tabular-nums text-muted">{c.waitedLabel}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Ayrıntı yan paneli: kartın uyarıları, durum ve geliştirici değiştirme, bilgiler */}
      {(() => {
        const d = detail ? effective.find((c) => c.key === detail) : undefined;
        const orig = detail ? cards.find((c) => c.key === detail) : undefined;
        if (!d || !orig) return <Sheet open={false} onOpenChange={() => setDetail(null)} title="" />;
        const col = BOARD_COLUMNS[COL_INDEX[d.column]];
        // Yalnızca değişen kısım yazılır: aynı kişide durum, aynı durumda kişi, ikisi de değiştiyse ikisi.
        const where = (lane: string, column: ColId) => (orig.lane === d.lane ? colLabel(column) : orig.column === d.column ? full(lane) : `${full(lane)} · ${colLabel(column)}`);
        const moved = over[d.key] ? { from: where(orig.lane, orig.column), to: where(d.lane, d.column) } : undefined;
        const warns = cardWarnings({
          key: d.key, unplaced: d.lane === LANE_NONE, suggestion: d.suggestion ? full(d.suggestion) : null,
          waitedHours: d.waitedHours, awaitingCustomer: d.column === "musteri", lane: loadOf(d.lane), moved,
        });
        const fact = (k: string, v: React.ReactNode) => (
          <div className="flex items-baseline justify-between gap-4 py-1.5">
            <dt className="text-small text-muted">{k}</dt>
            <dd className="min-w-0 text-right text-small font-medium text-strong">{v}</dd>
          </div>
        );
        return (
          <Sheet
            open
            side="right"
            size="md"
            onOpenChange={(o) => { if (!o) setDetail(null); }}
            title={<span className="font-mono">{d.key}</span>}
            description={d.summary}
            status={<StatusTag label={col.label} sub={col.sub} color={col.color} />}
            footerStart={moved ? (
              <Button variant="ghost" size="sm" onClick={() => place(d.key, orig.lane, orig.column)}>Eski Yerine Al</Button>
            ) : undefined}
            footer={(
              <Link href={`/talep/${d.key}`} className="inline-flex h-9 items-center rounded-md bg-overlay px-3.5 text-small font-semibold text-strong shadow-sm hover:shadow-md">
                Talep Sayfasına Git
              </Link>
            )}
          >
            <div className="space-y-6">
              <section aria-label="Uyarılar">
                <h3 className="mb-2 text-small font-semibold text-strong">Uyarılar</h3>
                {warns.length === 0 ? (
                  <p className="text-small text-muted">Bu kart için uyarı yok.</p>
                ) : (
                  <ul className="space-y-2">
                    {warns.map((w) => (
                      <li key={w.id} className="flex gap-2.5 rounded-lg bg-surface p-2.5 text-small leading-snug text-body">
                        {w.tone === "info"
                          ? <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
                          : <TriangleAlert aria-hidden className={cn("mt-0.5 size-4 shrink-0", w.tone === "critical" ? "text-danger" : "text-warning")} strokeWidth={1.75} />}
                        <span>{w.text}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-label="Taşı" className="space-y-3">
                <h3 className="text-small font-semibold text-strong">Taşı</h3>
                {d.lane !== LANE_NONE && (
                  <SelectField label="Durum" value={d.column} onChange={(v) => move(d.key, d.lane, v as ColId)} options={BOARD_COLUMNS.map((x) => ({ value: x.id, label: `${x.label} · ${x.sub}` }))} />
                )}
                <SelectField label="Geliştirici" value={d.lane} onChange={(v) => move(d.key, v, d.column)} options={laneOptions} />
              </section>

              <section aria-label="Bilgiler">
                <h3 className="mb-1 text-small font-semibold text-strong">Bilgiler</h3>
                <dl className="divide-y divide-line-soft">
                  {fact("Öncelik", <PrioTag p={d.priority} />)}
                  {fact("İş Süresi", `${num(d.effort)} adam/gün`)}
                  {fact("Bu Durumda", d.waitedLabel)}
                  {fact("Modül", d.module)}
                  {fact("Müşteri", d.customer)}
                  {fact("Analist", d.analyst ?? "Atanmadı")}
                </dl>
              </section>
            </div>
          </Sheet>
        );
      })()}

      <Dialog
        open={confirmMove !== null}
        onOpenChange={(o) => { if (!o) setConfirmMove(null); }}
        size="sm"
        title="Kapasiteyi Aşıyor"
        description={confirmMove ? `${full(confirmMove.lane)} için ${confirmMove.key} eklenince yük ${num(confirmMove.after)} / ${num(confirmMove.capacity)} adam/gün olur.` : undefined}
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmMove(null)}>Vazgeç</Button>
            <Button size="sm" onClick={() => { if (confirmMove) place(confirmMove.key, confirmMove.lane, confirmMove.column); setConfirmMove(null); }}>Yine de Taşı</Button>
          </>
        )}
      >
        <p className="text-small text-body">Bu taşıma Jira’ya yazılmaz ve istediğin zaman geri alınabilir (Ayarlar bölümünden ya da toast’taki Geri Al ile).</p>
      </Dialog>

      <Dialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        size="sm"
        title="Tüm Değişiklikleri Sıfırla"
        description={`${changes} kart özgün yerine döner.`}
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>Vazgeç</Button>
            <Button variant="danger" size="sm" onClick={resetAll}>Sıfırla</Button>
          </>
        )}
      >
        <p className="text-small text-body">Bu değişiklikler Jira’ya yazılmamıştı; sıfırlayınca sprint panosu özgün haline döner. Toast’taki Geri Al ile geri getirebilirsin.</p>
      </Dialog>
    </section>
  );
}
