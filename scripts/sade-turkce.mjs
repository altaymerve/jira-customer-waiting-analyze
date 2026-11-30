/**
 * Tek seferlik sadeleştirme: Türkçede gündelik konuşmada yaygın olmayan sözcükleri yaygın karşılıklarıyla değiştirir.
 * (ortanca → tipik, süzgeç → filtre, çentik → kutucuk, iş günü → adam/gün). Sıra önemli: uzun kalıplar önce.
 * Kullanım: node scripts/sade-turkce.mjs
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const RULES = [
  // adam/gün (eski, yaygın yazım)
  ["Yazılım dünyasında buna “adam/gün” de denir.", "Yazılım dünyasında bu birime “adam/gün” denir."],
  ["İş günü", "Adam/gün"],
  ["iş günlük", "adam/günlük"],
  ["iş günüdür", "adam/gündür"],
  ["iş günü", "adam/gün"],
  // ortanca -> tipik
  ["Benzer 5 işin ortancası", "Benzer 5 işin tipik süresi"],
  ["bu ortancayla kıyası", "bu tipik süreyle kıyası"],
  ["ekibin ortancasına göre", "ekibin tipik süresine göre"],
  ["Ortanca analiz süresi", "Tipik analiz süresi"],
  ["Ortanca geliştirme süresi", "Tipik geliştirme süresi"],
  ["ortanca süreleri", "tipik süreleri"],
  ["ortanca süre", "tipik süre"],
  ["taleplerin ortanca dönüşü", "taleplerin tipik dönüşü"],
  ["Aylık ortanca", "Aylık tipik"],
  ["aylık ortanca", "aylık tipik"],
  ["göre ortanca, gün", "göre tipik süre, gün"],
  ["Ortanca", "Tipik"],
  ["ortanca", "tipik"],
  // süzgeç -> filtre
  ["Süzgeçleri", "Filtreleri"],
  ["süzgeçleri", "filtreleri"],
  ["süzgece", "filtreye"],
  ["Süzgeç", "Filtre"],
  ["süzgeç", "filtre"],
  ["ara, süz, sırala", "ara, filtrele, sırala"],
  ["göre süz\"", "göre filtrele\""],
  // çentik -> kutucuk
  ["çentikler", "kutucuklar"],
  ["çentikli", "kutucuklu"],
  ["Çentikli", "Kutucuklu"],
  ["çentik", "kutucuk"],
  ["Çentik", "Kutucuk"],
  // diğer
  ["Anlık görünüm:", "Veri tarihi:"],
  ["dâhil", "dahil"],
];

const SKIP = new Set(["node_modules", ".next", ".git", "ds", "shots"]);
function* walk(dir) {
  for (const f of readdirSync(dir)) {
    if (SKIP.has(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(tsx?|md|mjs)$/.test(f) && !p.includes("sade-turkce")) yield p;
  }
}

let toplam = 0;
for (const root of ["src", "docs", "README.md"]) {
  const files = statSync(root).isDirectory() ? [...walk(root)] : [root];
  for (const f of files) {
    const raw = readFileSync(f, "utf8");
    const crlf = raw.includes("\r\n");
    let s = raw.replaceAll("\r\n", "\n");
    let n = 0;
    for (const [a, b] of RULES) {
      const parts = s.split(a);
      if (parts.length > 1) { n += parts.length - 1; s = parts.join(b); }
    }
    if (n) {
      writeFileSync(f, crlf ? s.replaceAll("\n", "\r\n") : s);
      console.log(String(n).padStart(3), f);
      toplam += n;
    }
  }
}
console.log("toplam değişiklik:", toplam);
