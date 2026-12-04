/**
 * Ayarlar: sağ üstte zilin yanındaki profil düğmesi (MA) ve açtığı panel (profil, görünüm, atamalar). Başsız Chrome + DevTools protokolü (ek paket yok).
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/ayarlar-test.mjs
 * Denetler: kenar çubuğunda Ayarlar yok, Sahte Veri notu duruyor ve 900 px yükseklikte kaydırmadan görünüyor; üst çubukta arama, zil ve MA;
 * panelde profil + görünüm + atamalar; renk ve tema yenilemede kalıyor; telefonda aynı düğme aynı paneli açıyor.
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9342", "--window-size=1440,900",
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\ayarlar-profile-" + Date.now(), "about:blank",
], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9342/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true }); return r.result.exceptionDetails ? "HATA: " + (r.result.exceptionDetails.exception?.description ?? "").split("\n")[0] : r.result.result.value; };
const go = async (path, w = 1440, h = 900, mobile = false) => {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
  await send("Page.navigate", { url: `http://localhost:3000${path}` });
  await sleep(4500);
};

let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "TAMAM  " : "HATALI ") + name + (extra ? "  (" + extra + ")" : "")); if (!ok) failed++; };
const dugme = `document.querySelector('header button[aria-label=Ayarlar]')`;
const panel = `document.querySelector('dialog[open]')`;
const notSorgu = `Array.from(document.querySelectorAll('aside div')).find((d) => d.textContent.trim().startsWith('Sahte Veri'))`;
const ac = async () => { await ev(`${dugme}.click()`); await sleep(900); };
const sec = async (ad) => { await ev(`Array.from(${panel}.querySelectorAll('[role=radio]')).find((r) => (r.getAttribute('aria-label') || r.textContent.trim()) === '${ad}').click()`); await sleep(300); };

await send("Page.enable");

// 1) Kenar çubuğu ve üst çubuk
await go("/", 1440, 900);
check("kenar çubuğunda Ayarlar / profil yok", await ev(`!document.querySelector('aside section[aria-label=Ayarlar]') && !document.querySelector('aside').innerText.includes('Merve Altay')`) === true);
const yuk = JSON.parse(await ev(`(() => { const a = document.querySelector('aside'); const r = ${notSorgu}.getBoundingClientRect(); return JSON.stringify({ scrollHeight: a.scrollHeight, clientHeight: a.clientHeight, notAlt: Math.round(r.bottom), notUst: Math.round(r.top), pencere: innerHeight }); })()`));
check("Sahte Veri notu duruyor ve kaydırmadan görünüyor", yuk.scrollHeight <= yuk.clientHeight && yuk.notAlt <= yuk.pencere && yuk.notUst >= 0, JSON.stringify(yuk));
const ust = JSON.parse(await ev(`JSON.stringify(Array.from(document.querySelectorAll('header button')).filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40)))`));
check("üst çubukta arama, zil ve en sağda Ayarlar", ust.length === 3 && /Talep ara/i.test(ust[0]) && /Bildirimler/.test(ust[1]) && ust[2] === "Ayarlar", JSON.stringify(ust));
check("düğmede MA yazıyor", (await ev(`${dugme}.textContent`)).includes("MA"));

// 2) Panel: profil, görünüm, atamalar
await ac();
const metin = (await ev(`${panel}?.innerText ?? ''`)).toLocaleUpperCase("tr");
check("panelde profil, görünüm ve atamalar", ["MERVE ALTAY", "İŞ ANALİSTİ STAJYERİ", "GÖRÜNÜM", "TEMA", "ATAMALAR"].every((x) => metin.includes(x)), metin.split("\n").slice(0, 5).join(" | "));
check("10 renk", await ev(`${panel}.querySelectorAll('[role=radiogroup][aria-label="Renk paleti"] [role=radio]').length`) === 10);

// 3) Renk ve tema: uygulanır, saklanır, yenilemede kalır
await sec("Verdant (yeşil)");
check("renk seçilince <html> güncellenir ve saklanır", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant" && await ev(`localStorage.getItem('palette')`) === "verdant");
await sec("Gece");
check("Gece seçilince koyu tema ve saklanır", await ev(`document.documentElement.getAttribute('data-theme')`) === "dark" && await ev(`localStorage.getItem('theme')`) === "dark");
await send("Page.reload"); await sleep(4500);
check("renk ve tema yenilemede kalıyor", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant" && await ev(`document.documentElement.getAttribute('data-theme')`) === "dark");
await ac(); await sec("Gündüz"); await sec("Signature (mavi)");
check("Gündüz ve Signature geri alındı", await ev(`document.documentElement.getAttribute('data-theme')`) === "light" && await ev(`document.documentElement.getAttribute('data-palette')`) === "signature");
await ev(`${panel}.querySelector('button[aria-label=Kapat]').click()`); await sleep(700);
check("Kapat paneli kapatıyor", await ev(`!${panel}`) === true);

// 4) Telefon
await go("/", 390, 844, true);
const tel = JSON.parse(await ev(`(() => { const r = ${dugme}.getBoundingClientRect(); return JSON.stringify({ gorunur: !!${dugme}.offsetParent, w: r.width, h: r.height, sag: Math.round(r.right), vw: innerWidth, tasma: document.documentElement.scrollWidth > innerWidth }); })()`));
check("telefonda aynı düğme görünür, ekrana sığar", tel.gorunur && tel.sag <= tel.vw && !tel.tasma, JSON.stringify(tel));
await ac();
const m = (await ev(`${panel}?.innerText ?? ''`)).toLocaleUpperCase("tr");
check("telefonda panel: profil, görünüm, atamalar", ["MERVE ALTAY", "GÖRÜNÜM", "ATAMALAR"].every((x) => m.includes(x)));
await sec("Iris (mor)");
check("telefondaki panelden renk değişiyor ve saklanıyor", (await ev(`localStorage.getItem('palette')`)) === "iris");
await sec("Signature (mavi)");

ws.close(); chrome.kill();
console.log(failed ? `\n${failed} kontrol başarısız` : "\nher kontrol geçti");
process.exit(failed ? 1 : 0);
