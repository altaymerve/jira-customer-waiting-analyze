/**
 * Sprint panosu sürükle-bırak ve Select denetimi: başsız Chrome + DevTools protokolü (ek paket gerekmez).
 * Önce `npm run dev` açık olmalı. Kullanım: node scripts/dnd-test.mjs
 */
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const chrome = spawn(process.env.CHROME ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", [
  "--headless=new", "--disable-gpu", "--remote-debugging-port=9333", "--window-size=1440,1000",
  "--user-data-dir=" + process.env.TEMP + "\\dnd-profile-" + Date.now(), "about:blank",
], { stdio: "ignore" });

let tabs;
for (let i = 0; i < 30; i++) {
  try { tabs = await (await fetch("http://127.0.0.1:9333/json")).json(); if (tabs.length) break; } catch {}
  await sleep(300);
}
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) return "HATA: " + JSON.stringify(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails); return r.result.result.value; };

await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/sprint" });
await sleep(6000);

const cell = (lane, col) => `Array.from(document.querySelectorAll('ul[aria-label]')).find(u=>u.getAttribute('aria-label').startsWith('${lane}')&&u.getAttribute('aria-label').endsWith('${col}')).parentElement`;
const where = (key) => `(()=>{const li=Array.from(document.querySelectorAll('li[draggable]')).find(l=>l.textContent.includes('${key}'));return li?li.closest('ul').getAttribute('aria-label'):'yok'})()`;

console.log("önce :", await ev(where("MDM-1226")));
console.log("sürüklenebilir kart sayısı:", await ev(`document.querySelectorAll('li[draggable=true]').length`));

const drag = `(async()=>{
  const li=Array.from(document.querySelectorAll('li[draggable]')).find(l=>l.textContent.includes('MDM-1226'));
  const target=${cell("Burak", "IN PROGRESS")};
  const dt=new DataTransfer();
  li.dispatchEvent(new DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await new Promise(r=>setTimeout(r,80));
  target.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));
  await new Promise(r=>setTimeout(r,80));
  const hl=target.className.includes('ring-primary');
  target.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
  li.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
  await new Promise(r=>setTimeout(r,200));
  return 'hedef vurgulandı='+hl;
})()`;
console.log("sürükle:", await ev(drag));
console.log("sonra:", await ev(where("MDM-1226")));
console.log("durum:", await ev(`Array.from(document.querySelectorAll('[role=status]')).map(e=>e.textContent.trim()).filter(Boolean).join(' | ')`));

// yeni Select açılıyor mu
console.log("select açma:", await ev(`(async()=>{const b=document.querySelector('button[role=combobox]');if(!b)return 'combobox yok';b.click();await new Promise(r=>setTimeout(r,400));return 'seçenek sayısı='+document.querySelectorAll('[role=option]').length})()`));

// sıfırla
// Sıfırla artık onay penceresi açar: pencerede de Sıfırlaàa basılır.
console.log("sıfırla:", await ev(`(async()=>{const w=(ms)=>new Promise(r=>setTimeout(r,ms));const b=Array.from(document.querySelectorAll('button')).find(x=>x.offsetParent!==null&&x.textContent.trim()==='Sıfırla');if(!b)return 'buton yok';b.click();await w(500);const d=document.querySelector('dialog[open]');if(!d)return 'pencere açılmadı';Array.from(d.querySelectorAll('button')).find(x=>x.textContent.trim()==='Sıfırla').click();await w(600);const li=Array.from(document.querySelectorAll('li[draggable]')).find(l=>l.textContent.includes('MDM-1226'));return li.closest('ul').getAttribute('aria-label')})()`));

ws.close(); chrome.kill();
process.exit(0);
