/** Renk paletleri (dev-starter). Her paletin açık ve koyu kuralı globals.css içinde tanımlıdır; test bunu denetler. */
export const PALETTES = [
  { id: "signature", label: "Signature (mavi)", color: "#0d74c4" },
  { id: "verdant", label: "Verdant (yeşil)", color: "#0f7a5a" },
  { id: "iris", label: "Iris (mor)", color: "#5b4bd6" },
  { id: "ember", label: "Ember (turuncu)", color: "#b45309" },
  { id: "cobalt", label: "Cobalt (kobalt mavi)", color: "#2563eb" },
  { id: "violet", label: "Violet (menekşe)", color: "#7c3aed" },
  { id: "rose", label: "Rose (pembe)", color: "#db2777" },
  { id: "ruby", label: "Ruby (kırmızı)", color: "#dc2626" },
  { id: "tangerine", label: "Tangerine (mandalina)", color: "#c2410c" },
  { id: "jade", label: "Jade (yeşim)", color: "#047857" },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];
