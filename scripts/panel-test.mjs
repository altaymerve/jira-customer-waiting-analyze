/**
 * Sprint panosu: yan panel, toast + Geri Al, kapasite onay penceresi, sıfırlama penceresi ve Liste tıklaması.
 * Başsız Chrome + DevTools protokolü (ek paket yok). Önce `npm run dev` açık olmalı. Kullanım: node scripts/panel-test.mjs
 * Olaylar betikle üretilir (gerçek fare değil); sonuç DOM'dan okunur. Çıkış kodu: hata varsa 1.
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9336", "--window-size=1440,1000",
  "--user-data-dir=" + (process.env.TEMP ?? "/tmp") + "\\panel-profile-" + Date.now(), "about:blank",
], { stdio: "ignore" });

let tabs;
for (let i = 0; i < 30; i++) { try { tabs = await (await fetch("http://127.0.0.1:9336/json")).json(); if (tabs.length) break; } catch {} await sleep(300); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); return r.result.exceptionDetails ? "HATA: " + (r.result.exceptionDetails.exception?.description ?? "").split("\n")[0] : r.result.result.value; };

let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "TAMAM  " : "HATALI ") + name + (extra ? "  (" + extra + ")" : "")); if (!ok) failed++; };

const H = `
  window.__w = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__li = (key) => Array.from(document.querySelectorAll('li[draggable]')).find((l) => l.textContent.includes(key));
  window.__where = (key) => { const li = window.__li(key); return li ? li.closest('ul').getAttribute('aria-label') : 'yok'; };
  window.__cell = (lane, col) => Array.from(document.querySelectorAll('ul[aria-label]')).find((u) => u.getAttribute('aria-label').startsWith(lane) && u.getAttribute('aria-label').endsWith(col)).parentElement;
  window.__drag = async (key, lane, col) => {
    const li = window.__li(key); const target = window.__cell(lane, col); const dt = new DataTransfer();
    li.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await window.__w(80);
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await window.__w(60);
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    li.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
    await window.__w(500);
  };
  window.__btn = (txt) => Array.from(document.querySelectorAll('button')).filter((b) => b.textContent.trim() === txt && b.offsetParent !== null).pop();
  window.__dialog = () => document.querySelector('dialog[open], [role=dialog]');
  window.__close = () => window.__dialog()?.querySelector('button[aria-label="Kapat"]')?.click();
`;

await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/sprint" });
await sleep(6000);
await ev(H);

// 1) kartın boş yerine tıklayınca yan panel
await ev(`window.__li('MDM-1226').querySelector('p').click()`);
await sleep(700);
let dlg = await ev(`window.__dialog()?.innerText ?? ''`);
check("karta tıklayınca yan panel açılıyor", dlg.includes("MDM-1226") && dlg.includes("Uyarılar") && dlg.includes("Taşı") && dlg.includes("Bilgiler"));
check("panelde Talep Sayfasına Git bağlantısı", await ev(`!!window.__dialog()?.querySelector('a[href="/talep/MDM-1226"]')`));
await ev(`window.__close()`);
await sleep(500);
check("Kapat düğmesi paneli kapatıyor", (await ev(`!window.__dialog()`)) === true);

// 2) ayrıntı düğmesi
await ev(`window.__li('MDM-1232').querySelector('button[aria-label*="ayrıntısını aç"]').click()`);
await sleep(600);
check("ayrıntı düğmesi paneli açıyor", (await ev(`window.__dialog()?.innerText.includes('MDM-1232') ?? false`)) === true);
await ev(`window.__close()`);
await sleep(500);

// 3) sürükle: toast + Geri Al
await ev(`window.__drag('MDM-1226', 'Burak', 'IN PROGRESS')`);
check("kart taşındı", (await ev(`window.__where('MDM-1226')`)).endsWith("IN PROGRESS"));
const body1 = await ev(`document.body.innerText`);
check("toast başlığı ve açıklaması", body1.includes("MDM-1226 Taşındı") && body1.includes("BACKLOG → IN PROGRESS"));
await ev(`window.__btn('Geri Al')?.click()`);
await sleep(500);
check("Geri Al kartı eski yerine alıyor", (await ev(`window.__where('MDM-1226')`)).endsWith("BACKLOG"));

// 4) kapasite onayı: Burak 19,5/20 dolu, Fatih'ten bir iş eklemek aşar
// Burak dışındaki ilk kart (takvim kapasiteyi düşürünce Fatih'in Backlog'unda iş kalmayabilir; sığmayan şerit de olur)
const src = JSON.parse(await ev(`(() => { const li = Array.from(document.querySelectorAll('li[draggable]')).find((l) => !l.closest('ul').getAttribute('aria-label').startsWith('Burak')); return JSON.stringify({ key: li.textContent.match(/MDM-\\d+/)[0], lane: li.closest('ul').getAttribute('aria-label').split(' · ')[0] }); })()`));
const fromFatih = src.key; // geriye uyum için ad korunur
const srcLane = src.lane.slice(0, 6);
await ev(`window.__drag('${fromFatih}', 'Burak', 'BACKLOG')`);
dlg = await ev(`window.__dialog()?.innerText ?? ''`);
check("kapasiteyi aşan taşıma onay istiyor", dlg.includes("Kapasiteyi Aşıyor") && dlg.includes("adam/gün"), dlg.split("\n").slice(0, 3).join(" | "));
check("onay beklerken kart yerinde", (await ev(`window.__where('${fromFatih}')`)).startsWith(srcLane));
await ev(`window.__btn('Vazgeç')?.click()`);
await sleep(500);
check("Vazgeç taşımayı iptal ediyor", (await ev(`window.__where('${fromFatih}')`)).startsWith(srcLane));
await ev(`window.__drag('${fromFatih}', 'Burak', 'BACKLOG')`);
await ev(`window.__btn('Yine de Taşı')?.click()`);
await sleep(600);
check("Yine de Taşı taşıyor", (await ev(`window.__where('${fromFatih}')`)).startsWith("Burak"));

// 5) sıfırla penceresi
await ev(`window.__btn('Sıfırla')?.click()`);
await sleep(500);
dlg = await ev(`window.__dialog()?.innerText ?? ''`);
check("Sıfırla onay penceresi açıyor", dlg.includes("Tüm Değişiklikleri Sıfırla") && dlg.includes("kart özgün yerine döner"), dlg.split("\n").slice(0, 2).join(" | "));
await ev(`Array.from(window.__dialog().querySelectorAll('button')).find((b) => b.textContent.trim() === 'Sıfırla').click()`);
await sleep(700);
check("sıfırlayınca kart eski yerine döndü", (await ev(`window.__where('${fromFatih}')`)).startsWith(srcLane));
check("sıfırlama toast'ı", (await ev(`document.body.innerText`)).includes("Değişiklikler Sıfırlandı"));

// 6) Liste görünümü satır tıklaması
await ev(`Array.from(document.querySelectorAll('[role=radio]')).find((r) => r.textContent.trim() === 'Liste')?.click()`);
await sleep(600);
await ev(`Array.from(document.querySelectorAll('li.cursor-pointer')).find((l) => l.textContent.includes('MDM-1226')).querySelector('span.truncate').click()`);
await sleep(700);
check("Liste satırına tıklayınca yan panel açılıyor", (await ev(`window.__dialog()?.innerText.includes('Uyarılar') ?? false`)) === true);

ws.close(); chrome.kill();
console.log(failed ? `\n${failed} kontrol başarısız` : "\nher kontrol geçti");
process.exit(failed ? 1 : 0);
