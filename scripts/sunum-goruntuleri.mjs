/**
 * Sunum için tüm ekranların güncel görüntülerini alır (docs/sunum/img/*.png). Başsız Chrome + DevTools protokolü.
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/sunum-goruntuleri.mjs
 * Her adım: sayfa, kaydırma (px), isteğe bağlı tıklama (düğme metni), çıktı adı.
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const W = 1440, H = 900;
const STEPS = [
  { name: "genel-bakis-1", path: "/" },
  { name: "genel-bakis-2", path: "/", scroll: 500 },
  { name: "atama-1", path: "/atama" },
  { name: "atama-2", path: "/atama", scroll: 780 },
  { name: "havuz-1", path: "/havuz" },
  { name: "havuz-neden", path: "/havuz", click: "Neden Bu Kişi?" },
  { name: "hatirlatmalar", path: "/hatirlatmalar" },
  { name: "sprint-pano", path: "/sprint" },
  { name: "sprint-panel", path: "/sprint", clickCard: true },
  { name: "sprint-liste", path: "/sprint", click: "Liste", scroll: 330 },
  { name: "kadro-1", path: "/kadro" },
  { name: "kadro-2", path: "/kadro", scroll: 720 },
  { name: "ekip-takvim", path: "/ekip", scroll: 580 },
  { name: "ekip-analistler", path: "/ekip", scroll: 1200 },
  { name: "statuler", path: "/statuler" },
  { name: "talep", path: "/talep/MDM-1226" },
  { name: "bildirimler", path: "/", clickLabel: "Bildirimler" },
];

const out = resolve("docs/sunum/img");
mkdirSync(out, { recursive: true });
const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9340", `--window-size=${W},${H}`,
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\sunum-profile", "about:blank",
], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9340/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true })).result.result.value;

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });

for (const s of STEPS) {
  await send("Page.navigate", { url: `http://localhost:3000${s.path}?theme=light` });
  await sleep(4500);
  if (s.click) {
    const r = await ev(`(() => { const els = Array.from(document.querySelectorAll('button,a,summary,[role=radio]')).filter((e) => e.offsetParent !== null && e.textContent.trim() === ${JSON.stringify(s.click)}); if (!els[0]) return 'yok'; els[0].click(); return 'ok'; })()`);
    if (r !== "ok") console.log("  uyarı: tıklanamadı:", s.name, s.click);
    await sleep(1200);
  }
  if (s.clickCard) {
    await ev(`Array.from(document.querySelectorAll('li[draggable]')).find((l) => l.textContent.includes('MDM-1226')).querySelector('p').click()`);
    await sleep(1300);
  }
  if (s.clickLabel) {
    await ev(`(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => (x.getAttribute('aria-label') || '').startsWith(${JSON.stringify(s.clickLabel)})); b && b.click(); })()`);
    await sleep(1200);
  }
  if (s.scroll) { await ev(`window.scrollTo(0, ${s.scroll})`); await sleep(900); }
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(resolve(out, `${s.name}.png`), Buffer.from(shot.result.data, "base64"));
  console.log("tamam:", s.name);
}
ws.close(); chrome.kill(); process.exit(0);
