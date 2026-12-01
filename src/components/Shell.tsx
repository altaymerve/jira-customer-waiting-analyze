"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PALETTES } from "@/lib/palettes";
import { BrandMark, Icon, type IconName } from "./Icon";

export const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Genel Bakış", icon: "overview" },
  { href: "/atama", label: "Atama Önerisi", icon: "assign" },
  { href: "/havuz", label: "Otomatik Atama", icon: "pool" },
  { href: "/hatirlatmalar", label: "Müşteri Hatırlatmaları", icon: "bell" },
  { href: "/sprint", label: "Sprint Planı", icon: "sprint" },
  { href: "/kadro", label: "Ekip", icon: "team" },
  { href: "/ekip", label: "Ekip Yükü", icon: "gauge" },
  { href: "/statuler", label: "Statüler", icon: "status" },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <BrandMark />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-strong">Talep Akış</span>
        <span className="block text-[12px] text-muted">MDM Analiz Paneli</span>
      </span>
    </Link>
  );
}

/** Menü satırının sağındaki sayı rozeti (ör. zamanı gelen hatırlatma). Ekran okuyucu sayıyı ve anlamını okur. */
function NavCount({ n, on }: { n?: number; on?: boolean }) {
  if (!n) return null;
  return (
    <span
      className={`ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-micro font-semibold tabular-nums ${
        on ? "bg-primary text-on-primary" : "bg-primary-wash text-primary-ink"
      }`}
    >
      {n}
      <span className="sr-only"> bekleyen uyarı</span>
    </span>
  );
}

export function SidebarNav({ badges = {} }: { badges?: Record<string, number> }) {
  const active = useActive();
  return (
    <nav aria-label="Ana gezinme">
      <ul className="space-y-1">
        {LINKS.map((l) => {
          const on = active(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={`t-brand group relative flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-[13.5px] ${
                  on ? "bg-raised font-medium text-strong" : "text-body hover:bg-surface hover:text-strong"
                }`}
              >
                {on && <span aria-hidden className="absolute -left-4 top-2.5 h-6 w-[3px] rounded-r-full bg-primary" />}
                <Icon name={l.icon} className={on ? "text-primary-ink" : "text-muted group-hover:text-body"} />
                {l.label}
                <NavCount n={badges[l.href]} on={on} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileNav({ badges = {} }: { badges?: Record<string, number> }) {
  const active = useActive();
  return (
    <nav aria-label="Ana gezinme" className="-mx-4 overflow-x-auto px-4 pb-3 lg:hidden">
      <ul className="flex gap-2 whitespace-nowrap">
        {LINKS.map((l) => {
          const on = active(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={on ? "page" : undefined}
                className={`t-brand flex min-h-10 items-center gap-2 rounded-full px-3.5 text-[13.5px] pointer-coarse:min-h-11 ${
                  on ? "bg-strong font-medium text-page" : "bg-surface text-body"
                }`}
              >
                <Icon name={l.icon} size={16} />
                {l.label}
                {badges[l.href] ? (
                  <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-micro font-semibold tabular-nums ${on ? "bg-page/25 text-page" : "bg-primary-wash text-primary-ink"}`}>
                    {badges[l.href]}
                    <span className="sr-only"> bekleyen uyarı</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** <html> özniteliğini harici durum olarak okur; <head> betiği ve düğmeler onu değiştirir. */
function useHtmlAttr(name: string, fallback: string) {
  return useSyncExternalStore(
    (notify) => {
      const mo = new MutationObserver(notify);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: [`data-${name}`] });
      return () => mo.disconnect();
    },
    () => document.documentElement.getAttribute(`data-${name}`) ?? fallback,
    () => fallback,
  );
}

/** Palet seçici: mevcut paleti gösteren düğme; açılınca 10 paletlik ızgara. Dışarı tıklama ve Esc kapatır. */
function PalettePicker({ palette, onPick }: { palette: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = PALETTES.find((p) => p.id === palette) ?? PALETTES[0];

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Renk paleti: ${current.label}`}
        title="Renk Paleti"
        onClick={() => setOpen((o) => !o)}
        className="t-brand flex size-10 items-center justify-center rounded-full bg-surface hover:bg-raised pointer-coarse:size-11"
      >
        <span
          className="block size-4 rounded-full"
          style={{ background: current.color, boxShadow: "0 0 0 2px var(--page-bg), 0 0 0 3.5px " + current.color }}
        />
      </button>
      {open && (
        <div className="floating absolute right-0 top-full z-30 mt-2 p-2.5">
          <div role="radiogroup" aria-label="Renk paleti" className="grid grid-cols-5 gap-1">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={palette === p.id}
                aria-label={p.label}
                title={p.label}
                onClick={() => {
                  onPick(p.id);
                  setOpen(false);
                }}
                className="t-brand flex size-9 items-center justify-center rounded-full hover:bg-surface pointer-coarse:size-11"
              >
                <span
                  className="t-brand block rounded-full"
                  style={{
                    background: p.color,
                    width: palette === p.id ? 18 : 14,
                    height: palette === p.id ? 18 : 14,
                    boxShadow: palette === p.id ? "0 0 0 2px var(--overlay), 0 0 0 3.5px " + p.color : "none",
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ThemeControls() {
  const theme = useHtmlAttr("theme", "light") === "dark" ? "dark" : "light";
  const palette = useHtmlAttr("palette", "signature");

  const apply = (key: "theme" | "palette", value: string) => {
    document.documentElement.setAttribute(`data-${key}`, value);
    try {
      localStorage.setItem(key, value);
    } catch {}
  };

  return (
    <div className="flex items-center gap-2">
      <PalettePicker palette={palette} onPick={(id) => apply("palette", id)} />
      <button
        onClick={() => apply("theme", theme === "dark" ? "light" : "dark")}
        aria-label={theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
        title={theme === "dark" ? "Açık Tema" : "Koyu Tema"}
        className="t-brand flex size-10 items-center justify-center rounded-full bg-surface text-body hover:bg-raised hover:text-strong pointer-coarse:size-11"
      >
        <Icon name={theme === "dark" ? "sun" : "moon"} />
      </button>
    </div>
  );
}
