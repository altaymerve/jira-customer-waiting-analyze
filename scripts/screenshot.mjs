/**
 * Sayfa ekran görüntüsü (görsel inceleme için): başsız Chrome, ek paket gerekmez.
 * Önce `npm run dev` açık olmalı. Sayfa adı başında / OLMADAN yazılır (Git Bash yolu bozar); ana sayfa için `ana`.
 *
 *   node scripts/screenshot.mjs sprint                        -> shots/sprint.png (1440 x 3000)
 *   node scripts/screenshot.mjs atama 1440 1400 koyu         -> koyu tema
 *   node scripts/screenshot.mjs sprint 390 2600 acik mobil   -> telefon genişliği (iframe ile)
 *
 * Chrome yolu farklıysa CHROME ortam değişkenini ayarla. Çıktılar `shots/` klasörüne yazılır (git'e girmez).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const [rawPath = "ana", w = "1440", h = "3000", tema = "acik", kip = ""] = process.argv.slice(2);
const path = rawPath === "ana" ? "/" : "/" + rawPath.replace(/^\/+/, "");
const chrome = process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const base = process.env.BASE_URL ?? "http://localhost:3000";
const name = (path.replace(/^\/|\/$/g, "").replaceAll("/", "-") || "ana") + (tema === "koyu" ? "-koyu" : "") + (kip ? "-" + kip : "");

mkdirSync("shots", { recursive: true });
const out = resolve("shots", `${name}.png`); // Chrome göreli yolu kendi dizinine göre çözer: mutlak yol şart
const url = `${base}${path}${path.includes("?") ? "&" : "?"}theme=${tema === "koyu" ? "dark" : "light"}`;

let target = url;
let winW = Number(w);
if (kip === "mobil") {
  // Başsız Chrome çok dar pencere açmaz: sayfayı istenen genişlikte bir iframe içinde göster.
  const file = join(tmpdir(), `shot-${name}.html`);
  writeFileSync(file, `<!doctype html><body style="margin:0;background:#888"><iframe src="${url}" style="width:${w}px;height:${h}px;border:0;background:#fff"></iframe>`);
  target = "file:///" + file.replaceAll("\\", "/");
  winW = Number(w) + 110;
}

execFileSync(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--window-size=${winW},${h}`, "--virtual-time-budget=9000", `--screenshot=${out}`, target], { stdio: process.env.DEBUG ? "inherit" : "ignore" });
console.log(out);
