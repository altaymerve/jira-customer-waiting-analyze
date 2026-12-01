/**
 * Ayarlar bölümü: açılır-kapanır profil satırı, görünüm (renk + tema), yerleşim. Başsız Chrome + DevTools protokolü (ek paket yok).
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/ayarlar-test.mjs
 * Denetler: varsayılan KAPALI (yalnızca profil satırı); 900 px yükseklikte Sahte Veri notu kaydırmadan tamamen görünür;
 * Ayarlar Sahte Veri notunun üstünde; üst çubukta yalnızca arama ve zil; renk ve tema yenilemede kalıyor (açık/kapalı durumu değil);
 * açıkken kısa ekranda kenar çubuğu kaydırılıyor; telefonda Ayarlar düğmesi panel açıyor.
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
const ayarDugme = `document.querySelector('aside section[aria-label=Ayarlar] > button')`;
const notSorgu = `Array.from(document.querySelectorAll('aside div')).find((d) => d.textContent.trim().startsWith('Sahte Veri'))`;

await send("Page.enable");

// 1) Kapalı varsayılan, 900 px yükseklikte kaydırmasız Sahte Veri
await go("/", 1440, 900);
check("Ayarlar kenar çubuğunda ve varsayılan kapalı", await ev(`${ayarDugme}?.getAttribute('aria-expanded')`) === "false");
const kapali = await ev(`document.querySelector('aside section[aria-label=Ayarlar]')?.innerText ?? ''`);
check("kapalıyken yalnızca profil satırı: Merve Altay, İş Analisti Stajyeri, MA", kapali.includes("Merve Altay") && kapali.includes("İş Analisti Stajyeri") && kapali.includes("MA") && !/görünüm|renk|tema/i.test(kapali), kapali.replace(/\n/g, " | "));
check("yanında ok simgesi var", await ev(`!!${ayarDugme}?.querySelector('svg')`) === true);
const yuk = JSON.parse(await ev(`(() => { const a = document.querySelector('aside'); const n = ${notSorgu}; const r = n.getBoundingClientRect(); return JSON.stringify({ scrollHeight: a.scrollHeight, clientHeight: a.clientHeight, scrollTop: a.scrollTop, notAlt: Math.round(r.bottom), notUst: Math.round(r.top), pencere: innerHeight }); })()`));
check("900 px yükseklikte kenar çubuğu kaydırma gerektirmiyor", yuk.scrollHeight <= yuk.clientHeight, JSON.stringify(yuk));
check("Sahte Veri notu kaydırmadan tamamen görünüyor", yuk.notAlt <= yuk.pencere && yuk.notUst >= 0 && yuk.scrollTop === 0, JSON.stringify(yuk));
check("Sahte Veri notu duruyor", (await ev(`document.querySelector('aside')?.innerText ?? ''`)).includes("Kayıtlar örnek veridir"));
check("Ayarlar, Sahte Veri notunun üstünde", await ev(`(() => { const a = document.querySelector('aside section[aria-label=Ayarlar]'); const n = ${notSorgu}; return !!a && !!n && !!(a.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING); })()`) === true);
const ust = await ev(`JSON.stringify(Array.from(document.querySelectorAll('header button')).filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40)))`);
check("üst çubukta yalnızca arama ve bildirim", /Talep ara/i.test(ust) && /Bildirimler/.test(ust) && !/Renk paleti|temaya geç|Ayarlar/.test(ust), ust);

// 2) Aç: görünüm görünür, 10 renk
await ev(`${ayarDugme}.click()`);
await sleep(400);
check("tıklayınca açılıyor (aria-expanded=true)", await ev(`${ayarDugme}.getAttribute('aria-expanded')`) === "true");
check("açılınca Görünüm: 10 renk ve Tema", await ev(`document.querySelectorAll('aside [role=radiogroup][aria-label="Renk paleti"] [role=radio]').length`) === 10 && (await ev(`document.querySelector('aside')?.innerText ?? ''`)).toLocaleUpperCase("tr").includes("GÖRÜNÜM"));

// 3) Renk: uygulanır, saklanır, yenilemede kalır; Ayarlar yine kapalı
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Verdant (yeşil)').click()`);
await sleep(300);
check("renk seçilince <html> güncellenir ve saklanır", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant" && await ev(`localStorage.getItem('palette')`) === "verdant");
await send("Page.reload"); await sleep(4000);
check("renk yenilemede kalıyor", await ev(`document.documentElement.getAttribute('data-palette')`) === "verdant");
check("yenilemeden sonra Ayarlar yine kapalı", await ev(`${ayarDugme}?.getAttribute('aria-expanded')`) === "false");

// 4) Tema: uygulanır, saklanır, yenilemede kalır
await ev(`${ayarDugme}.click()`); await sleep(300);
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.textContent.trim() === 'Gece').click()`);
await sleep(300);
check("Gece seçilince koyu tema ve saklanır", await ev(`document.documentElement.getAttribute('data-theme')`) === "dark" && await ev(`localStorage.getItem('theme')`) === "dark");
await send("Page.reload"); await sleep(4000);
check("tema yenilemede kalıyor", await ev(`document.documentElement.getAttribute('data-theme')`) === "dark");
await ev(`${ayarDugme}.click()`); await sleep(300);
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.textContent.trim() === 'Gündüz').click()`);
await ev(`Array.from(document.querySelectorAll('aside [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Signature (mavi)').click()`);
await sleep(300);
check("Gündüz ve Signature geri alındı", await ev(`document.documentElement.getAttribute('data-theme')`) === "light" && await ev(`document.documentElement.getAttribute('data-palette')`) === "signature");

// 5) Açıkken kısa ekranda kenar çubuğu kaydırılır, Sahte Veri'ye ulaşılır
await go("/", 1440, 560);
await ev(`${ayarDugme}.click()`); await sleep(300);
const k = JSON.parse(await ev(`(() => { const a = document.querySelector('aside'); const kaydirilabilir = a.scrollHeight > a.clientHeight; a.scrollTop = 9999; const r = ${notSorgu}.getBoundingClientRect(); return JSON.stringify({ kaydirilabilir, overflowY: getComputedStyle(a).overflowY, scrollTop: Math.round(a.scrollTop), notAlt: Math.round(r.bottom), pencere: innerHeight }); })()`));
check("560 px yükseklikte, Ayarlar açıkken kenar çubuğu kaydırılabilir", k.kaydirilabilir && k.overflowY === "auto" && k.scrollTop > 0, JSON.stringify(k));
check("kaydırınca Sahte Veri notuna ulaşılıyor", k.notAlt <= k.pencere, JSON.stringify(k));

// 6) Telefon
await go("/", 390, 844, true);
check("telefonda kenar çubuğu gizli, üst çubukta Ayarlar düğmesi", await ev(`!(document.querySelector('aside')?.offsetParent)`) === true && await ev(`!!document.querySelector('header button[aria-label=Ayarlar]')?.offsetParent`) === true);
await ev(`document.querySelector('header button[aria-label=Ayarlar]').click()`);
await sleep(900);
const panel = (await ev(`document.querySelector('dialog[open]')?.innerText ?? ''`)).toLocaleUpperCase("tr");
check("telefon paneli açılır-kapanır değil: profil ve görünüm birlikte", panel.includes("MERVE ALTAY") && panel.includes("GÖRÜNÜM") && panel.includes("TEMA"), panel.split("\n").slice(0, 4).join(" | "));
await ev(`Array.from(document.querySelectorAll('dialog[open] [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Iris (mor)').click()`);
await sleep(300);
check("telefondaki panelden renk değişiyor ve saklanıyor", (await ev(`document.documentElement.getAttribute('data-palette')`)) === "iris" && (await ev(`localStorage.getItem('palette')`)) === "iris");
await ev(`Array.from(document.querySelectorAll('dialog[open] [role=radio]')).find((r) => r.getAttribute('aria-label') === 'Signature (mavi)').click()`);

ws.close(); chrome.kill();
console.log(failed ? `\n${failed} kontrol başarısız` : "\nher kontrol geçti");
process.exit(failed ? 1 : 0);
