"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Sayfa geçişlerinde üstte ince ilerleme çubuğu (yükleme animasyonu).
 * Sayfa içi bir bağlantıya tıklanınca başlar, adres değişince tamamlanıp söner. Yeni sayfa hazır olana
 * kadar çubuk yavaşça %85'e kadar ilerler; böylece uzun süren açılışta da "bir şey oluyor" hissi verir.
 */
export function NavProgress() {
  const path = usePathname();
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const last = useRef(path);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      clearTimeout(timer.current);
      setPhase("loading");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    setPhase("done");
    timer.current = setTimeout(() => setPhase("idle"), 420);
    return () => clearTimeout(timer.current);
  }, [path]);

  if (phase === "idle") return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5">
      <div className={phase === "loading" ? "nav-progress-run" : "nav-progress-done"} />
    </div>
  );
}
