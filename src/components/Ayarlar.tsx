"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { atamaSayisi, bosMu, geriAlinabilir } from "@/lib/atamaGecmisi";
import { PALETTES } from "@/lib/palettes";
import { cn } from "@/lib/utils";
import { atamaEylemleri, useAtamalar } from "./AtamaDeposu";
import { Icon } from "./Icon";
import { Button } from "./ds/button";
import { Dialog } from "./ds/dialog";
import { Sheet } from "./ds/sheet";
import { toast } from "./ds/toast";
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

/** Profil satırı: MA simgesi, ad ve unvan. */
function ProfilSatiri() {
  return (
    <>
      <Avatar name={PROFIL.ad} size={36} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-small font-semibold text-strong">{PROFIL.ad}</span>
        <span className="block truncate text-micro text-muted">{PROFIL.unvan}</span>
      </span>
    </>
  );
}

/**
 * Atamalar: Otomatik Atama'daki atamalar ve Sprint Planı'ndaki kart taşımaları ortak depoda tutulur (`AtamaDeposu`).
 * "Son Atamayı Geri Al" en son işlemi çevirir (yoksa pasif); "Tüm Atamaları Sıfırla" her şeyi başlangıçtaki örnek veriye döndürür.
 */
function AtamalarGrubu() {
  const durum = useAtamalar();
  const [onay, setOnay] = useState(false);
  const son = durum.kayit.at(-1);
  const sayi = atamaSayisi(durum);

  const geriAl = () => {
    const kayit = atamaEylemleri.sonuncuyuGeriAl();
    if (kayit) toast.success("Atama Geri Alındı", { description: kayit.etiket });
  };
  const sifirla = () => {
    atamaEylemleri.sifirla();
    setOnay(false);
    toast.success("Atamalar Sıfırlandı", { description: "Başlangıçtaki örnek veriye dönüldü." });
  };

  return (
    <section aria-label="Atamalar" className="space-y-2">
      <Baslik>Atamalar</Baslik>
      <Button variant="secondary" size="sm" className="w-full" disabled={!geriAlinabilir(durum)} onClick={geriAl}>
        Son Atamayı Geri Al
      </Button>
      <p className="text-micro leading-snug text-muted" data-testid="son-atama">{son ? `Son: ${son.etiket}` : "Geri alınacak atama yok."}</p>
      <Button variant="secondary" size="sm" className="w-full" disabled={bosMu(durum)} onClick={() => setOnay(true)}>
        Tüm Atamaları Sıfırla
      </Button>
      <Dialog
        open={onay}
        onOpenChange={setOnay}
        size="sm"
        title="Emin misin?"
        description="Tüm atamalar başlangıçtaki örnek veriye dönecek."
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={() => setOnay(false)}>Vazgeç</Button>
            <Button variant="danger" size="sm" onClick={sifirla}>Sıfırla</Button>
          </>
        )}
      >
        <p className="text-small leading-snug text-body">
          Otomatik Atama’daki atamalar ve Sprint Planı’ndaki kart taşımaları ({sayi}) silinir, geri alma geçmişi de temizlenir.
          Bu işlem geri alınamaz.
        </p>
      </Dialog>
    </section>
  );
}

/** Görünüm (renk, tema) ve Atamalar. */
function AyarlarGovde() {
  const tema = useHtmlAttr("theme", "light") === "dark" ? "Gece" : "Gündüz";
  const palet = useHtmlAttr("palette", "signature");
  const secili = PALETTES.find((p) => p.id === palet) ?? PALETTES[0];

  return (
    <div className="space-y-4">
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
      <AtamalarGrubu />
    </div>
  );
}

/**
 * Kenar çubuğunun altındaki Ayarlar bölümü (geniş ekran). Varsayılan KAPALI: yalnızca profil satırı ve küçük bir ok görünür,
 * böylece kısa ekranda da Sahte Veri notu kaydırmadan görünür. Satıra tıklayınca Görünüm açılır.
 */
export function Ayarlar() {
  const [acik, setAcik] = useState(false);
  return (
    <section aria-label="Ayarlar" className="rounded-xl bg-surface">
      <button
        type="button"
        aria-expanded={acik}
        aria-controls="ayarlar-icerik"
        onClick={() => setAcik((o) => !o)}
        className="t-brand flex w-full items-center gap-2.5 rounded-xl p-3 text-left hover:bg-raised pointer-coarse:min-h-11"
      >
        <span className="sr-only">Ayarlar: </span>
        <ProfilSatiri />
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform", acik && "rotate-180")} strokeWidth={1.75} />
      </button>
      {acik && (
        <div id="ayarlar-icerik" className="px-3 pb-3">
          <AyarlarGovde />
        </div>
      )}
    </section>
  );
}

/** Telefonda (kenar çubuğu yok) üst çubuktaki Ayarlar düğmesi: aynı içeriği sağdan açılan panelde, açılır-kapanır olmadan gösterir (Görünüm ve Atamalar). */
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
        <div className="space-y-4">
          <div className="flex items-center gap-2.5" aria-label="Profil">
            <ProfilSatiri />
          </div>
          <AyarlarGovde />
        </div>
      </Sheet>
    </>
  );
}
