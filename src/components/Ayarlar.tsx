"use client";

import { useState } from "react";
import { PALETTES } from "@/lib/palettes";
import { Icon } from "./Icon";
import { Sheet } from "./ds/sheet";
import { useHtmlAttr } from "./Shell";
import { Avatar, Segmented } from "./ui";

/** Profil yalnızca görüntüdür: giriş sistemi yok. Baş harfler (MA) adından üretilir. */
const PROFIL = { ad: "Merve Altay", unvan: "İş Analisti Stajyeri" } as const;

/** Renk ve tema seçimi <html> özniteliğine yazılır ve tarayıcıda saklanır; <head> betiği (layout.tsx) açılışta geri yükler. */
function uygula(key: "theme" | "palette", value: string) {
  document.documentElement.setAttribute(`data-${key}`, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    /* depolama kapalıysa seçim yalnızca bu oturumda geçerli kalır */
  }
}

const TEMALAR = ["Gündüz", "Gece"] as const;

function Baslik({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-1.5 text-micro font-semibold uppercase tracking-[0.08em] text-muted">{children}</h3>;
}

/** Profil + Görünüm: kenar çubuğunda ve telefondaki yan panelde aynı içerik. */
export function AyarlarIcerik() {
  const tema = useHtmlAttr("theme", "light") === "dark" ? "Gece" : "Gündüz";
  const palet = useHtmlAttr("palette", "signature");
  const secili = PALETTES.find((p) => p.id === palet) ?? PALETTES[0];

  return (
    <div className="space-y-4">
      <section aria-label="Profil">
        <Baslik>Profil</Baslik>
        <div className="flex items-center gap-2.5">
          <Avatar name={PROFIL.ad} size={36} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-small font-semibold text-strong">{PROFIL.ad}</p>
            <p className="truncate text-micro text-muted">{PROFIL.unvan}</p>
          </div>
        </div>
      </section>

      <section aria-label="Görünüm" className="space-y-3">
        <Baslik>Görünüm</Baslik>
        <div>
          <p className="mb-1 text-micro text-muted">Renk: <span className="font-medium text-body">{secili.label}</span></p>
          <div role="radiogroup" aria-label="Renk paleti" className="grid grid-cols-5 gap-0.5">
            {PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={palet === p.id}
                aria-label={p.label}
                title={p.label}
                onClick={() => uygula("palette", p.id)}
                className="t-brand flex size-9 items-center justify-center rounded-full hover:bg-raised pointer-coarse:size-11"
              >
                <span
                  className="t-brand block rounded-full"
                  style={{
                    background: p.color,
                    width: palet === p.id ? 18 : 14,
                    height: palet === p.id ? 18 : 14,
                    boxShadow: palet === p.id ? "0 0 0 2px var(--overlay), 0 0 0 3.5px " + p.color : "none",
                  }}
                />
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 text-micro text-muted">Tema</p>
          <Segmented<(typeof TEMALAR)[number]> label="Tema" options={TEMALAR} value={tema} onChange={(v) => uygula("theme", v === "Gece" ? "dark" : "light")} />
        </div>
      </section>
    </div>
  );
}

/** Kenar çubuğunun altındaki küçük Ayarlar bölümü (geniş ekran). */
export function Ayarlar() {
  return (
    <section aria-labelledby="ayarlar-baslik" className="rounded-xl bg-surface p-3">
      <h2 id="ayarlar-baslik" className="mb-3 text-small font-semibold text-strong">Ayarlar</h2>
      <AyarlarIcerik />
    </section>
  );
}

/** Telefonda (kenar çubuğu yok) üst çubuktaki Ayarlar düğmesi: aynı içeriği sağdan açılan panelde gösterir. */
export function AyarlarDugmesi() {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        aria-label="Ayarlar"
        title="Ayarlar"
        className="t-brand flex size-10 items-center justify-center rounded-full bg-surface text-body hover:bg-raised hover:text-strong pointer-coarse:size-11 lg:hidden"
      >
        <Icon name="settings" />
      </button>
      <Sheet open={acik} onOpenChange={setAcik} side="right" size="md" title="Ayarlar">
        <AyarlarIcerik />
      </Sheet>
    </>
  );
}
