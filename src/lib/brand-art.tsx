import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Paylaşım görseli ve Apple ikonu için ortak çizimler (next/og ile çizilir).
 * Logo geometrisi `src/app/icon.svg` ve `BrandMark` ile aynıdır; birini değiştirirsen üçünü de değiştir.
 */

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_ALT = "Talep Akış Analizi: Jira taleplerinde bekleme süresi, atama önerisi ve sprint planı";

/** Marka işareti (çubuklar + uçtaki nokta), `size` piksel kare. */
export function Logo({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <defs>
        <linearGradient id="g" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3aa9ff" />
          <stop offset="1" stopColor="#0b64ad" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#g)" />
      <rect x="13" y="14" width="26" height="9" rx="4.5" fill="#fff" fillOpacity="0.55" />
      <rect x="21" y="27.5" width="30" height="9" rx="4.5" fill="#fff" />
      <rect x="13" y="41" width="19" height="9" rx="4.5" fill="#fff" fillOpacity="0.8" />
      <circle cx="43" cy="45.5" r="4.5" fill="#fff" />
    </svg>
  );
}

/** Paylaşım görseli yazı tipi: Manrope (OFL). Türkçe harfler latin-ext dosyasında. */
export async function ogFonts() {
  const read = (f: string) => readFile(join(process.cwd(), "assets", f));
  const [l7, e7, l8, e8] = await Promise.all([
    read("manrope-latin-700.woff"), read("manrope-latin-ext-700.woff"),
    read("manrope-latin-800.woff"), read("manrope-latin-ext-800.woff"),
  ]);
  return [
    { name: "Manrope", data: l7, weight: 700 as const, style: "normal" as const },
    { name: "ManropeExt", data: e7, weight: 700 as const, style: "normal" as const },
    { name: "Manrope", data: l8, weight: 800 as const, style: "normal" as const },
    { name: "ManropeExt", data: e8, weight: 800 as const, style: "normal" as const },
  ];
}

/** Paylaşım kartı: sol tarafta başlık, sağda bekleme çubuklarından esinli şekil. */
export function ShareCard() {
  const bar = (w: number, color: string, x = 0) => (
    <div style={{ display: "flex", marginLeft: x, width: w, height: 34, borderRadius: 17, background: color }} />
  );
  return (
    <div
      style={{
        width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
        padding: "64px 72px", fontFamily: "Manrope, ManropeExt", color: "#0a0a0a",
        background: "linear-gradient(135deg, #ffffff 0%, #eef6ff 60%, #dcedff 100%)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <Logo size={72} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>Talep Akış</span>
          <span style={{ fontSize: 22, fontWeight: 700, color: "#6b6b6b" }}>MDM Analiz Paneli</span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
          <span style={{ fontSize: 74, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2 }}>Talepler nerede</span>
          <span style={{ fontSize: 74, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2, color: "#0d74c4" }}>bekliyor?</span>
          <span style={{ marginTop: 22, fontSize: 28, fontWeight: 700, color: "#525252", lineHeight: 1.35 }}>
            Bekleme süresi, atama önerisi, sprint panosu ve müşteri hatırlatmaları tek yerde.
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingBottom: 8 }}>
          {bar(250, "rgba(13,116,196,0.35)")}
          {bar(330, "#0d74c4", 60)}
          {bar(210, "rgba(13,116,196,0.6)", 20)}
        </div>
      </div>

      <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: "#6b6b6b" }}>
        Sentetik (sahte) veriyle çalışır · Gerçek bir bulgu değildir
      </div>
    </div>
  );
}
