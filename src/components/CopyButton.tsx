"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

/** Panoya kopyalar ve sonucu ekran okuyucuya da bildirir (canlı bölge). Tarayıcı izin vermezse bunu söyler. */
export function CopyButton({ text, label = "Kopyala" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
    } catch {
      setState("fail");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2400);
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className="t-brand inline-flex min-h-9 items-center gap-1.5 rounded-full bg-sunken px-3.5 text-[13px] font-medium text-strong hover:bg-raised pointer-coarse:min-h-11"
      >
        <Icon name={state === "ok" ? "check" : "copy"} size={15} />
        {label}
      </button>
      <span role="status" aria-live="polite" className="text-[12.5px] text-muted">
        {state === "ok" && "Kopyalandı"}
        {state === "fail" && "Kopyalanamadı: metni elle seçip kopyalayın"}
      </span>
    </span>
  );
}
