"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { BrandMark, Icon, type IconName } from "./Icon";

const LINKS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Genel Bakış", icon: "overview" },
  { href: "/atama", label: "Atama Önerisi", icon: "assign" },
  { href: "/hatirlatmalar", label: "Müşteri Hatırlatmaları", icon: "bell" },
  { href: "/sprint", label: "Sprint Planı", icon: "sprint" },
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

export function SidebarNav() {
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
                className={`t-brand group relative flex min-h-11 items-center gap-3 rounded-md px-3 text-[14px] ${
                  on ? "bg-raised font-medium text-strong" : "text-body hover:bg-surface hover:text-strong"
                }`}
              >
                {on && <span aria-hidden className="absolute -left-4 top-2.5 h-6 w-[3px] rounded-r-full bg-primary" />}
                <Icon name={l.icon} className={on ? "text-primary-ink" : "text-muted group-hover:text-body"} />
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileNav() {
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const PALETTES = [
  { id: "signature", label: "Signature (mavi)", color: "#0d74c4" },
  { id: "verdant", label: "Verdant (yeşil)", color: "#0f7a5a" },
  { id: "iris", label: "Iris (mor)", color: "#5b4bd6" },
  { id: "ember", label: "Ember (turuncu)", color: "#b45309" },
];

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
      <div role="radiogroup" aria-label="Renk paleti" className="flex items-center gap-1 rounded-full bg-surface p-1">
        {PALETTES.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={palette === p.id}
            aria-label={p.label}
            title={p.label}
            onClick={() => apply("palette", p.id)}
            className="t-brand flex size-8 items-center justify-center rounded-full pointer-coarse:size-11"
          >
            <span
              className="t-brand block rounded-full"
              style={{
                background: p.color,
                width: palette === p.id ? 16 : 12,
                height: palette === p.id ? 16 : 12,
                boxShadow: palette === p.id ? "0 0 0 2px var(--page-bg), 0 0 0 3.5px " + p.color : "none",
              }}
            />
          </button>
        ))}
      </div>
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
