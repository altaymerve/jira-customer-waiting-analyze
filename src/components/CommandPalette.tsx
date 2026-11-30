"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { fold } from "@/lib/assign";
import { searchTickets, type PaletteTicket } from "@/lib/search";
import { Icon, type IconName } from "./Icon";
import { LINKS } from "./Shell";

interface Entry {
  id: string;
  href: string;
  title: string;
  sub: string;
  mono?: string;
  icon: IconName;
}

/**
 * Komut paleti (⌘K / Ctrl K): talep numarası ya da kelimeyle talep bulur, sayfalara gider.
 * Yerel <dialog> kullanır: odak tuzağı, Esc ve arka plan hazır gelir. Yön tuşları + Enter ile klavyeden kullanılır.
 */
export function CommandPalette({ items }: { items: PaletteTicket[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const d = ref.current;
        if (!d) return;
        if (d.open) d.close();
        else d.showModal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const entries = useMemo<Entry[]>(() => {
    const needle = fold(q).trim();
    const pages: Entry[] = LINKS.filter((l) => !needle || fold(l.label).includes(needle)).map((l) => ({
      id: `page-${l.href}`, href: l.href, title: l.label, sub: "Sayfa", icon: l.icon,
    }));
    const tickets: Entry[] = searchTickets(items, q).map((t) => ({
      id: `t-${t.key}`, href: `/talep/${t.key}`, title: t.summary, mono: t.key,
      sub: `${t.module} · ${t.customer} · ${t.priority} · ${t.status}`, icon: "clock",
    }));
    return [...tickets, ...pages];
  }, [q, items]);

  const go = (e: Entry | undefined) => {
    if (!e) return;
    ref.current?.close();
    router.push(e.href);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, entries.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(entries[active]);
    }
  };

  const hasTickets = entries.some((e) => e.id.startsWith("t-"));

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-keyshortcuts="Control+K Meta+K"
        aria-label="Talep ara"
        className="t-brand inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-3.5 text-[13px] text-body hover:bg-raised hover:text-strong pointer-coarse:min-h-11"
      >
        <Icon name="search" size={16} />
        <span className="hidden sm:inline">Talep Ara</span>
        <kbd className="hidden rounded bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-muted md:inline">Ctrl K</kbd>
      </button>

      <dialog
        ref={ref}
        aria-label="Talep ara"
        onClose={() => { setQ(""); setActive(0); }}
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="floating m-auto mt-[12vh] w-[min(640px,calc(100vw-2rem))] border-0 p-0 text-body backdrop:bg-black/45"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" size={18} className="shrink-0 text-muted" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={onInputKey}
            placeholder="Talep no ya da kelime yaz (ör. 1226, EPİAŞ, pano)"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={entries[active] ? `cmd-${entries[active].id}` : undefined}
            aria-label="Talep ara"
            autoComplete="off"
            spellCheck={false}
            className="min-h-14 w-full bg-transparent text-[15px] text-strong placeholder:text-muted focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded bg-sunken px-1.5 py-0.5 font-mono text-[11px] text-muted sm:block">Esc</kbd>
        </div>

        <ul id="cmd-list" role="listbox" aria-label="Sonuçlar" className="max-h-[min(55vh,420px)] overflow-y-auto p-2">
          {entries.map((e, i) => (
            <li
              key={e.id}
              id={`cmd-${e.id}`}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => go(e)}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 ${i === active ? "bg-raised" : ""}`}
            >
              <Icon name={e.icon} size={16} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1">
                <span title={e.title} className="block truncate text-[14px] text-strong">
                  {e.mono && <span className="mr-2 font-mono text-[12px] text-primary-ink">{e.mono}</span>}
                  {e.title}
                </span>
                <span title={e.sub} className="block truncate text-[12px] text-muted">{e.sub}</span>
              </span>
            </li>
          ))}
          {entries.length === 0 && (
            <li role="presentation" className="px-3 py-8 text-center text-[13.5px] text-muted">
              “{q}” için sonuç yok. Talep numarası (ör. 1226) ya da özetten bir kelime dene.
            </li>
          )}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[12px] text-muted">
          <span>↑↓ seç · Enter aç · Esc kapat</span>
          <span>{q ? (hasTickets ? "En fazla 8 talep gösterilir" : "Talep bulunamadı") : `${items.length} talep aranabilir`}</span>
        </div>
        <div role="status" aria-live="polite" className="sr-only">{entries.length} sonuç</div>
      </dialog>
    </>
  );
}
