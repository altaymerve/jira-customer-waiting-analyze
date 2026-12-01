/**
 * Ayarlar bölümü: profil, görünüm (renk + tema) ve yerleşim. Başsız Chrome + DevTools protokolü (ek paket yok).
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/ayarlar-test.mjs
 * Denetler: Ayarlar kenar çubuğunun altında ve Sahte Veri notunun üstünde; profil; üst çubukta yalnızca arama ve zil;
 * renk ve tema seçimi yenilemede kalıyor; kısa ekranda kenar çubuğu kaydırılıyor; telefonda Ayarlar düğmesi panel açıyor.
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

await send("Page.enable");

// 1) Yerleşim ve profil (geniş ekran)
await go("/");
check("Ayarlar bölümü kenar çubuğunda", await ev(`!!document.querySelector('aside section[aria-labelledby=ayarlar-baslik]')`) === true);
const profil = await ev(`document.querySelector('aside section[aria-label=Profil]')?.innerText ?? ''`);
check("profil: Merve Altay, İş Analisti Stajyeri, MA", profil.includes("Merve Altay") && profil.includes("İş Analisti Stajyeri") && profil.includes("MA"), profil.replace(/\n/g, " | "));
check("Ayarlar, Sahte Veri notunun üstünde (ikisi de kenar çubuğunda)", await ev(`(() => { const a = document.querySelector('aside section[aria-labelledby=ayarlar-baslik]'); const n = Array.from(document.querySelectorAll('aside div')).find((d) => d.textContent.trim().startsWith('Sahte Veri')); return !!a && !!n && !!(a.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING); })()`) === true);
check("Sahte Veri notu duruyor", (await ev(`document.querySelector('aside')?.innerText ?? ''`)).includes("Kayıtlar örnek veridir"));
const ust = await ev(`JSON.stringify(Array.from(document.querySelectorAll('header button')).filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40)))`);
check("üst çubukta renk ve tema düğmesi yok", !/Renk paleti|temaya geç|Koyu Tema|Açık Tema/.test(ust), ust);
check("üst çubukta arama ve bildirim var", /Talep ara/i.test(ust) && /Bildirimler/.test(ust), ust);
check("geniş ekranda Ayarlar düğmesi (telefon) görünmüyor", await ev(`!(document.querySelector('header button[aria-label=Ayarlar]')?.offsetParent)`) === true);
check("10 renk seçeneği", await ev(`document.querySelectorAll('aside [role=radiogroup][aria-label="Renk paleti"] [role=radio]').length`) === 10);

// 2) Renk seçimi: uygulanır, saklanır, yenilemede kalır
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Verdant (yeşil)').click()`);
await sleep(300);
check("renk seçilince <html> güncellenir", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant");
check("renk tarayıcıda saklanır", await ev(`localStorage.getItem('palette')`) === "verdant");
await send("Page.reload"); await sleep(4000);
check("renk yenilemede kalıyor", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant");
check("yenilemeden sonra seçili renk işaretli", await ev(`document.querySelector('aside [role=radio][aria-checked=true][aria-label^=Verdant]') !== null`) === true);

// 3) Tema: uygulanır, saklanır, yenilemede kalır
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.textContent.trim() === 'Gece').click()`);
await sleep(300);
check("Gece seçilince koyu tema", await ev(`document.documentElement.getAttribute('data-theme')`) === "dark");
check("tema tarayıcıda saklanır", await ev(`localStorage.getItem('theme')`) === "dark");
await send("Page.reload"); await sleep(4000);
check("tema yenilemede kalıyor", await ev(`document.documentElement.getAttribute('data-theme')`) === "dark");
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.textContent.trim() === 'Gündüz').click()`);
await sleep(300);
check("Gündüz seçilince açık tema", await ev(`document.documentElement.getAttribute('data-theme')`) === "light");
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Signature (mavi)').click()`);

// 4) Kısa ekranda kenar çubuğu kaydırılır, Sahte Veri'ye ulaşılır
await go("/", 1440, 560);
const kayma = await ev(`(() => { const a = document.querySelector('aside'); const kaydirilabilir = a.scrollHeight > a.clientHeight; a.scrollTop = 9999; const n = Array.from(a.querySelectorAll('div')).find((d) => d.textContent.trim().startsWith('Sahte Veri')); const r = n.getBoundingClientRect(); return JSON.stringify({ kaydirilabilir, overflowY: getComputedStyle(a).overflowY, scrollTop: Math.round(a.scrollTop), notAlt: Math.round(r.bottom), pencere: innerHeight }); })()`);
const k = JSON.parse(kayma);
check("560 px yüksekte kenar çubuğu kaydırılabilir", k.kaydirilabilir && k.overflowY === "auto" && k.scrollTop > 0, kayma);
check("kaydırınca Sahte Veri notuna ulaşılıyor", k.notAlt <= k.pencere, kayma);

// 5) Telefon: kenar çubuğu yok, üst çubukta Ayarlar düğmesi, sağdan panel
await go("/", 390, 844, true);
check("telefonda kenar çubuğu gizli", await ev(`!(document.querySelector('aside')?.offsetParent)`) === true);
check("telefonda üst çubukta Ayarlar düğmesi", await ev(`!!document.querySelector('header button[aria-label=Ayarlar]')?.offsetParent`) === true);
const ustTel = await ev(`JSON.stringify(Array.from(document.querySelectorAll('header button')).filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 30)))`);
check("telefonda üst çubukta renk/tema düğmesi yok", !/Renk paleti|temaya geç/.test(ustTel), ustTel);
await ev(`document.querySelector('header button[aria-label=Ayarlar]').click()`);
await sleep(900);
const panel = await ev(`document.querySelector('dialog[open]')?.innerText ?? ''`);
check("Ayarlar düğmesi paneli açıyor: profil ve görünüm", panel.includes("Merve Altay") && panel.toLocaleUpperCase("tr").includes("GÖRÜNÜM") && panel.toLocaleUpperCase("tr").includes("TEMA"), panel.split("\n").slice(0, 4).join(" | "));
await ev(`Array.from(document.querySelectorAll('dialog[open] [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Iris (mor)').click()`);
await sleep(300);
check("telefondaki panelden renk değişiyor ve saklanıyor", (await ev(`document.documentElement.getAttribute('data-palette')`)) === "iris" && (await ev(`localStorage.getItem('palette')`)) === "iris");
await ev(`Array.from(document.querySelectorAll('dialog[open] [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Signature (mavi)').click()`);

ws.close(); chrome.kill();
console.log(failed ? `\n${failed} kontrol başarısız` : "\nher kontrol geçti");
process.exit(failed ? 1 : 0);
