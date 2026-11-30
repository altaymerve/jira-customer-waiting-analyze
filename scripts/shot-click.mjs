/**
 * Bir sayfayı açar, verilen metne sahip ilk düğmeye (ya da bağlantıya) tıklar ve ekran görüntüsü alır:
 * yan panel, açılır pencere, menü gibi tıklayınca açılan şeyleri incelemek için.
 * Önce `npm run dev` açık olmalı. Sayfa adı başında / OLMADAN yazılır (Git Bash yolu bozar); ana sayfa `ana`.
 *
 *   node scripts/shot-click.mjs havuz "Neden Bu Kişi?"                 -> shots/havuz-tikla.png
 *   node scripts/shot-click.mjs havuz "Neden Bu Kişi?" 1440 1000 koyu 2 -> koyu tema, 2. eşleşme
 *
 * UYARI: başsız Chrome 500 pikselden dar pencere açmaz; `mobil` kipi bu yüzden kesik görünür ve yanıltır. Telefon için sayfayı
 * aynı kökenden sunulan bir iframe içinde (390 px) açıp iframe belgesinde tıklayın (screenshot.mjs `mobil` kipi gibi).
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [rawPath = "ana", text = "", w = "1440", h = "1000", tema = "acik", nth = "1", kip = ""] = process.argv.slice(2);
const path = rawPath === "ana" ? "/" : "/" + rawPath.replace(/^\/+/, "");
const name = (rawPath.replace(/\//g, "-") || "ana") + (tema === "koyu" ? "-koyu" : "") + (kip ? "-" + kip : "") + "-tikla";
mkdirSync("shots", { recursive: true });

const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9338", `--window-size=${w},${h}`,
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\shotclick-profile", "about:blank",
], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9338/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.result.value;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: kip === "mobil" });
await send("Page.navigate", { url: `http://localhost:3000${path}${path.includes("?") ? "&" : "?"}theme=${tema === "koyu" ? "dark" : "light"}` });
await sleep(5000);
const clicked = await ev(`(() => {
  const els = Array.from(document.querySelectorAll('button, a, summary')).filter((e) => e.offsetParent !== null && e.textContent.trim() === ${JSON.stringify(text)});
  const el = els[${Number(nth) - 1}];
  if (!el) return 'bulunamadı (' + els.length + ' eşleşme)';
  el.click(); return 'tıklandı (' + els.length + ' eşleşme)';
})()`);
await sleep(1500);
const shot = await send("Page.captureScreenshot", { format: "png" });
const out = resolve("shots", `${name}.png`);
writeFileSync(out, Buffer.from(shot.result.data, "base64"));
console.log(clicked, "->", out);
ws.close(); chrome.kill(); process.exit(0);
