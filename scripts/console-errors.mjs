/**
 * Sayfaları başsız Chrome'da açıp tarayıcı konsolundaki hata ve uyarıları listeler (Next'in "1 Issue" göstergesinin nedeni).
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/console-errors.mjs ana sprint ekip
 * Sayfa adı başında / OLMADAN yazılır (Git Bash yolu bozar); ana sayfa için `ana`.
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const pages = process.argv.slice(2).length ? process.argv.slice(2) : ["ana"];
const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9335", "--window-size=1440,1000",
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\console-profile-" + Date.now(), "about:blank",
], { stdio: "ignore" });

let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9335/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); let bucket = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") bucket.push("İSTİSNA: " + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).split("\n").slice(0, 4).join(" | "));
  if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) bucket.push(d.params.type.toUpperCase() + ": " + d.params.args.map((a) => a.value ?? a.description ?? "").join(" ").split("\n").slice(0, 3).join(" | "));
  if (d.method === "Log.entryAdded" && ["error", "warning"].includes(d.params.entry.level)) bucket.push("LOG " + d.params.entry.level + ": " + d.params.entry.text + " " + (d.params.entry.url ?? ""));
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");

for (const p of pages) {
  bucket = [];
  await send("Page.navigate", { url: `http://localhost:3000/${p === "ana" ? "" : p}` });
  await sleep(5000);
  console.log(`\n/${p === "ana" ? "" : p}  ->  ${bucket.length} kayıt`);
  for (const b of [...new Set(bucket)].slice(0, 8)) console.log("  " + b.slice(0, 300));
}
ws.close(); chrome.kill(); process.exit(0);
